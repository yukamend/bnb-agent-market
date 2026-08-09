# Deploying the fleet

Plain VPS. The strategy loops are ordinary Python — AgentCore only buys the LLM
runtime, and the triggers are deterministic, so there is nothing to gain from it
here.

Paste `cloud-init.yaml` into Hetzner's Cloud config box at creation — it does
the user, directories, packages and SSH hardening before you ever log in. Then:

```bash
# on the box

rsync -a --exclude .venv --exclude data ./agents/ root@BOX:/opt/bam/agents/
ssh root@BOX 'cd /opt/bam/agents && python3 -m venv .venv && .venv/bin/pip install -q web3'

sudo cp deploy/fleet.service /etc/systemd/system/bam-fleet.service
sudo systemctl enable --now bam-fleet
journalctl -u bam-fleet -f
```

## RPC

Public endpoints will rate-limit a continuous fleet, and rate limiting is
indistinguishable from an agent being down. Point `shared/chain.py` at a paid
endpoint before this runs unattended — the same one the test-run fork pool
needs.

## What accrues

`$AGENT_LOG_DIR/<agent>.jsonl`, one Action per tick. Heartbeats prove liveness
(the featured strip's "last seen" tier). Triggers and acts become evidence —
but only for positions the agent was actually hired to manage.
