/**
 * Fleet actions -> AgentProfiles.
 *
 * Pure: takes data, returns profiles, touches no filesystem and no network.
 * That is what lets the same logic run in the indexer CLI (reading local
 * JSONL) and inside the web app (fetching the fleet's uploaded tail), so the
 * deployed site and a local run cannot disagree about what the data means.
 *
 * THE HONESTY RULE, enforced here rather than in the UI:
 *
 *   A heartbeat is NOT track record.
 *
 * Our agents watch public mainnet addresses. That proves they are awake and
 * nothing more — the position described belongs to a stranger. Heartbeats
 * become Facts with source 'probe'; only actions carrying a real tx hash
 * become 'onchain'. `realized()` filters to 'onchain', so a watching sentence
 * can never render as work the agent did.
 */

import type { AgentProfile } from './agent';
import type { Fact } from './fact';
import type { Outcome } from './outcomes';

export interface LoggedAction {
  agent: string;
  outcome: string;
  subject: string;
  kind: 'heartbeat' | 'trigger' | 'act' | 'skip' | 'error';
  plain?: string;
  metrics?: Record<string, unknown>;
  tx_hash?: string | null;
  gas_used?: number | null;
  latency_ms?: number | null;
  cadence_s?: number | null;
  note?: string | null;
  ts: number;
}

export interface ManifestEntry {
  name: string;
  oneLiner: string;
  outcome: Outcome;
  pricePerActionUsd: number;
  protocols: string[];
  tokenId: string | null;
}

export const ERC8004_REGISTRY = '0x8004a169fb4a3325136eb29fa0ceb6d2e539a432';

/**
 * Liveness is judged against the agent's OWN cadence, not a global constant.
 *
 * A fixed window marks a correctly-behaving agent as dead: YieldRouter polls
 * hourly on purpose, so a 45-minute window flagged it stale every time.
 */
const MIN_LIVENESS_WINDOW_MS = 45 * 60 * 1000;
const MISSED_CHECKINS_ALLOWED = 2;
const RECENT_GAPS = 3;
const DAY_MS = 86_400_000;

function expectedGapMs(actions: LoggedAction[]): number {
  // Prefer what the agent recorded about its own schedule, scanning backwards:
  // older lines predate cadence recording, and one unattributed entry should
  // not silently drop us back to guessing.
  const declared = [...actions].reverse().find((a) => a.cadence_s)?.cadence_s;
  if (declared) return declared * 1000;

  const ts = actions.map((a) => a.ts);
  if (ts.length < 2) return MIN_LIVENESS_WINDOW_MS;
  const gaps = ts.slice(1).map((t, i) => (t - ts[i]!) * 1000);
  return Math.max(...gaps.slice(-RECENT_GAPS));
}

function toFact(a: LoggedAction): Fact {
  return {
    plain: a.plain ?? a.note ?? '',
    detail: a.note ?? undefined,
    proof: a.tx_hash
      ? [{ kind: 'tx', value: a.tx_hash, label: 'View transaction' }]
      : undefined,
    asOf: new Date(a.ts * 1000).toISOString(),
    // The load-bearing line. No tx, no track record.
    source: a.tx_hash ? 'onchain' : 'probe',
  };
}

export function buildProfile(
  key: string,
  manifest: ManifestEntry,
  actions: LoggedAction[],
  now: number,
): AgentProfile {
  const sorted = [...actions].sort((x, y) => x.ts - y.ts);
  const latest = sorted.at(-1);
  const acts = sorted.filter((a) => a.kind === 'act' && a.tx_hash);

  const counts: Record<string, number> = {};
  for (const a of sorted) counts[a.kind] = (counts[a.kind] ?? 0) + 1;

  const lastSeen = latest ? latest.ts * 1000 : 0;

  // Daily buckets, oldest first. Real counts — a flat line means a quiet week,
  // which is information, not a gap to be filled.
  const today = Math.floor(now / DAY_MS);
  const activity7d = Array.from({ length: 7 }, (_, i) => {
    const day = today - (6 - i);
    return sorted.filter((a) => Math.floor((a.ts * 1000) / DAY_MS) === day).length;
  });

  const latencies = sorted
    .map((a) => a.latency_ms)
    .filter((n): n is number => typeof n === 'number' && n > 0)
    .sort((x, y) => x - y);

  // At most one probe sentence — the newest — so a watching agent has
  // something honest to show without a wall of heartbeats.
  const evidence: Fact[] = [
    ...acts.map(toFact),
    ...(latest && !latest.tx_hash ? [toFact(latest)] : []),
  ];

  return {
    identity: {
      id: key,
      chainId: 56,
      registry: ERC8004_REGISTRY as `0x${string}`,
      tokenId: manifest.tokenId ?? '',
      owner: '0x0000000000000000000000000000000000000000',
      operators: [],
    },
    declared: {
      name: manifest.name,
      description: manifest.oneLiner,
      skills: [],
      protocols: manifest.protocols,
      x402Supported: true,
    },
    observed: {
      contractsTouched: [],
      actionCounts: counts,
      firstSeen: sorted[0] ? new Date(sorted[0].ts * 1000).toISOString() : undefined,
      // Only real actions count as "last action". A heartbeat is not an action.
      lastActionAt: acts.at(-1)
        ? new Date(acts.at(-1)!.ts * 1000).toISOString()
        : undefined,
      activity7d,
      p50LatencyMs: latencies.length
        ? latencies[Math.floor(latencies.length / 2)]!
        : null,
      latestMetrics: (latest?.metrics ?? {}) as Record<string, number | null>,
    },
    classification: { outcome: manifest.outcome, basis: 'manual', confidence: 1 },
    explanation: { oneLiner: manifest.oneLiner, whatItDoes: [] },
    permissions: {
      protocols: manifest.protocols,
      plain: '',
      allowlist: [],
      suggestedCapUsd: 200,
      suggestedDurationDays: 30,
    },
    pricing: {
      model: 'per_action',
      unitPriceUsd: manifest.pricePerActionUsd,
      currency: 'USDT',
    },
    readiness: {
      live:
        lastSeen > 0 &&
        now - lastSeen <
          Math.max(
            MIN_LIVENESS_WINDOW_MS,
            expectedGapMs(sorted) * MISSED_CHECKINS_ALLOWED,
          ),
      lastProbeAt: lastSeen ? new Date(lastSeen).toISOString() : undefined,
      reliabilityScore:
        sorted.length === 0 ? 0 : 1 - (counts.error ?? 0) / sorted.length,
    },
    provenance: { verified: false, attestations: [], selfListed: false },
    evidence,
  };
}

export function buildProfiles(
  manifest: Record<string, ManifestEntry>,
  logs: Record<string, LoggedAction[]>,
  now = Date.now(),
): AgentProfile[] {
  return Object.entries(manifest).map(([key, entry]) =>
    buildProfile(key, entry, logs[key] ?? [], now),
  );
}

/** Tolerant JSONL parse — a torn final line is normal while the fleet writes. */
export function parseJsonl(text: string): LoggedAction[] {
  return text
    .split('\n')
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as LoggedAction];
      } catch {
        return [];
      }
    });
}
