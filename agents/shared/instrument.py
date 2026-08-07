"""Structured action log — one JSON object per line.

Emitted from the first run, because some of this cannot be reconstructed later:
missed grid crossings and breach-response latency exist only if you record them
as they happen.

`plain` is the agent's own L1 sentence. It is what the marketplace shows as the
evidence line, so each agent owns its phrasing rather than the UI guessing.
The tx hash is the join key to on-chain records, which remain the source of
truth for anything displayed as evidence.
"""
from __future__ import annotations

import json
import os
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any


@dataclass
class Action:
    agent: str
    outcome: str
    subject: str          # account or position being watched
    kind: str             # heartbeat | trigger | act | skip | error
    plain: str = ""       # L1 sentence
    metrics: dict[str, Any] = field(default_factory=dict)
    # How often this agent is scheduled to check in, in seconds. Recorded
    # rather than inferred: cadence inference cannot know about a schedule
    # change until after it has already reported a healthy agent as dead.
    cadence_s: int | None = None
    tx_hash: str | None = None
    gas_used: int | None = None
    latency_ms: int | None = None
    note: str | None = None
    ts: float = field(default_factory=time.time)


def log_path(agent: str) -> Path:
    p = Path(os.getenv("AGENT_LOG_DIR", "./data")) / f"{agent}.jsonl"
    p.parent.mkdir(parents=True, exist_ok=True)
    return p


def emit(a: Action) -> None:
    line = json.dumps(asdict(a), separators=(",", ":"), default=str)
    with log_path(a.agent).open("a") as fh:
        fh.write(line + "\n")
    print(line, flush=True)
