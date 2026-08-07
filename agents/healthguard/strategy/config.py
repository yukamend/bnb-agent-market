"""Network config and thresholds.

Addresses taken from Venus's own deployment manifest
(VenusProtocol/venus-protocol deployments/<net>_addresses.json), not from
docs pages — the manifest is what the protocol actually ships.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Network:
    name: str
    chain_id: int
    rpc: str
    unitroller: str  # Comptroller proxy
    lens: str | None
    explorer: str


TESTNET = Network(
    name="bsc-testnet",
    chain_id=97,
    rpc="https://bsc-testnet-rpc.publicnode.com",
    unitroller="0x94d1820b2D1c7c7452A163983Dc888CEC546b77D",
    lens="0x17A6222fB8b4b6D852cA54f5bc376a6A2c6224Bd",
    explorer="https://testnet.bscscan.com",
)

MAINNET = Network(
    name="bsc-mainnet",
    chain_id=56,
    rpc="https://bsc-rpc.publicnode.com",
    unitroller="0xfD36E2c2a6789Db23113685031d7F16329158384",
    lens="0xe797804c5d4410777c70EF8769c4eB9C39BEF662",
    explorer="https://bscscan.com",
)

NETWORKS = {"bsc-testnet": TESTNET, "bsc-mainnet": MAINNET}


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

# Symbols treated as non-volatile when computing how far the collateral can
# fall before liquidation. A stable-only collateral basket cannot be liquidated
# by a price move at all — only by interest accrual.
STABLES = {"USDT", "USDC", "BUSD", "FDUSD", "USD1", "DAI", "lisUSD", "TUSD"}
