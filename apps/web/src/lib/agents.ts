/**
 * Agent data for the page.
 *
 * Three sources, in order of freshness:
 *
 *   1. SNAPSHOT_URL — the tail the fleet uploads. Live, revalidated every 60s.
 *   2. The committed apps/web/data/agents.json — only as fresh as the last
 *      indexer run and push.
 *   3. Mocks — dev only, and it says so loudly.
 *
 * The profile-building itself is @bam/core, identical to what the CLI runs, so
 * the deployed site and a local run cannot disagree about what the data means.
 *
 * Falling back is never silent. A page quietly serving day-old numbers while
 * claiming to be real-time is the failure this whole path exists to prevent.
 */

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildProfiles,
  parseJsonl,
  type AgentProfile,
  type LoggedAction,
  type ManifestEntry,
} from '@bam/core';
import { MOCK_AGENTS } from './mock';

/** Seconds the fetched tail is cached. The fleet sweeps every 15 min. */
const REVALIDATE_S = 60;

export type SnapshotSource = 'live' | 'committed' | 'mock';

export interface Snapshot {
  agents: AgentProfile[];
  source: SnapshotSource;
  /** When the freshest observation in this snapshot was taken. */
  asOf: string | null;
}

function manifest(): Record<string, ManifestEntry> {
  const p = join(process.cwd(), 'data', 'manifest.json');
  return JSON.parse(readFileSync(p, 'utf8')).agents;
}

function freshest(agents: AgentProfile[]): string | null {
  const stamps = agents
    .map((a) => a.readiness.lastProbeAt)
    .filter((s): s is string => Boolean(s));
  return stamps.length ? stamps.sort().at(-1)! : null;
}

/**
 * Fetch the fleet's uploaded tail: one JSONL per agent under a common prefix.
 */
async function fromLive(base: string): Promise<AgentProfile[] | null> {
  const m = manifest();
  try {
    const entries = await Promise.all(
      Object.keys(m).map(async (id): Promise<[string, LoggedAction[]]> => {
        const res = await fetch(`${base.replace(/\/$/, '')}/${id}.jsonl`, {
          next: { revalidate: REVALIDATE_S },
        });
        if (!res.ok) throw new Error(`${id}: ${res.status}`);
        return [id, parseJsonl(await res.text())];
      }),
    );
    return buildProfiles(m, Object.fromEntries(entries));
  } catch (err) {
    // Loud, not silent — a stale page that looks live is worse than a warning.
    console.warn(
      `[agents] live snapshot unavailable (${(err as Error).message}); ` +
        'falling back to the committed file.',
    );
    return null;
  }
}

function fromCommitted(): AgentProfile[] | null {
  const p = join(process.cwd(), 'data', 'agents.json');
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, 'utf8')) as AgentProfile[];
}

export async function getSnapshot(): Promise<Snapshot> {
  const base = process.env.SNAPSHOT_URL;

  if (base) {
    const live = await fromLive(base);
    if (live) return { agents: live, source: 'live', asOf: freshest(live) };
  }

  const committed = fromCommitted();
  if (committed) {
    return { agents: committed, source: 'committed', asOf: freshest(committed) };
  }

  console.warn('[agents] no snapshot at all — serving MOCKS. Run: pnpm indexer');
  return { agents: MOCK_AGENTS, source: 'mock', asOf: null };
}

/** Convenience for surfaces that only need the list. */
export async function getAgents(): Promise<AgentProfile[]> {
  return (await getSnapshot()).agents;
}
