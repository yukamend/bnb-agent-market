"""Uniswap/PancakeSwap V3 position maths.

Needed because a concentrated-liquidity position's value isn't stored anywhere
— it's implied by (liquidity, tickLower, tickUpper) against the pool's current
price. Without this we could only say "you have a position"; with it we can say
"$4,200, out of range, earning nothing", which is the sentence that matters.
"""

from __future__ import annotations

Q96 = 2**96


def tick_to_sqrt_price(tick: int) -> float:
    """sqrt(1.0001**tick), as a float ratio (not X96)."""
    return 1.0001 ** (tick / 2)


def amounts_for_liquidity(
    liquidity: int, tick_current: int, tick_lower: int, tick_upper: int
) -> tuple[float, float]:
    """Token0/token1 amounts held by the position, in raw (undecimalled) units.

    Three regimes:
      price below range  -> entirely token0
      price above range  -> entirely token1
      price inside range -> a mix, and the position is actually earning fees
    """
    sp_l = tick_to_sqrt_price(tick_lower)
    sp_u = tick_to_sqrt_price(tick_upper)
    sp_c = tick_to_sqrt_price(tick_current)
    L = float(liquidity)

    if tick_current < tick_lower:
        return L * (sp_u - sp_l) / (sp_l * sp_u), 0.0
    if tick_current >= tick_upper:
        return 0.0, L * (sp_u - sp_l)
    return L * (sp_u - sp_c) / (sp_c * sp_u), L * (sp_c - sp_l)


def price_from_tick(tick: int, dec0: int, dec1: int) -> float:
    """Price of token0 denominated in token1, decimal-adjusted."""
    return (1.0001**tick) * (10 ** (dec0 - dec1))


def in_range(tick_current: int, tick_lower: int, tick_upper: int) -> bool:
    return tick_lower <= tick_current < tick_upper


def distance_pct(tick_current: int, tick_lower: int, tick_upper: int) -> float:
    """How far outside the range the price sits, as a fraction of price.

    0.0 when in range. Used to decide whether a rebalance is worth the gas —
    a position that just barely slipped out may swing back on its own.
    """
    if in_range(tick_current, tick_lower, tick_upper):
        return 0.0
    edge = tick_lower if tick_current < tick_lower else tick_upper - 1
    return abs(1.0001 ** (tick_current - edge) - 1.0)
