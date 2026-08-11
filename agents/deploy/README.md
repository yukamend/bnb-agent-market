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

## Keeping the site's data live

The fleet uploads a tail of its logs; the site fetches them and builds profiles
at request time with a 60s cache. Without this the deployed snapshot is only as
fresh as the last `pnpm indexer` plus a push — we shipped a page reading
"Probe 1 day ago" about an agent that had checked in 15 minutes earlier.

On the box, add the blob token and a timer:

```bash
# token from Vercel → Storage → Blob → .env.local
echo "BLOB_READ_WRITE_TOKEN=vercel_blob_rw_..." >> /etc/bam/fleet.env

# every 10 minutes
systemctl edit --force --full bam-upload.timer
```

The uploader ships a TAIL (2000 lines), not the whole log: the site only needs
enough for liveness and the 7-day sparkline, and the full file grows ~141 KB/day.

On Vercel, set `SNAPSHOT_URL` to the blob prefix (e.g.
`https://<store>.public.blob.vercel-storage.com/fleet`). If it is unset or the
fetch fails, the site falls back to the committed file and says so in the
server log — never silently.

## Commit identity

Vercel rejects deployments whose commit author email is not linked to the
GitHub account. This repo has no committed git identity, so a commit made
without explicit author flags picks up the machine default
(`user@Hostname.local`) and its deploy is blocked — which looks exactly like
the Git integration being broken.

Set it once per clone:

```bash
git config user.email "yukamend01@gmail.com"
git config user.name "yukamend"
```
