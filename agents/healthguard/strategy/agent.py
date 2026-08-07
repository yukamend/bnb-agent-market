"""HealthGuard as a shared-harness Strategy.

Wraps the existing venus module rather than replacing it, so the maths and its
tests stay exactly where they are — this is an adapter, not a rewrite.
"""

from __future__ import annotations

from web3 import Web3

from shared.chain import Network
from shared.harness import Decision, Reading

from .config import DEFAULT_POLICY
from .loop import evaluate as evaluate_position
from .venus import describe, read_position
from .config import TESTNET as _HG_TESTNET, MAINNET as _HG_MAINNET


class HealthGuard:
    name = "healthguard"
    outcome = "protect"

    def observe(self, w3: Web3, net: Network, subject: str) -> Reading:
        # venus.read_position takes healthguard's own Network shape (it only
        # reads .unitroller), so map across rather than duplicate the reader.
        hg_net = _HG_MAINNET if net.chain_id == 56 else _HG_TESTNET
        pos = read_position(w3, hg_net, subject)
        self._last = pos
        return Reading(
            plain=describe(pos),
            metrics={
                "health_factor": pos.health_factor,
                "drop_to_liquidation": pos.drop_to_liquidation,
                "borrow_usd": pos.borrow_usd,
                "collateral_usd": pos.collateral_usd,
            },
            detail=[
                f"{l.symbol:10} supplied ${l.supplied_usd:>12,.2f}  "
                f"borrowed ${l.borrowed_usd:>12,.2f}  cf {l.collateral_factor:.2f}"
                for l in pos.legs
            ],
        )

    def evaluate(self, reading: Reading) -> Decision:
        act, repay, reason = evaluate_position(self._last, DEFAULT_POLICY)
        if not act:
            return Decision(False, reason)
        return Decision(
            True, reason,
            plan=f"repay ${repay:,.0f} to restore health factor "
                 f"to {DEFAULT_POLICY.target}",
        )
