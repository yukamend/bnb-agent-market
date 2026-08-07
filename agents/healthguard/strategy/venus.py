"""Venus position reads and the health maths.

The single most valuable thing in this module is `drop_to_liquidation`. Health
factor 1.4 means nothing to a retail user; "liquidated if BNB drops 18%" means
everything. That translation is what the marketplace surfaces at L1, so it
lives here next to the maths it depends on rather than in the UI.
"""

from __future__ import annotations

from dataclasses import dataclass

from web3 import Web3

from .config import STABLES, Network

# Minimal ABI fragments. Full ABIs are noise; these are the calls we make.
COMPTROLLER_ABI = [
    {"name": "getAssetsIn", "type": "function", "stateMutability": "view",
     "inputs": [{"name": "account", "type": "address"}],
     "outputs": [{"name": "", "type": "address[]"}]},
    {"name": "markets", "type": "function", "stateMutability": "view",
     "inputs": [{"name": "vToken", "type": "address"}],
     "outputs": [{"name": "isListed", "type": "bool"},
                 {"name": "collateralFactorMantissa", "type": "uint256"},
                 {"name": "isVenus", "type": "bool"}]},
    {"name": "oracle", "type": "function", "stateMutability": "view",
     "inputs": [], "outputs": [{"name": "", "type": "address"}]},
]

VTOKEN_ABI = [
    {"name": "getAccountSnapshot", "type": "function", "stateMutability": "view",
     "inputs": [{"name": "account", "type": "address"}],
     "outputs": [{"name": "error", "type": "uint256"},
                 {"name": "vTokenBalance", "type": "uint256"},
                 {"name": "borrowBalance", "type": "uint256"},
                 {"name": "exchangeRateMantissa", "type": "uint256"}]},
    {"name": "symbol", "type": "function", "stateMutability": "view",
     "inputs": [], "outputs": [{"name": "", "type": "string"}]},
    {"name": "underlying", "type": "function", "stateMutability": "view",
     "inputs": [], "outputs": [{"name": "", "type": "address"}]},
]

ORACLE_ABI = [
    {"name": "getUnderlyingPrice", "type": "function", "stateMutability": "view",
     "inputs": [{"name": "vToken", "type": "address"}],
     "outputs": [{"name": "", "type": "uint256"}]},
]

WAD = 10**18


@dataclass
class Leg:
    """One market the account is in."""

    vtoken: str
    symbol: str          # e.g. "vBNB"
    asset: str           # e.g. "BNB"
    supplied_usd: float
    borrowed_usd: float
    collateral_factor: float
    volatile: bool


@dataclass
class Position:
    account: str
    legs: list[Leg]

    @property
    def borrow_usd(self) -> float:
        return sum(l.borrowed_usd for l in self.legs)

    @property
    def collateral_usd(self) -> float:
        """Collateral value already weighted by each market's collateral factor."""
        return sum(l.supplied_usd * l.collateral_factor for l in self.legs)

    @property
    def volatile_collateral_usd(self) -> float:
        return sum(
            l.supplied_usd * l.collateral_factor for l in self.legs if l.volatile
        )

    @property
    def health_factor(self) -> float | None:
        if self.borrow_usd <= 0:
            return None  # nothing borrowed — nothing to liquidate
        return self.collateral_usd / self.borrow_usd

    @property
    def drop_to_liquidation(self) -> float | None:
        """Fraction the volatile collateral can fall before liquidation.

        Liquidation when   stable + volatile*(1-d) == borrow
        so                 d = (collateral - borrow) / volatile

        Returns None when nothing is borrowed, or when the collateral basket is
        entirely stable — in that case no price move can liquidate the position,
        only interest accrual, and saying "liquidated if X drops N%" would be a
        lie.
        """
        if self.borrow_usd <= 0:
            return None
        vol = self.volatile_collateral_usd
        if vol <= 0:
            return None
        d = (self.collateral_usd - self.borrow_usd) / vol
        return max(0.0, min(1.0, d))

    @property
    def volatile_assets(self) -> list[str]:
        """Assets that actually move the liquidation point.

        Collateral factor 0 means the asset is supplied but lends no borrowing
        power, so its price is irrelevant to liquidation. Naming it in the L1
        sentence would be simply false — a real mainnet position we tested
        against supplies $15k of DOGE at cf 0.
        """
        return sorted(
            {
                l.asset
                for l in self.legs
                if l.volatile and l.supplied_usd > 0 and l.collateral_factor > 0
            }
        )


def _asset_name(vsymbol: str) -> str:
    return vsymbol[1:] if vsymbol.startswith("v") else vsymbol


def read_position(w3: Web3, net: Network, account: str) -> Position:
    """Read every market the account has entered and value it via Venus' oracle."""
    account = Web3.to_checksum_address(account)
    comptroller = w3.eth.contract(
        address=Web3.to_checksum_address(net.unitroller), abi=COMPTROLLER_ABI
    )
    oracle = w3.eth.contract(
        address=comptroller.functions.oracle().call(), abi=ORACLE_ABI
    )

    legs: list[Leg] = []
    for vt in comptroller.functions.getAssetsIn(account).call():
        v = w3.eth.contract(address=vt, abi=VTOKEN_ABI)
        err, vbal, borrow, xrate = v.functions.getAccountSnapshot(account).call()
        if err != 0:
            continue

        symbol = v.functions.symbol().call()
        _, cf_mantissa, _ = comptroller.functions.markets(vt).call()

        # Venus oracle returns price scaled so that price * amount / 1e36 is USD
        # for an 18-decimal underlying; the scaling already accounts for the
        # underlying's decimals, so we divide consistently below.
        price = oracle.functions.getUnderlyingPrice(vt).call()

        supplied_underlying = (vbal * xrate) // WAD
        supplied_usd = supplied_underlying * price / 1e36
        borrowed_usd = borrow * price / 1e36

        asset = _asset_name(symbol)
        legs.append(
            Leg(
                vtoken=vt,
                symbol=symbol,
                asset=asset,
                supplied_usd=supplied_usd,
                borrowed_usd=borrowed_usd,
                collateral_factor=cf_mantissa / WAD,
                volatile=asset not in STABLES,
            )
        )

    return Position(account=account, legs=legs)


def repay_to_reach(pos: Position, target_hf: float) -> float:
    """USD of debt to repay to bring the position back to `target_hf`.

    Repaying reduces borrow only, so:  collateral / (borrow - r) = target
    """
    if pos.borrow_usd <= 0:
        return 0.0
    needed = pos.borrow_usd - (pos.collateral_usd / target_hf)
    return max(0.0, min(pos.borrow_usd, needed))


def describe(pos: Position) -> str:
    """The L1 sentence. This is what ends up on the agent's evidence line."""
    hf = pos.health_factor
    if hf is None:
        return "No borrowing — nothing to protect right now."
    drop = pos.drop_to_liquidation
    if drop is None:
        return (
            f"Borrowing ${pos.borrow_usd:,.0f} against stable collateral. "
            "No price move can liquidate this — only interest build-up."
        )
    # "or" would be a lie: the drop applies to the whole volatile basket
    # falling together, not to any single asset moving on its own. One asset
    # dropping that far is survivable when the others hold.
    names = pos.volatile_assets
    if not names:
        assets, verb = "your collateral", "falls"
    elif len(names) == 1:
        assets, verb = names[0], "drops"
    else:
        assets = " and ".join([", ".join(names[:-1]), names[-1]])
        verb = "fall together"
    return (
        f"Borrowing ${pos.borrow_usd:,.0f}. "
        f"Liquidated if {assets} {verb} {drop * 100:.0f}%."
    )
