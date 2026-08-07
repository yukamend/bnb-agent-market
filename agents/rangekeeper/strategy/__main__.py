"""RangeKeeper — keeps PancakeSwap V3 liquidity inside its range.

Observe mode:
    python -m strategy --subject 0x... --network bsc-mainnet --describe
"""

from __future__ import annotations

from dataclasses import dataclass

from web3 import Web3

from shared.chain import STABLES, Network, cs, token_meta
from shared.harness import Decision, Reading, main

from .v3math import amounts_for_liquidity, distance_pct, in_range, price_from_tick

NPM_ABI = [
    {"name": "balanceOf", "type": "function", "stateMutability": "view",
     "inputs": [{"type": "address"}], "outputs": [{"type": "uint256"}]},
    {"name": "tokenOfOwnerByIndex", "type": "function", "stateMutability": "view",
     "inputs": [{"type": "address"}, {"type": "uint256"}],
     "outputs": [{"type": "uint256"}]},
    {"name": "positions", "type": "function", "stateMutability": "view",
     "inputs": [{"type": "uint256"}],
     "outputs": [{"name": "nonce", "type": "uint96"},
                 {"name": "operator", "type": "address"},
                 {"name": "token0", "type": "address"},
                 {"name": "token1", "type": "address"},
                 {"name": "fee", "type": "uint24"},
                 {"name": "tickLower", "type": "int24"},
                 {"name": "tickUpper", "type": "int24"},
                 {"name": "liquidity", "type": "uint128"},
                 {"name": "feeGrowthInside0LastX128", "type": "uint256"},
                 {"name": "feeGrowthInside1LastX128", "type": "uint256"},
                 {"name": "tokensOwed0", "type": "uint128"},
                 {"name": "tokensOwed1", "type": "uint128"}]},
]

FACTORY_ABI = [
    {"name": "getPool", "type": "function", "stateMutability": "view",
     "inputs": [{"type": "address"}, {"type": "address"}, {"type": "uint24"}],
     "outputs": [{"type": "address"}]},
]

POOL_ABI = [
    {"name": "slot0", "type": "function", "stateMutability": "view", "inputs": [],
     "outputs": [{"name": "sqrtPriceX96", "type": "uint160"},
                 {"name": "tick", "type": "int24"},
                 {"name": "observationIndex", "type": "uint16"},
                 {"name": "observationCardinality", "type": "uint16"},
                 {"name": "observationCardinalityNext", "type": "uint16"},
                 {"name": "feeProtocol", "type": "uint32"},
                 {"name": "unlocked", "type": "bool"}]},
]

# Don't churn gas on a position that has barely slipped out — it may well swing
# back on its own. Rebalance only once it is meaningfully outside.
DRIFT_THRESHOLD = 0.01     # 1% beyond the edge
MIN_POSITION_USD = 50.0


@dataclass
class Pos:
    token_id: int
    pair: str
    fee: int
    value_usd: float | None
    uncollected_usd: float | None
    in_range: bool
    drift: float


def _usd_value(sym0, dec0, amt0, sym1, dec1, amt1, tick: int) -> float | None:
    """Value the position when one leg is a stablecoin.

    The non-stable leg is priced off the pool's own current tick rather than an
    external feed — the pool is the thing being measured, so its price is the
    right one and it costs no extra call.

    Returns None when neither side is stable. An invented number is worse than
    an honest omission on a page whose whole claim is that the data is real.

    An out-of-range position holds ALL of its value in one token and zero of
    the other, so any valuation that needs both legs to be non-zero fails on
    exactly the positions this agent exists to find.
    """
    a0 = amt0 / (10**dec0)
    a1 = amt1 / (10**dec1)
    price0_in_1 = price_from_tick(tick, dec0, dec1)   # token1 per token0

    if sym1 in STABLES:
        return a1 + a0 * price0_in_1
    if sym0 in STABLES:
        return a0 + (a1 / price0_in_1 if price0_in_1 else 0.0)
    return None


class RangeKeeper:
    name = "rangekeeper"
    outcome = "liquidity"

    def observe(self, w3: Web3, net: Network, subject: str) -> Reading:
        npm = w3.eth.contract(address=cs(net.pcs_position_manager), abi=NPM_ABI)
        factory = w3.eth.contract(address=cs(net.pcs_factory), abi=FACTORY_ABI)
        owner = cs(subject)

        count = npm.functions.balanceOf(owner).call()
        positions: list[Pos] = []

        for i in range(min(count, 20)):     # cap: whales get summarised, not dumped
            tid = npm.functions.tokenOfOwnerByIndex(owner, i).call()
            p = npm.functions.positions(tid).call()
            (_, _, t0, t1, fee, tl, tu, liq, _, _, owed0, owed1) = p
            if liq == 0 and owed0 == 0 and owed1 == 0:
                continue                     # closed position, nothing to manage

            sym0, dec0 = token_meta(w3, t0)
            sym1, dec1 = token_meta(w3, t1)

            pool_addr = factory.functions.getPool(t0, t1, fee).call()
            if int(pool_addr, 16) == 0:
                continue
            pool = w3.eth.contract(address=pool_addr, abi=POOL_ABI)
            tick = pool.functions.slot0().call()[1]

            amt0, amt1 = amounts_for_liquidity(liq, tick, tl, tu)
            positions.append(Pos(
                token_id=tid,
                pair=f"{sym0}/{sym1}",
                fee=fee,
                value_usd=_usd_value(sym0, dec0, amt0, sym1, dec1, amt1, tick),
                uncollected_usd=_usd_value(sym0, dec0, owed0, sym1, dec1, owed1, tick),
                in_range=in_range(tick, tl, tu),
                drift=distance_pct(tick, tl, tu),
            ))

        return Reading(
            plain=self._plain(positions),
            metrics={
                "positions": len(positions),
                "out_of_range": sum(1 for p in positions if not p.in_range),
                "idle_usd": sum(p.value_usd or 0 for p in positions if not p.in_range),
                "max_drift": max((p.drift for p in positions), default=0.0),
            },
            detail=[
                f"#{p.token_id} {p.pair} {p.fee/10000:.2f}%  "
                f"{'IN RANGE' if p.in_range else f'OUT by {p.drift*100:.1f}%'}  "
                + (f"${p.value_usd:,.2f}" if p.value_usd else "value n/a")
                for p in positions
            ],
        )

    @staticmethod
    def _plain(positions: list[Pos]) -> str:
        if not positions:
            return "No PancakeSwap V3 liquidity here."
        out = [p for p in positions if not p.in_range]
        if not out:
            return f"{len(positions)} position(s), all in range and earning."
        idle = sum(p.value_usd or 0 for p in out)
        money = f"${idle:,.0f} " if idle else ""
        return (
            f"{money}out of range — earning nothing until it's moved."
            if len(out) == 1
            else f"{len(out)} positions out of range — {money}earning nothing."
        )

    def evaluate(self, reading: Reading) -> Decision:
        """
        CORRECTNESS GAP — must be closed before this agent executes anything.

        Out of range does not always mean broken. LPs deliberately place
        single-sided ranges away from spot as limit orders. Testing against
        live mainnet wallets found exactly this: a $974k USDT/USDC position
        sitting 9.6% out of range, which is a stable pair that does not drift
        that far — it was placed there on purpose.

        Rebalancing that position would cancel someone's limit order and
        execute a trade they never asked for. That is worse than doing nothing.

        We cannot tell the two apart from current state alone. It needs the
        mint tick from history: minted out of range -> limit order, leave it;
        drifted out after being in range -> genuine rebalance target. The
        indexer already reads these events, so the fix is to join against it.

        Until then this agent observes and never acts on drift.
        """
        out = reading.metrics["out_of_range"]
        drift = reading.metrics["max_drift"]
        idle = reading.metrics["idle_usd"]

        if out == 0:
            return Decision(False, "all positions in range")
        if drift < DRIFT_THRESHOLD:
            return Decision(False, f"drifted only {drift*100:.2f}% — may swing back")
        if idle and idle < MIN_POSITION_USD:
            return Decision(False, f"${idle:,.0f} too small to be worth the gas")
        return Decision(
            True,
            f"{out} position(s) out of range by {drift*100:.1f}%",
            plan=(
                f"re-centre {out} position(s) around the current price "
                "— PENDING mint-tick check to rule out deliberate limit orders"
            ),
        )


if __name__ == "__main__":
    main(RangeKeeper(), subject_help="wallet holding PancakeSwap V3 positions")
