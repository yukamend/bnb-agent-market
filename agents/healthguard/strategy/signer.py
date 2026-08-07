"""Signers.

The agent never spends its own money — it acts on the *user's* position under a
scoped permission granted at hire. That permission is an Altana session key:
call allowlist, spend cap, expiry.

Two implementations behind one protocol so the strategy loop never knows which
it has:

  ObserveSigner   — reports what it would do, sends nothing. Lets the loop run
                    against real chain state with no funds and no keys, which
                    is how we validate the strategy before any capital exists.
  SessionSigner   — the real path. Also what the marketplace's test run uses,
                    pointed at a fork instead of mainnet: same key, same code,
                    different RPC.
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

    A rejection here is not an error — it is the leash working, and the
    marketplace surfaces it verbatim: "it tried to move $3,000, your $200 limit
    would have stopped it."
    """

    rpc_url: str
    allowlist: frozenset[str]
    cap_usd: float
    spent_usd: float = 0.0

    def send(self, req: TxRequest) -> TxResult:
        if req.to.lower() not in {a.lower() for a in self.allowlist}:
            return TxResult(sent=False, blocked_reason=f"{req.to} not in allowlist")
        # TODO: submit through the Altana session key once permissions land.
        raise NotImplementedError("SessionSigner pending Altana integration")
