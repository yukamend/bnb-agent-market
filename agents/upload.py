"""Upload the fleet's recent log tail so the site can read it live.

    python upload.py --dry-run
    python upload.py            # needs BLOB_READ_WRITE_TOKEN

Uploads a TAIL, not the whole log. The site only needs enough history for
liveness and the 7-day sparkline; shipping the full file would grow without
bound (~141 KB/day) and be re-fetched on every revalidation.

The box stays Python-only — no Node, no workspace install. It publishes raw
JSONL and the web app builds profiles from it with the same @bam/core code the
CLI uses, so a page render and a local indexer run cannot disagree.
"""

from __future__ import annotations

import argparse
import json
import os
import urllib.request
from pathlib import Path

# 7 days at the finest cadence (96/day) is ~672 lines. 2000 leaves headroom for
# a schedule change without ever shipping the whole file.
TAIL_LINES = 2000

BLOB_API = "https://blob.vercel-storage.com"
PREFIX = "fleet"


def tail(path: Path, n: int = TAIL_LINES) -> bytes:
    lines = path.read_text().splitlines()
    return ("\n".join(lines[-n:]) + "\n").encode()


def upload(name: str, body: bytes, token: str) -> str:
    req = urllib.request.Request(
        f"{BLOB_API}/{PREFIX}/{name}",
        data=body,
        method="PUT",
        headers={
            "authorization": f"Bearer {token}",
            "x-api-version": "7",
            # Explicit, not inherited: the site fetches these with a plain
            # unauthenticated request, so they must be publicly readable.
            # Contents are heartbeats about public addresses — the same data
            # the site already renders.
            "x-access": "public",
            "x-content-type": "application/x-ndjson",
            # Stable path, so the site's SNAPSHOT_URL never changes.
            "x-add-random-suffix": "0",
            "x-cache-control-max-age": "60",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as res:
        return json.loads(res.read())["url"]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data-dir", default=os.getenv("AGENT_LOG_DIR", "./data"))
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    token = os.getenv("BLOB_READ_WRITE_TOKEN")
    if not token and not args.dry_run:
        raise SystemExit("BLOB_READ_WRITE_TOKEN not set")

    for path in sorted(Path(args.data_dir).glob("*.jsonl")):
        body = tail(path)
        lines = body.count(b"\n")
        if args.dry_run:
            print(f"  would upload {path.name:22} {lines:>5} lines  {len(body):>7} bytes")
            continue
        url = upload(path.name, body, token)
        print(f"  {path.name:22} {lines:>5} lines -> {url}")


if __name__ == "__main__":
    main()
