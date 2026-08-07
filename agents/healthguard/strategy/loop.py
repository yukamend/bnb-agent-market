"""The deterministic trigger loop.

No LLM decides anything here. The trigger is a rule, the repay size is
arithmetic, and the guardrails are numbers in config.Policy. That is the safety
claim the marketplace makes on this agent's page:

    The LLM never signs a trade. It explains what happened; the rules decide.
"""

from __future__ import annotations

import time

from web3 import Web3

from .config import Network, Policy
from .instrument import Action, emit
from .signer import Signer, TxRequest
from .venus import Position, read_position, repay_to_reach

# vToken.repayBorrow(uint256)
REPAY_SELECTOR = "0x0e752702"


def _encode_repay(amount_wei: int) -> str:
    return REPAY_SELECTOR + f"{amount_wei:064x}"


def evaluate(pos: Position, policy: Policy) -> tuple[bool, float, str]:
    """Pure decision. Returns (should_act, repay_usd, reason)."""
    hf = pos.health_factor
    if hf is None:
        return False, 0.0, "no debt"
    if hf >= policy.floor:
        return False, 0.0, f"healthy (hf {hf:.2f} >= floor {policy.floor})"

    repay = repay_to_reach(pos, policy.target)
    if repay < policy.min_repay_usd:
        return False, repay, f"repay ${repay:.2f} below minimum"
    return True, repay, f"hf {hf:.2f} below floor {policy.floor}"


def tick(
    w3: Web3,
    net: Network,
    account: str,
    policy: Policy,
    signer: Signer,
) -> Action:
    """One evaluation. Always emits exactly one Action, including heartbeats.

    Heartbeats matter: an agent that correctly does nothing still has to prove
    it was awake, and "last seen" drives the featured strip's liveness tier.
    """
    pos = read_position(w3, net, account)
    hf = pos.health_factor
    drop = pos.drop_to_liquidation

    should_act, repay_usd, reason = evaluate(pos, policy)

    if not should_act:
        return Action(
            agent="healthguard", outcome="protect", account=account,
            kind="heartbeat", hf_before=hf, drop_before=drop, note=reason,
        )

    breach_seen = time.time()
    emit(Action(
        agent="healthguard", outcome="protect", account=account,
        kind="breach", hf_before=hf, drop_before=drop,
        repay_usd=repay_usd, note=reason,
    ))

    # Repay the largest borrow leg first — the one dominating the risk.
    leg = max(pos.legs, key=lambda l: l.borrowed_usd)
    # TODO: convert USD -> underlying units via the oracle price for the leg.
    # Observe mode never sends, so the placeholder is inert until SessionSigner
    # lands; it must be replaced before any live execution.
    amount_wei = 0

    res = signer.send(TxRequest(
        to=leg.vtoken,
        data=_encode_repay(amount_wei),
        description=f"Repay ${repay_usd:,.0f} of {leg.asset} debt",
    ))

    if not res.sent:
        return Action(
            agent="healthguard", outcome="protect", account=account,
            kind="skip", hf_before=hf, drop_before=drop, repay_usd=repay_usd,
            note=f"not sent: {res.blocked_reason}",
        )

    after = read_position(w3, net, account)
    return Action(
        agent="healthguard", outcome="protect", account=account,
        kind="repay",
        hf_before=hf, hf_after=after.health_factor,
        drop_before=drop, drop_after=after.drop_to_liquidation,
        repay_usd=repay_usd, tx_hash=res.tx_hash, gas_used=res.gas_used,
        breach_to_landed_ms=int((time.time() - breach_seen) * 1000),
    )


def run(
    w3: Web3,
    net: Network,
    account: str,
    policy: Policy,
    signer: Signer,
    once: bool = False,
) -> None:
    while True:
        try:
            emit(tick(w3, net, account, policy, signer))
        except Exception as exc:  # keep the loop alive; a dead agent ranks last
            emit(Action(
                agent="healthguard", outcome="protect", account=account,
                kind="error", note=f"{type(exc).__name__}: {exc}",
            ))
        if once:
            return
        time.sleep(policy.poll_seconds)
