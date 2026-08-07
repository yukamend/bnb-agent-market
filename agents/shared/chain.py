"""Networks and protocol addresses.

Every address here was verified on-chain before being written down: Venus from
the protocol's own deployment manifest, PancakeSwap by calling `factory()` on
the position manager and confirming it returns the factory we expected.
"""
from __future__ import annotations

from dataclasses import dataclass

from web3 import Web3


@dataclass(frozen=True)
class Network:
    name: str
    chain_id: int
    rpc: str
    explorer: str
    # Venus core pool
    venus_unitroller: str
    # PancakeSwap V3
    pcs_position_manager: str
    pcs_factory: str


TESTNET = Network(
    name="bsc-testnet", chain_id=97,
    rpc="https://bsc-testnet-rpc.publicnode.com",
    explorer="https://testnet.bscscan.com",
    venus_unitroller="0x94d1820b2D1c7c7452A163983Dc888CEC546b77D",
    pcs_position_manager="0x427bF5b37357632377eCbEC9de3626C71A5396c1",
    pcs_factory="0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865",
)

MAINNET = Network(
    name="bsc-mainnet", chain_id=56,
    rpc="https://bsc-rpc.publicnode.com",
    explorer="https://bscscan.com",
    venus_unitroller="0xfD36E2c2a6789Db23113685031d7F16329158384",
    pcs_position_manager="0x46A15B0b27311cedF172AB29E4f4766fbE7F4364",
    pcs_factory="0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865",
)

NETWORKS = {n.name: n for n in (TESTNET, MAINNET)}


def _apply_rpc_overrides() -> None:
    """Let BSC_RPC_URL / BSC_TESTNET_RPC_URL replace the public defaults.

    The public endpoints are fine for one-off runs but will rate-limit a
    continuous fleet, and rate limiting is indistinguishable from an agent
    being down — which costs the agent its liveness ranking.
    """
    import dataclasses
    import os

    for key, name in (("BSC_RPC_URL", "bsc-mainnet"),
                      ("BSC_TESTNET_RPC_URL", "bsc-testnet")):
        url = os.getenv(key)
        if url:
            NETWORKS[name] = dataclasses.replace(NETWORKS[name], rpc=url)


_apply_rpc_overrides()

# Treated as $1. Used to value pairs and to decide what counts as volatile.
STABLES = {"USDT", "USDC", "BUSD", "FDUSD", "USD1", "DAI", "lisUSD", "TUSD"}

ERC20_ABI = [
    {"name": "symbol", "type": "function", "stateMutability": "view",
     "inputs": [], "outputs": [{"type": "string"}]},
    {"name": "decimals", "type": "function", "stateMutability": "view",
     "inputs": [], "outputs": [{"type": "uint8"}]},
    {"name": "balanceOf", "type": "function", "stateMutability": "view",
     "inputs": [{"type": "address"}], "outputs": [{"type": "uint256"}]},
]


def connect(net: Network) -> Web3:
    """Connect, with the PoA middleware BSC requires.

    BSC is proof-of-authority, so its block headers carry a 280-byte extraData
    field where web3.py expects 32. Any `get_block()` raises ExtraDataLengthError
    without this. Pure `call()`s are unaffected, which is why it only surfaces
    once an agent reads block timestamps — a trap worth disarming centrally.
    """
    w3 = Web3(Web3.HTTPProvider(net.rpc))
    try:
        from web3.middleware import ExtraDataToPOAMiddleware

        w3.middleware_onion.inject(ExtraDataToPOAMiddleware, layer=0)
    except ImportError:  # older web3 naming
        from web3.middleware import geth_poa_middleware  # type: ignore

        w3.middleware_onion.inject(geth_poa_middleware, layer=0)
    return w3


def cs(addr: str) -> str:
    return Web3.to_checksum_address(addr)


_token_cache: dict[str, tuple[str, int]] = {}


def token_meta(w3: Web3, addr: str) -> tuple[str, int]:
    """(symbol, decimals), cached — these never change and cost an RPC each."""
    key = addr.lower()
    if key not in _token_cache:
        c = w3.eth.contract(address=cs(addr), abi=ERC20_ABI)
        _token_cache[key] = (c.functions.symbol().call(), c.functions.decimals().call())
    return _token_cache[key]
