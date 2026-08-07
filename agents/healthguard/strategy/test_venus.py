"""Tests for the health maths.

`drop_to_liquidation` is the number the whole product leans on, so it gets
tests. The mixed-basket case is taken from a real mainnet position we ran the
agent against (0xAc1b…32b6): $145,245 borrowed, BTC/ETH at cf 0.80, DOGE at
cf 0.00, USDT collateral at cf 0.80.
"""

from __future__ import annotations

from .config import Policy
from .loop import evaluate
from .venus import Leg, Position, describe, repay_to_reach


def leg(asset, supplied, borrowed, cf, volatile):
    return Leg(f"0x{asset}", f"v{asset}", asset, supplied, borrowed, cf, volatile)


def test_no_debt_has_no_health_factor():
    p = Position("0x1", [leg("BNB", 1000, 0, 0.8, True)])
    assert p.health_factor is None
    assert p.drop_to_liquidation is None
    assert "nothing to protect" in describe(p)


def test_stable_only_collateral_cannot_be_liquidated_by_price():
    p = Position("0x1", [leg("USDT", 1000, 500, 0.8, False)])
    assert p.drop_to_liquidation is None
    assert "No price move can liquidate" in describe(p)


def test_single_volatile_collateral():
    # 1000 * 0.8 = 800 weighted collateral, 400 borrowed -> hf 2.0
    p = Position("0x1", [leg("BNB", 1000, 400, 0.8, True)])
    assert p.health_factor == 2.0
    # d = (800 - 400) / 800 = 0.5
    assert p.drop_to_liquidation == 0.5
    assert describe(p) == "Borrowing $400. Liquidated if BNB drops 50%."


def test_zero_collateral_factor_asset_is_not_named():
    """cf 0 lends no borrowing power, so its price is irrelevant."""
    p = Position("0x1", [
        leg("BTC", 96_658.29, 0, 0.80, True),
        leg("DOGE", 15_760.92, 0, 0.00, True),
        leg("ETH", 118_756.53, 0, 0.80, True),
        leg("USDT", 106_479.68, 145_244.98, 0.80, False),
    ])
    assert "DOGE" not in describe(p)
    assert p.volatile_assets == ["BTC", "ETH"]
    assert round(p.drop_to_liquidation * 100) == 65
    # basket falls together — never "or"
    assert "fall together" in describe(p)
    assert " or " not in describe(p)


def test_repay_restores_target_health_factor():
    p = Position("0x1", [leg("BNB", 1000, 500, 0.8, True)])
    r = repay_to_reach(p, 2.0)          # 800 / (500 - r) = 2.0 -> r = 100
    assert round(r, 6) == 100.0


def test_trigger_fires_only_below_floor():
    policy = Policy(floor=1.25, target=1.6, min_repay_usd=5.0)
    healthy = Position("0x1", [leg("BNB", 1000, 400, 0.8, True)])   # hf 2.0
    assert evaluate(healthy, policy)[0] is False

    unsafe = Position("0x1", [leg("BNB", 1000, 700, 0.8, True)])    # hf 1.14
    act, repay, _ = evaluate(unsafe, policy)
    assert act is True and repay > 0


def test_dust_repay_is_skipped():
    """Don't pay gas to protect nothing."""
    policy = Policy(floor=1.25, target=1.2501, min_repay_usd=5.0)
    p = Position("0x1", [leg("BNB", 1000, 640.5, 0.8, True)])       # hf ~1.249
    act, repay, reason = evaluate(p, policy)
    assert act is False and "below minimum" in reason
