"""HealthGuard policy.

Networks, addresses and the stablecoin list live in shared/chain.py. They used
to be duplicated here, which is worse than untidy: STABLES decides which
collateral counts as volatile, and volatile collateral is the denominator of
drop_to_liquidation. Two copies drifting apart would silently produce a wrong
"liquidated if X drops N%" — the one number this agent exists to get right.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Policy:
    """Deterministic trigger. The LLM never touches these numbers.

    floor  — intervene below this health factor
    target — repay enough to restore to this health factor
    """

    floor: float = 1.25
    target: float = 1.60
    # Don't act if the repay would cost more in gas than it protects.
    min_repay_usd: float = 5.0
    poll_seconds: int = 30


DEFAULT_POLICY = Policy()
