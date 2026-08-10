/**
 * Indexer — job 1 of several: turn the fleet's JSONL into AgentProfiles.
 *
 * This job needs no RPC at all, and it is what replaces MOCK_AGENTS on the
 * home page. Chain-event indexing (protocol logs -> agent discovery -> metrics)
 * lands next; the output shape is the same either way.
 *
 * THE HONESTY RULE, enforced here rather than in the UI:
 *
 *   A heartbeat is NOT track record.
 *
 * Our agents currently watch public mainnet addresses. That proves they are
 * awake, and nothing more — the position they describe belongs to a stranger.
 * So heartbeats become Facts with source 'probe', and only actions carrying a
 * real tx hash become source 'onchain'. `realized()` in @bam/core filters to
 * 'onchain', so a watching sentence can never be rendered as work the agent
 * did. Getting this wrong would be the exact dishonesty the whole "every
 * number links to a transaction" claim exists to prevent.
 */

import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import type { AgentProfile, Fact, Outcome } from '@bam/core';

interface LoggedAction {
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

interface ManifestEntry {
  name: string;
  oneLiner: string;
  outcome: Outcome;
  pricePerActionUsd: number;
  protocols: string[];
  permissionPlain: string;
  tokenId: string | null;
}

const ERC8004_REGISTRY = '0x8004a169fb4a3325136eb29fa0ceb6d2e539a432';

/**
 * Liveness is judged against the agent's OWN cadence, not a global constant.
 *
 * A fixed window marks a correctly-behaving agent as dead: YieldRouter polls
 * hourly on purpose (30 Venus markets is most of our RPC budget), so a 45-min
 * window flagged it stale every single time. Deriving the expected gap from its
 * own history is self-tuning and survives us re-tuning the fleet schedule.
 */
const MIN_LIVENESS_WINDOW_MS = 45 * 60 * 1000;
const MISSED_CHECKINS_ALLOWED = 2;
const RECENT_GAPS = 3;

/**
 * Expected gap from RECENT history only, taking the largest.
 *
 * A median over full history is wrong the moment the schedule changes: after we
 * moved the fleet from 3-minute to 15-minute sweeps, YieldRouter's log held a
 * mix of 3-minute and 60-minute gaps, the median landed near the old cadence,
 * and a perfectly healthy hourly agent was reported dead 48 minutes in.
 *
 * Recent-and-largest adapts within a few check-ins of any schedule change, and
 * errs toward calling a slow agent alive rather than a live agent dead — the
 * cheaper mistake, since "not responding" is the loudest thing we can say about
 * an agent.
 */
function expectedGapMs(actions: LoggedAction[]): number {
  // Prefer what the agent recorded about its own schedule. Scan backwards
  // rather than reading only the last entry: older log lines predate cadence
  // recording, and a single unattributed entry should not silently drop us
  // back to guessing.
  const declared = [...actions].reverse().find((a) => a.cadence_s)?.cadence_s;
  if (declared) return declared * 1000;

  // Fall back to observation for logs written before cadence was recorded.
  const ts = actions.map((a) => a.ts);
  if (ts.length < 2) return MIN_LIVENESS_WINDOW_MS;
  const gaps = ts.slice(1).map((t, i) => (t - ts[i]!) * 1000);
  return Math.max(...gaps.slice(-RECENT_GAPS));
}

function readJsonl(path: string): LoggedAction[] {
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as LoggedAction];
      } catch {
        return []; // a torn final line is normal while the fleet is writing
      }
    });
}

function toFact(a: LoggedAction): Fact {
  const onchain = Boolean(a.tx_hash);
  return {
    plain: a.plain ?? a.note ?? '',
    detail: a.note ?? undefined,
    proof: a.tx_hash
      ? [{ kind: 'tx', value: a.tx_hash, label: 'View transaction' }]
      : undefined,
    asOf: new Date(a.ts * 1000).toISOString(),
    // The load-bearing line. No tx, no track record.
    source: onchain ? 'onchain' : 'probe',
  };
}

function buildProfile(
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
  const DAY = 86_400_000;
  const today = Math.floor(now / DAY);
  const activity7d = Array.from({ length: 7 }, (_, i) => {
    const day = today - (6 - i);
    return sorted.filter((a) => Math.floor((a.ts * 1000) / DAY) === day).length;
  });

  const latencies = sorted
    .map((a) => a.latency_ms)
    .filter((n): n is number => typeof n === 'number' && n > 0)
    .sort((x, y) => x - y);
  const p50LatencyMs = latencies.length
    ? latencies[Math.floor(latencies.length / 2)]!
    : null;

  // Evidence keeps at most one probe sentence — the newest — so a watching
  // agent still has something honest to show, without a wall of heartbeats.
  const evidence: Fact[] = [
    ...acts.map(toFact),
    ...(latest && !latest.tx_hash ? [toFact(latest)] : []),
  ];

  return {
    identity: {
      id: key,
      chainId: 56,
      registry: ERC8004_REGISTRY as `0x${string}`,
      // Null until registration lands. Do not invent an on-chain identity.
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
      p50LatencyMs,
      latestMetrics: (latest?.metrics ?? {}) as Record<string, number | null>,
    },
    classification: { outcome: manifest.outcome, basis: 'manual', confidence: 1 },
    explanation: { oneLiner: manifest.oneLiner, whatItDoes: [] },
    permissions: {
      protocols: manifest.protocols,
      plain: manifest.permissionPlain,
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
        sorted.length === 0
          ? 0
          : 1 - (counts.error ?? 0) / sorted.length,
    },
    provenance: {
      // Not verified until ERC-8004 registration exists on BSC.
      verified: false,
      attestations: [],
      selfListed: false,
    },
    evidence,
  };
}

export function buildSnapshot(agentsDir: string, now = Date.now()): AgentProfile[] {
  const manifest = JSON.parse(
    readFileSync(join(agentsDir, 'manifest.json'), 'utf8'),
  ).agents as Record<string, ManifestEntry>;

  const dataDir = join(agentsDir, 'data');
  const logs = existsSync(dataDir)
    ? readdirSync(dataDir).filter((f) => f.endsWith('.jsonl'))
    : [];

  return Object.entries(manifest).map(([key, entry]) => {
    const file = logs.find((f) => f === `${key}.jsonl`);
    const actions = file ? readJsonl(join(dataDir, file)) : [];
    return buildProfile(key, entry, actions, now);
  });
}

function main() {
  const root = join(import.meta.dirname, '../../..');
  const out = join(root, 'apps/web/data/agents.json');
  const profiles = buildSnapshot(join(root, 'agents'));

  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(profiles, null, 2));

  // The agent-card route reads the manifest at request time, so it has to ship
  // with the web app rather than live only beside the agents.
  copyFileSync(
    join(root, 'agents/manifest.json'),
    join(root, 'apps/web/data/manifest.json'),
  );

  for (const p of profiles) {
    const acts = p.evidence.filter((f) => f.source === 'onchain').length;
    console.log(
      `${p.identity.id.padEnd(12)} ${p.readiness.live ? 'live' : 'stale'}  ` +
        `${acts} onchain action(s)  ${p.evidence.length} fact(s)`,
    );
  }
  console.log(`\nwrote ${profiles.length} profiles -> ${out}`);
}

if (process.argv[1]?.includes('indexer')) main();
