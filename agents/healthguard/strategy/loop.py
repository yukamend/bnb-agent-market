"""The deterministic decision.

No LLM decides anything here. The trigger is a rule, the repay size is
arithmetic, and the guardrails are numbers in config.Policy. That is the safety
claim the marketplace makes on this agent's page:

    The LLM never signs a trade. It explains what happened; the rules decide.

Only the pure decision lives here. The loop, logging and signing are shared
with the other three agents in shared/ — this module used to carry its own
copies of all three.
"""

from __future__ import annotations

from .config import Policy
from .venus import Position, repay_to_reach

# vToken.repayBorrow(uint256) — for when execution lands.
REPAY_SELECTOR = "0x0e752702"


def encode_repay(amount_wei: int) -> str:
    return REPAY_SELECTOR + f"{amount_wei:064x}"


def evaluate(pos: Position, policy: Policy) -> tuple[bool, float, str]:
    """Returns (should_act, repay_usd, reason)."""
    hf = pos.health_factor
    if hf is None:
        return False, 0.0, "no debt"
    if hf >= policy.floor:
        return False, 0.0, f"healthy (hf {hf:.2f} >= floor {policy.floor})"

    repay = repay_to_reach(pos, policy.target)
    if repay < policy.min_repay_usd:
        return False, repay, f"repay ${repay:.2f} below minimum"
    return True, repay, f"hf {hf:.2f} below floor {policy.floor}"
