/**
 * Featured strip selection.
 *
 * The strip is the component that renders "all four categories surfaced with
 * equal depth". So the guarantee has to live in code, not in discipline: this
 * function ALWAYS returns exactly one slot per outcome, in fixed order.
 *
 * A category with nothing to show would break that guarantee on exactly the day
 * it matters, so slots degrade through a ladder instead of emptying.
 */

import { OUTCOMES, type Outcome, type AgentProfile, type Fact } from '@bam/core';

export type EvidenceTier =
  | 'recent'  // acted within 24h
  | 'aged'    // acted, but longer ago
  | 'ready'   // live, nothing needed right now
  | 'none';   // listed, no evidence at all

export interface FeaturedSlot {
  outcome: Outcome;
  agent: AgentProfile | null;
  tier: EvidenceTier;
  /** The live evidence line. Null at tier 'none'. */
  evidence: Fact | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Ranked on recency of work, reliability, then cost — cheapest last tiebreak. */
function rank(agents: AgentProfile[], now: number): AgentProfile[] {
  return [...agents].sort((a, b) => {
    const at = a.observed.lastActionAt ? Date.parse(a.observed.lastActionAt) : 0;
    const bt = b.observed.lastActionAt ? Date.parse(b.observed.lastActionAt) : 0;
    if (at !== bt) return bt - at;
    const ar = a.readiness.reliabilityScore ?? 0;
    const br = b.readiness.reliabilityScore ?? 0;
    if (ar !== br) return br - ar;
    return a.pricing.unitPriceUsd - b.pricing.unitPriceUsd;
  });
}

function tierFor(agent: AgentProfile, now: number): EvidenceTier {
  const last = agent.observed.lastActionAt
    ? Date.parse(agent.observed.lastActionAt)
    : null;
  if (last && now - last < DAY_MS) return 'recent';
  if (last) return 'aged';
  if (agent.readiness.live) return 'ready';
  return 'none';
}

/**
 * Newest fact worth showing. On-chain work wins; otherwise the latest probe,
 * which the card labels as "Watching" so it can never read as track record.
 * Simulated facts never appear on this surface at all.
 */
function evidenceFor(agent: AgentProfile): Fact | null {
  const usable = agent.evidence.filter((f) => f.source !== 'simulated');
  const onchain = usable.filter((f) => f.source === 'onchain');
  const pool = onchain.length ? onchain : usable;
  if (pool.length === 0) return null;
  return pool.reduce((newest, f) =>
    Date.parse(f.asOf) > Date.parse(newest.asOf) ? f : newest,
  );
}

const TIER_ORDER: EvidenceTier[] = ['recent', 'aged', 'ready', 'none'];

/**
 * Deterministic rotation among agents of equal standing, bucketed by hour, so
 * the strip visibly changes across a judging session rather than pinning the
 * single top scorer forever.
 */
function rotate<T>(items: T[], now: number): T[] {
  if (items.length < 2) return items;
  const bucket = Math.floor(now / (60 * 60 * 1000)) % items.length;
  return [...items.slice(bucket), ...items.slice(0, bucket)];
}

export function buildStrip(
  agents: AgentProfile[],
  now: number = Date.now(),
): FeaturedSlot[] {
  return OUTCOMES.map((outcome) => {
    const pool = agents.filter(
      (a) => a.classification.outcome === outcome && !a.provenance.selfListed,
    );

    // Walk the ladder: take the best tier any candidate can offer.
    for (const target of TIER_ORDER) {
      const qualifying = rank(pool, now).filter((a) => tierFor(a, now) === target);
      const [pick] = rotate(qualifying, now);
      if (pick) {
        return {
          outcome,
          agent: pick,
          tier: target,
          evidence: target === 'none' ? null : evidenceFor(pick),
        };
      }
    }

    // No agent at all for this outcome. The slot still renders — it becomes an
    // invitation to list one. It is never blank and the four-across structure
    // survives.
    return { outcome, agent: null, tier: 'none' as const, evidence: null };
  });
}

/**
 * The fifth slot. Reserved for agents that came in through /list.
 *
 * With supply this thin the objective ranking will keep selecting our own four
 * agents, and featured slots that permanently show the house's agents read
 * badly whatever the stated rule says. This is the mitigation: a guaranteed
 * door to visibility for third parties.
 */
export function newHere(agents: AgentProfile[]): AgentProfile | null {
  const listed = agents
    .filter((a) => a.provenance.selfListed)
    .sort(
      (a, b) =>
        Date.parse(b.observed.firstSeen ?? '0') -
        Date.parse(a.observed.firstSeen ?? '0'),
    );
  return listed[0] ?? null;
}
