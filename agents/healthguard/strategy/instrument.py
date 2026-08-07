"""Structured action log.

Emitted from the first deploy, because some of this cannot be reconstructed
later. `breach_to_landed_ms` in particular is the metric this agent is ranked
on — response latency is what a health-factor agent is actually selling, and it
only exists if you record the breach timestamp at the moment you see it.

One JSON object per line. The indexer reads these alongside on-chain events to
build Facts; the tx hash is the join key and the on-chain record stays the
source of truth for anything shown as evidence.
"""

from __future__ import annotations

import json
import os
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path


@dataclass
class Action:
    agent: str
    outcome: str
    account: str
    kind: str  # "heartbeat" | "breach" | "repay" | "skip" | "error"

    hf_before: float | None = None
    hf_after: float | None = None
    drop_before: float | None = None
    drop_after: float | None = None
    repay_usd: float | None = None

    tx_hash: str | None = None
    gas_used: int | None = None
    gas_cost_usd: float | None = None

    # Latency from seeing the breach to the tx landing. The ranking metric.
    breach_to_landed_ms: int | None = None

    note: str | None = None
    ts: float = field(default_factory=time.time)


def log_path() -> Path:
    p = Path(os.getenv("HEALTHGUARD_LOG", "./data/healthguard.jsonl"))
    p.parent.mkdir(parents=True, exist_ok=True)
    return p


def emit(action: Action) -> None:
    line = json.dumps(asdict(action), separators=(",", ":"))
    with log_path().open("a") as fh:
        fh.write(line + "\n")
    print(line, flush=True)
