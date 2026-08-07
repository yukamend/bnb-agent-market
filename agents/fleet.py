"""Fleet runner — all four agents in one process.

    python fleet.py                 # run forever
    python fleet.py --once          # single sweep
    python fleet.py --only gridrunner

Each agent's `strategy` package is loaded by path under a unique module name;
all four are literally called `strategy`, so a plain import would collide in
sys.modules.

Agents are staggered rather than fired together — four agents times ~30 RPC
calls arriving simultaneously is what gets a public endpoint to rate-limit you,
and rate limiting looks exactly like an agent being down.
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

from shared.chain import NETWORKS, connect          # noqa: E402
from shared.harness import tick                     # noqa: E402
from shared.instrument import Action, emit          # noqa: E402
from shared.signer import ObserveSigner             # noqa: E402


def load(agent: str, module: str, cls: str):
    """Import agents/<agent>/strategy/<module>.py under a unique name."""
    path = ROOT / agent / "strategy" / f"{module}.py"
    spec = importlib.util.spec_from_file_location(f"{agent}_{module}", path)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    # The package's __init__ puts agents/ on sys.path; relative imports inside
    # the module need its package identity, so register the parent too.
    pkg_spec = importlib.util.spec_from_file_location(
        f"{agent}_strategy", ROOT / agent / "strategy" / "__init__.py",
        submodule_search_locations=[str(ROOT / agent / "strategy")],
    )
    pkg = importlib.util.module_from_spec(pkg_spec)
    sys.modules[pkg_spec.name] = pkg
    pkg_spec.loader.exec_module(pkg)
    mod.__package__ = pkg_spec.name
    sys.modules[f"{pkg_spec.name}.{module}"] = mod
    spec.loader.exec_module(mod)
    return getattr(mod, cls)()


def watchlist() -> list[dict]:
    return json.loads((ROOT / "watchlist.json").read_text())["watch"]


def build():
    return {
        "healthguard": lambda: load("healthguard", "agent", "HealthGuard"),
        "rangekeeper": lambda: load("rangekeeper", "__main__", "RangeKeeper"),
        "gridrunner": lambda: load("gridrunner", "__main__", "GridRunner"),
        "yieldrouter": lambda: load("yieldrouter", "__main__", "YieldRouter"),
    }


def main() -> None:
    ap = argparse.ArgumentParser(prog="fleet")
    ap.add_argument("--once", action="store_true")
    ap.add_argument("--only")
    # 15 min. Liveness does not need finer resolution — the featured strip only
    # cares whether an agent acted recently — and RPC quota is the real
    # constraint on a free tier.
    ap.add_argument("--interval", type=int, default=900)
    ap.add_argument("--stagger", type=int, default=10)
    args = ap.parse_args()

    builders = build()
    entries = [w for w in watchlist() if not args.only or w["agent"] == args.only]

    strategies: dict[str, object] = {}
    for w in entries:
        if w["agent"] not in strategies:
            strategies[w["agent"]] = builders[w["agent"]]()

    signer = ObserveSigner()
    sweep = 0

    while True:
        for w in entries:
            # `every` lets an agent skip sweeps. Lending rates move on the scale
            # of hours, so re-reading 30 Venus markets every 15 minutes spends
            # most of the RPC budget on data that has not changed.
            if sweep % w.get("every", 1) != 0:
                continue

            strat = strategies[w["agent"]]
            net = NETWORKS[w.get("network", "bsc-mainnet")]
            try:
                cadence = args.interval * w.get("every", 1)
                emit(tick(strat, connect(net), net, w["subject"], signer,
                          cadence_s=cadence))
            except Exception as exc:
                emit(Action(agent=w["agent"], outcome=getattr(strat, "outcome", "?"),
                            subject=w["subject"], kind="error",
                            note=f"{type(exc).__name__}: {exc}"))
            time.sleep(args.stagger)

        if args.once:
            return
        sweep += 1
        time.sleep(args.interval)


if __name__ == "__main__":
    main()
