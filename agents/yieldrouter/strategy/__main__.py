"""YieldRouter — finds idle assets and where they'd earn more.

    python -m strategy --subject 0x... --network bsc-mainnet --describe
"""

from __future__ import annotations

from dataclasses import dataclass

from web3 import Web3

from shared.chain import ERC20_ABI, STABLES, Network, cs, token_meta
from shared.harness import Decision, Reading, main

COMPTROLLER_ABI = [
    {"name": "getAllMarkets", "type": "function", "stateMutability": "view",
     "inputs": [], "outputs": [{"type": "address[]"}]},
]

VTOKEN_ABI = [
    {"name": "supplyRatePerBlock", "type": "function", "stateMutability": "view",
     "inputs": [], "outputs": [{"type": "uint256"}]},
    {"name": "underlying", "type": "function", "stateMutability": "view",
     "inputs": [], "outputs": [{"type": "address"}]},
    {"name": "symbol", "type": "function", "stateMutability": "view",
     "inputs": [], "outputs": [{"type": "string"}]},
]

# BSC block time is not a constant — it has been reduced by successive upgrades,
# so any blocks-per-year figure is an assumption with a shelf life. We derive it
# from observed block timestamps instead of hardcoding, and label the APY as
# approximate. Getting this wrong would silently misstate every rate on the page.
SAMPLE_BLOCKS = 5_000

MIN_IDLE_USD = 25.0        # below this, gas eats the gain
MIN_APR_GAIN = 0.005       # 0.5% — don't move money for noise
# Above this, the market is dead or misconfigured rather than generous.
MAX_PLAUSIBLE_APR = 1.0    # 100% simple APR


@dataclass
class Idle:
    symbol: str
    amount: float
    usd: float | None


@dataclass
class Venue:
    market: str
    asset: str
    apy: float


def blocks_per_year(w3: Web3) -> float:
    head = w3.eth.block_number
    now = w3.eth.get_block(head)["timestamp"]
    then = w3.eth.get_block(head - SAMPLE_BLOCKS)["timestamp"]
    secs_per_block = (now - then) / SAMPLE_BLOCKS
    return 365 * 24 * 3600 / secs_per_block


class YieldRouter:
    name = "yieldrouter"
    outcome = "idle"

    def observe(self, w3: Web3, net: Network, subject: str) -> Reading:
        owner = cs(subject)
        bpy = blocks_per_year(w3)

        comptroller = w3.eth.contract(
            address=cs(net.venus_unitroller), abi=COMPTROLLER_ABI
        )
        markets = comptroller.functions.getAllMarkets().call()

        venues: list[Venue] = []
        idle: list[Idle] = []

        for vt in markets[:30]:
            v = w3.eth.contract(address=vt, abi=VTOKEN_ABI)
            try:
                rate = v.functions.supplyRatePerBlock().call()
                vsym = v.functions.symbol().call()
            except Exception:
                continue

            # Dead and deprecated markets report nonsense rates. Venus still
            # lists UST (the collapsed Terra stable), whose supplyRatePerBlock
            # compounds to ~1e14 % APY. Publishing that once would discredit
            # every other number on the page, so implausible rates are dropped
            # rather than clamped — we do not know what the real rate is.
            simple_apr = (rate / 1e18) * bpy
            if simple_apr > MAX_PLAUSIBLE_APR:
                continue
            apy = (1 + rate / 1e18) ** bpy - 1 if rate else 0.0
            asset = vsym[1:] if vsym.startswith("v") else vsym
            venues.append(Venue(market=vt, asset=asset, apy=apy))

            # What does this wallet hold, idle, that this market would pay for?
            try:
                underlying = v.functions.underlying().call()
            except Exception:
                continue                      # vBNB has no underlying() — native
            try:
                sym, dec = token_meta(w3, underlying)
                bal = w3.eth.contract(
                    address=cs(underlying), abi=ERC20_ABI
                ).functions.balanceOf(owner).call()
            except Exception:
                continue
            if bal == 0:
                continue
            amt = bal / (10**dec)
            idle.append(Idle(sym, amt, amt if sym in STABLES else None))

        best = {}
        for v in venues:
            if v.asset not in best or v.apy > best[v.asset].apy:
                best[v.asset] = v

        # Dust is not an opportunity. Filtering only in evaluate() let the
        # sentence claim "$0 sitting idle", which is worse than saying nothing:
        # it makes every other number on the page look unchecked.
        opportunities = [
            (i, best[i.symbol])
            for i in idle
            if i.symbol in best
            and best[i.symbol].apy > MIN_APR_GAIN
            and (i.usd is None or i.usd >= MIN_IDLE_USD)
        ]
        known_usd = sum(i.usd or 0 for i, _ in opportunities)

        return Reading(
            plain=self._plain(opportunities, known_usd),
            metrics={
                "idle_tokens": len(idle),
                "opportunities": len(opportunities),
                "idle_usd_known": known_usd,
                "best_apy": max((v.apy for v in venues), default=0.0),
                "blocks_per_year": round(bpy),
            },
            detail=(
                [f"{i.symbol}: {i.amount:,.4f} idle → Venus pays {v.apy*100:.2f}%"
                 for i, v in opportunities]
                or [f"top Venus rate: {v.asset} {v.apy*100:.2f}%"
                    for v in sorted(venues, key=lambda x: -x.apy)[:3]]
            ),
        )

    @staticmethod
    def _plain(opportunities, known_usd) -> str:
        if not opportunities:
            return "Nothing idle that a lending market would pay for."
        top = max(opportunities, key=lambda p: p[1].apy)
        money = f"${known_usd:,.0f} " if known_usd else ""
        return (
            f"{money}sitting idle. Venus is paying "
            f"{top[1].apy*100:.1f}% on {top[1].asset} right now."
        )

    def evaluate(self, reading: Reading) -> Decision:
        m = reading.metrics
        if not m["opportunities"]:
            return Decision(False, "nothing idle worth moving")
        if m["idle_usd_known"] and m["idle_usd_known"] < MIN_IDLE_USD:
            return Decision(
                False, f"${m['idle_usd_known']:,.0f} too small to beat gas"
            )
        return Decision(
            True,
            f"{m['opportunities']} idle balance(s) could be earning",
            plan=f"supply idle balances to Venus at up to {m['best_apy']*100:.1f}%",
        )


if __name__ == "__main__":
    main(YieldRouter(), subject_help="wallet to check for idle assets")
