"""GridRunner — trades a price range in steps.

Subject is a pool address rather than a wallet: a grid watches a market, not a
position.

    python -m strategy --subject 0x36696169... --network bsc-mainnet --describe

Crossings are counted across ticks and persisted, because a crossing the agent
slept through is invisible afterwards. "Crossings the price made vs. fills we
actually caught" is the honest measure of a grid bot and it cannot be
reconstructed from chain state later.
"""

from __future__ import annotations

import json
import os
from dataclasses import dataclass
from pathlib import Path

from web3 import Web3

from shared.chain import Network, cs, token_meta
from shared.harness import Decision, Reading, main

POOL_ABI = [
    {"name": "slot0", "type": "function", "stateMutability": "view", "inputs": [],
     "outputs": [{"name": "sqrtPriceX96", "type": "uint160"},
                 {"name": "tick", "type": "int24"},
                 {"name": "observationIndex", "type": "uint16"},
                 {"name": "observationCardinality", "type": "uint16"},
                 {"name": "observationCardinalityNext", "type": "uint16"},
                 {"name": "feeProtocol", "type": "uint32"},
                 {"name": "unlocked", "type": "bool"}]},
    {"name": "token0", "type": "function", "stateMutability": "view",
     "inputs": [], "outputs": [{"type": "address"}]},
    {"name": "token1", "type": "function", "stateMutability": "view",
     "inputs": [], "outputs": [{"type": "address"}]},
    {"name": "fee", "type": "function", "stateMutability": "view",
     "inputs": [], "outputs": [{"type": "uint24"}]},
]


@dataclass(frozen=True)
class Grid:
    """Deterministic. The LLM never picks these."""

    width_pct: float = 0.10   # band spans +/-10% around the anchor price
    levels: int = 20
    # A fill has to clear fees plus gas to be worth taking. At 20 levels across
    # 20% the step is ~1%, which comfortably clears a 0.05% pool on BSC gas.
    min_edge_pct: float = 0.002


DEFAULT_GRID = Grid()


def _state_path(pool: str) -> Path:
    p = Path(os.getenv("AGENT_LOG_DIR", "./data")) / f"grid-{pool[:10]}.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    return p


def _load(pool: str) -> dict:
    p = _state_path(pool)
    return json.loads(p.read_text()) if p.exists() else {}


def _save(pool: str, data: dict) -> None:
    _state_path(pool).write_text(json.dumps(data))


def cell_of(price: float, lo: float, hi: float, levels: int) -> int:
    """Which grid cell the price sits in. -1 below the band, `levels` above."""
    if price < lo:
        return -1
    if price >= hi:
        return levels
    return int((price - lo) / ((hi - lo) / levels))


class GridRunner:
    name = "gridrunner"
    outcome = "swings"

    def __init__(self, grid: Grid = DEFAULT_GRID) -> None:
        self.grid = grid

    def observe(self, w3: Web3, net: Network, subject: str) -> Reading:
        pool = w3.eth.contract(address=cs(subject), abi=POOL_ABI)
        tick = pool.functions.slot0().call()[1]
        t0, t1 = pool.functions.token0().call(), pool.functions.token1().call()
        fee = pool.functions.fee().call()

        sym0, dec0 = token_meta(w3, t0)
        sym1, dec1 = token_meta(w3, t1)
        price = (1.0001**tick) * (10 ** (dec0 - dec1))

        st = _load(subject)
        # Anchor the band on first sight, then hold it — re-anchoring every
        # tick would mean the price is always mid-band and never crosses.
        anchor = st.get("anchor", price)
        lo = anchor * (1 - self.grid.width_pct)
        hi = anchor * (1 + self.grid.width_pct)

        cell = cell_of(price, lo, hi, self.grid.levels)
        prev = st.get("cell")
        crossed = 0 if prev is None else abs(cell - prev)

        st.update({
            "anchor": anchor,
            "cell": cell,
            "crossings": st.get("crossings", 0) + crossed,
            "ticks": st.get("ticks", 0) + 1,
            "last_price": price,
        })
        _save(subject, st)

        return Reading(
            plain=self._plain(sym0, sym1, price, crossed, st, lo, hi, cell),
            metrics={
                "price": price, "cell": cell, "crossed_now": crossed,
                "crossings_total": st["crossings"], "ticks_observed": st["ticks"],
                "band_low": lo, "band_high": hi, "in_band": 0 <= cell < self.grid.levels,
            },
            detail=[
                f"{sym0}/{sym1} {fee/10000:.2f}%  price {price:,.6f}",
                f"band {lo:,.6f} – {hi:,.6f} across {self.grid.levels} levels",
                f"cell {cell}  ·  {st['crossings']} crossings over {st['ticks']} checks",
            ],
        )

    def _plain(self, sym0, sym1, price, crossed, st, lo, hi, cell) -> str:
        pair = f"{sym0}/{sym1}"
        if cell < 0 or cell >= self.grid.levels:
            return f"{pair} at {price:,.4f} — outside the grid band, sitting out."
        if crossed:
            return (
                f"{pair} crossed {crossed} grid level"
                f"{'s' if crossed > 1 else ''} — {crossed} order"
                f"{'s' if crossed > 1 else ''} would fill."
            )
        return f"{pair} at {price:,.4f} — inside the grid, waiting for a move."

    def evaluate(self, reading: Reading) -> Decision:
        m = reading.metrics
        if not m["in_band"]:
            return Decision(False, "price outside the configured band")
        if not m["crossed_now"]:
            return Decision(False, "no level crossed since last check")
        return Decision(
            True,
            f"{m['crossed_now']} level(s) crossed",
            plan=f"fill {m['crossed_now']} order(s) at cell {m['cell']}",
        )


if __name__ == "__main__":
    main(GridRunner(), subject_help="PancakeSwap V3 pool address to trade")
