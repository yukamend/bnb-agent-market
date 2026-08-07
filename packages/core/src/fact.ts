/**
 * Fact — the unit of everything displayed.
 *
 * Hard rule: nothing renders on screen that is not a Fact.
 *
 * This is what makes retail legibility an architectural property rather than a
 * view-layer habit. Because every fact carries its own plain rendering, its own
 * provenance and its own freshness stamp, we get consistent L1 copy, honest
 * simulated-vs-real labelling, and "show proof" everywhere, for free.
 */

export type FactSource =
  /** Observed on-chain. The only source that may be presented as track record. */
  | 'onchain'
  /** Self-declared by the agent in its ERC-8004 registration file. Untrusted. */
  | 'declared'
  /** Produced by a test run against a fork. MUST be visibly labelled at L1. */
  | 'simulated'
  /** Live probe of an agent endpoint. */
  | 'probe';

export interface Proof {
  kind: 'tx' | 'address' | 'position' | 'token' | 'endpoint';
  /** BscScan-resolvable value, or an opaque id for positions. */
  value: string;
  label?: string;
}

export interface Fact {
  /** L1 — plain sentence. No jargon, no addresses, no gas, no block numbers. */
  plain: string;
  /** L2 — specifics: real numbers, protocols by name, step detail. */
  detail?: string;
  /** L3 — resolvable evidence. */
  proof?: Proof[];
  /** When this was true. Drives the "as of HH:MM" stamps. */
  asOf: string;
  source: FactSource;
  /** Optional machine-readable value behind the sentence, for sorting/compare. */
  value?: number;
  unit?: 'usd' | 'pct' | 'bps' | 'count' | 'seconds';
}

export const isSimulated = (f: Fact): boolean => f.source === 'simulated';

/** Facts that may be presented as an agent's realized track record. */
export const realized = (facts: Fact[]): Fact[] =>
  facts.filter((f) => f.source === 'onchain');
