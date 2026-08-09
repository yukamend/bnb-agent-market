"""Register the four agents on the ERC-8004 Identity Registry.

    python register.py --dry-run          # estimate only, sends nothing
    python register.py --fund             # split gas from the funded wallet
    python register.py --network bsc-mainnet

Wraps the bnbagent SDK rather than the `bag` CLI so the whole fleet registers
in one pass and the resulting agent IDs get written straight back into
manifest.json — the marketplace reads tokenId from there, and a half-recorded
registration is worse than none.

Endpoints point at the marketplace, not the agents: the agents are strategy
loops on a VPS with no inbound HTTP, and the marketplace is the thing with a
stable public URL.
"""

from __future__ import annotations

import argparse
import base64
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from web3 import Web3

from bnbagent.core.abis import load_abi
from bnbagent.erc8004.agent_uri import AgentURIGenerator as G
from shared.chain import NETWORKS, connect

ROOT = Path(__file__).resolve().parent
MARKETPLACE = "https://bnb-agent-market.vercel.app"

REGISTRY = {
    "bsc-mainnet": "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432",
    "bsc-testnet": "0x8004A818BFB912233c491871b3d84c89A494BD9e",
}

# The wallet that receives the initial transfer and funds the rest.
FUNDER = "healthguard"


def keystore_path(agent: str) -> Path:
    d = ROOT / agent / ".studio" / "wallets"
    files = sorted(d.glob("*.json")) if d.exists() else []
    if not files:
        raise SystemExit(f"no keystore for {agent} — run `bag wallet new` first")
    return files[0]


def load_account(agent: str, password: str):
    from eth_account import Account

    data = json.loads(keystore_path(agent).read_text())
    return Account.from_key(Account.decrypt(data, password))


def agent_uri(entry: dict, agent_id: str) -> str:
    """Base64 data: URI. The registration file lives ON-CHAIN, not at a link —
    so renaming later costs a setAgentURI tx rather than a file edit."""
    rf = G.generate_registration_file(
        name=entry["name"],
        description=entry["oneLiner"],
        endpoints=[
            {
                "name": "A2A",
                "endpoint": f"{MARKETPLACE}/agents/{agent_id}/.well-known/agent-card.json",
                "version": "0.3.0",
            }
        ],
    )
    blob = json.dumps(rf, sort_keys=True, separators=(",", ":")).encode()
    return "data:application/json;base64," + base64.b64encode(blob).decode()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--network", default="bsc-mainnet", choices=list(REGISTRY))
    ap.add_argument("--dry-run", action="store_true", help="estimate only")
    ap.add_argument("--fund", action="store_true",
                    help="split gas from the funder wallet before registering")
    args = ap.parse_args()

    password = (ROOT / ".wallet-password").read_text().strip()
    manifest_path = ROOT / "manifest.json"
    manifest = json.loads(manifest_path.read_text())
    agents = manifest["agents"]

    net = NETWORKS[args.network]
    w3 = connect(net)
    registry = w3.eth.contract(
        address=w3.to_checksum_address(REGISTRY[args.network]),
        abi=load_abi("IdentityRegistry.json"),
    )

    accounts = {a: load_account(a, password) for a in agents}
    print(f"network: {net.name}  registry: {REGISTRY[args.network]}\n")
    for a, acct in accounts.items():
        bal = w3.eth.get_balance(acct.address)
        print(f"  {a:12} {acct.address}  {w3.from_wei(bal,'ether')} BNB")
    print()

    gas_price = w3.eth.gas_price

    # --- fund the others from the funder wallet -------------------------
    if args.fund:
        funder = accounts[FUNDER]
        others = [a for a in agents if a != FUNDER]
        # Estimate once; everyone needs roughly the same.
        need = 487_500 * gas_price
        share = int(need * 3)          # 3x headroom for later setAgentURI
        for a in others:
            if w3.eth.get_balance(accounts[a].address) >= need:
                print(f"  {a}: already funded, skipping")
                continue
            tx = {
                "to": accounts[a].address, "value": share,
                "gas": 21000, "gasPrice": gas_price,
                "nonce": w3.eth.get_transaction_count(funder.address),
                "chainId": net.chain_id,
            }
            signed = funder.sign_transaction(tx)
            h = w3.eth.send_raw_transaction(signed.raw_transaction)
            w3.eth.wait_for_transaction_receipt(h, timeout=180)
            print(f"  funded {a}: {w3.from_wei(share,'ether')} BNB  {h.hex()}")
        print()

    # --- register --------------------------------------------------------
    for a, entry in agents.items():
        if entry.get("tokenId"):
            print(f"  {a:12} already registered as #{entry['tokenId']}, skipping")
            continue

        acct = accounts[a]
        uri = agent_uri(entry, a)
        fn = registry.get_function_by_signature("register(string)")(uri)

        try:
            gas = fn.estimate_gas({"from": acct.address})
        except Exception as exc:
            print(f"  {a:12} ESTIMATE FAILED: {type(exc).__name__}: {exc}")
            continue

        cost = gas * gas_price
        print(f"  {a:12} gas {gas:,}  cost {w3.from_wei(cost,'ether'):.8f} BNB", end="")

        if args.dry_run:
            print("  [dry run]")
            continue

        if w3.eth.get_balance(acct.address) < cost:
            print("  INSUFFICIENT BALANCE")
            continue

        tx = fn.build_transaction({
            "from": acct.address,
            "nonce": w3.eth.get_transaction_count(acct.address),
            "gas": int(gas * 1.2),
            "gasPrice": gas_price,
            "chainId": net.chain_id,
        })
        signed = acct.sign_transaction(tx)
        h = w3.eth.send_raw_transaction(signed.raw_transaction)
        rcpt = w3.eth.wait_for_transaction_receipt(h, timeout=300)

        # agentId is the ERC-721 tokenId from the Transfer event.
        token_id = None
        for log in rcpt["logs"]:
            if len(log["topics"]) == 4:
                token_id = int(log["topics"][3].hex(), 16)
                break

        print(f"  -> #{token_id}  {net.explorer}/tx/0x{h.hex().lstrip('0x')}")
        entry["tokenId"] = str(token_id) if token_id is not None else None
        # Write after EVERY registration, not at the end: a crash mid-run must
        # not lose the ids of agents already registered on-chain.
        manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    main()
