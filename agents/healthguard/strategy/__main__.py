"""Entrypoint.

    python -m strategy --account 0x... --network bsc-mainnet --once

Defaults to observe mode: reads real chain state, decides, sends nothing.
That lets the strategy be validated against live positions before any wallet,
any funds, or any session key exists.
"""
from __future__ import annotations

import argparse

from web3 import Web3

from .config import DEFAULT_POLICY, NETWORKS
from .loop import run
from .signer import ObserveSigner
from .venus import describe, read_position


def main() -> None:
    ap = argparse.ArgumentParser(prog="healthguard")
    ap.add_argument("--account", required=True)
    ap.add_argument("--network", default="bsc-testnet", choices=list(NETWORKS))
    ap.add_argument("--once", action="store_true")
    ap.add_argument("--describe", action="store_true",
                    help="print the L1 sentence and exit")
    args = ap.parse_args()

    net = NETWORKS[args.network]
    w3 = Web3(Web3.HTTPProvider(net.rpc))

    if args.describe:
        pos = read_position(w3, net, args.account)
        print(describe(pos))
        for leg in pos.legs:
            print(f"  {leg.symbol:10} supplied ${leg.supplied_usd:>12,.2f}  "
                  f"borrowed ${leg.borrowed_usd:>12,.2f}  cf {leg.collateral_factor:.2f}")
        return

    run(w3, net, args.account, DEFAULT_POLICY, ObserveSigner(), once=args.once)


if __name__ == "__main__":
    main()
