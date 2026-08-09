"""Common loop and CLI. Adding an agent means writing observe() + evaluate().

Every tick emits exactly one Action, including heartbeats — an agent that
correctly does nothing still has to prove it was awake, and "last seen" is what
drives the liveness tier on the marketplace's featured strip.
"""
from __future__ import annotations

import argparse
import time
from dataclasses import dataclass, field
from typing import Any, Protocol

from web3 import Web3

from .chain import NETWORKS, Network, connect
from .instrument import Action, emit
from .signer import ObserveSigner, Signer, TxRequest, TxResult


@dataclass
class Reading:
    plain: str                                   # L1 sentence
    metrics: dict[str, Any] = field(default_factory=dict)
    detail: list[str] = field(default_factory=list)


@dataclass
class Decision:
    act: bool
    reason: str
    plan: str = ""
    # None until the agent's execution path is written. ObserveSigner never
    # sends regardless, so an unset tx is safe — it just logs the intent.
    tx: TxRequest | None = None


class Strategy(Protocol):
    name: str
    outcome: str

    def observe(self, w3: Web3, net: Network, subject: str) -> Reading: ...
    def evaluate(self, reading: Reading) -> Decision: ...


def tick(strategy: Strategy, w3: Web3, net: Network, subject: str,
         signer: Signer, cadence_s: int | None = None) -> Action:
    reading = strategy.observe(w3, net, subject)
    decision = strategy.evaluate(reading)

    if not decision.act:
        return Action(agent=strategy.name, outcome=strategy.outcome,
                      subject=subject, kind="heartbeat", plain=reading.plain,
                      metrics=reading.metrics, note=decision.reason,
                      cadence_s=cadence_s)

    seen = time.time()
    emit(Action(agent=strategy.name, outcome=strategy.outcome, subject=subject,
                kind="trigger", plain=reading.plain, metrics=reading.metrics,
                note=decision.reason, cadence_s=cadence_s))

    res = (
        signer.send(decision.tx)
        if decision.tx is not None
        else TxResult(sent=False, blocked_reason="no execution path yet")
    )

    if not res.sent:
        return Action(agent=strategy.name, outcome=strategy.outcome,
                      subject=subject, kind="skip", plain=reading.plain,
                      metrics=reading.metrics, cadence_s=cadence_s,
                      latency_ms=int((time.time() - seen) * 1000),
                      note=f"would: {decision.plan} [{res.blocked_reason}]")

    after = strategy.observe(w3, net, subject)
    return Action(agent=strategy.name, outcome=strategy.outcome, subject=subject,
                  kind="act", plain=after.plain,
                  metrics={**reading.metrics,
                           **{f"after_{k}": v for k, v in after.metrics.items()}},
                  tx_hash=res.tx_hash, gas_used=res.gas_used, cadence_s=cadence_s,
                  latency_ms=int((time.time() - seen) * 1000),
                  note=decision.plan)


def run(strategy: Strategy, w3: Web3, net: Network, subject: str,
        signer: Signer, poll: int, once: bool) -> None:
    while True:
        try:
            emit(tick(strategy, w3, net, subject, signer))
        except Exception as exc:      # keep the loop alive; a dead agent ranks last
            emit(Action(agent=strategy.name, outcome=strategy.outcome,
                        subject=subject, kind="error",
                        note=f"{type(exc).__name__}: {exc}"))
        if once:
            return
        time.sleep(poll)


def main(strategy: Strategy, subject_help: str = "address to watch") -> None:
    ap = argparse.ArgumentParser(prog=strategy.name)
    ap.add_argument("--subject", required=True, help=subject_help)
    ap.add_argument("--network", default="bsc-mainnet", choices=list(NETWORKS))
    ap.add_argument("--once", action="store_true")
    ap.add_argument("--poll", type=int, default=30)
    ap.add_argument("--describe", action="store_true",
                    help="print the L1 sentence and exit")
    args = ap.parse_args()

    net = NETWORKS[args.network]
    w3 = connect(net)

    if args.describe:
        r = strategy.observe(w3, net, args.subject)
        print(r.plain)
        for line in r.detail:
            print("  " + line)
        return

    run(strategy, w3, net, args.subject, ObserveSigner(), args.poll, args.once)
