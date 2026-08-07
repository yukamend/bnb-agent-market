"""Signers.

An agent never spends its own money — it acts on the *user's* position under a
scoped permission granted at hire (Altana session key: call allowlist, spend
cap, expiry).

ObserveSigner is what makes the whole fleet validatable with no wallet, no
funds and no keys: the strategy runs against real chain state and reports what
it would do. SessionSigner is the same code path pointed at mainnet — or at a
fork, which is exactly what the marketplace's test run is.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol


@dataclass
class TxRequest:
    to: str
    data: str
    value: int = 0
    description: str = ""


@dataclass
class TxResult:
    sent: bool
    tx_hash: str | None = None
    gas_used: int | None = None
    blocked_reason: str | None = None


class Signer(Protocol):
    def send(self, req: TxRequest) -> TxResult: ...


class ObserveSigner:
    """Dry run. Never sends."""

    def send(self, req: TxRequest) -> TxResult:
        return TxResult(sent=False, blocked_reason="observe-mode")


@dataclass
class SessionSigner:
    """Executes within the session key's allowlist and cap.

    A rejection is not an error — it is the leash working, and the marketplace
    surfaces it verbatim: "it tried to move $3,000, your $200 limit would have
    stopped it."
    """

    rpc_url: str
    allowlist: frozenset[str]
    cap_usd: float
    spent_usd: float = 0.0

    def send(self, req: TxRequest) -> TxResult:
        if req.to.lower() not in {a.lower() for a in self.allowlist}:
            return TxResult(sent=False, blocked_reason=f"{req.to} not on your allowlist")
        raise NotImplementedError("SessionSigner pending Altana integration")
