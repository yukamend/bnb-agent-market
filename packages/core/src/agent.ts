/**
 * AgentProfile — the canonical model. The strip, the rails, the category pages,
 * the scan matching and the dashboard all render from this.
 *
 * Built by the normalization pipeline:
 *   raw sources -> normalize -> classify -> explain -> AgentProfile
 *
 * Classification is behaviour-first and rule-based (a signature lookup table),
 * not an LLM over 245k registry rows. We invert the query: index the protocols,
 * intersect their sender set with registered agent operators.
 */

import type { Outcome } from './outcomes';
import type { Fact } from './fact';

export type Address = `0x${string}`;

export interface AgentIdentity {
  /** Stable internal id, also the URL slug. */
  id: string;
  chainId: number;
  /** ERC-8004 identity registry. */
  registry: Address;
  tokenId: string;
  owner: Address;
  /** Wallets the agent actually transacts from. Basis for behavioural evidence. */
  operators: Address[];
}

/** Self-declared, from the ERC-8004 registration file. Never trusted alone. */
export interface AgentDeclared {
  name: string;
  description: string;
  imageUrl?: string;
  skills: string[];
  protocols: string[];
  endpoint?: string;
  x402Supported: boolean;
}

/** Derived from indexed on-chain behaviour. */
export interface AgentObserved {
  contractsTouched: Address[];
  actionCounts: Record<string, number>;
  firstSeen?: string;
  lastActionAt?: string;
  /** Actions per day, oldest first, 7 entries. Drives the ledger sparkline. */
  activity7d?: number[];
  /** Median latency in ms, where the agent has recorded any. */
  p50LatencyMs?: number | null;
  /**
   * Metrics from the most recent observation. Carried so a test run can do
   * REAL arithmetic on REAL state — the execution is simulated, the numbers
   * should not also be invented.
   */
  latestMetrics?: Record<string, number | null>;
}

export type ClassificationBasis = 'behaviour' | 'declared' | 'manual';

export interface AgentClassification {
  outcome: Outcome | null;
  basis: ClassificationBasis;
  /** 0..1. Behaviour-based assignments outrank declared ones. */
  confidence: number;
}

/** Generated to a fixed template from indexed facts. LLM polish is optional. */
export interface AgentExplanation {
  /** L1 — <=12 words. */
  oneLiner: string;
  /** L1 — three bullets, plain. */
  whatItDoes: string[];
}

/** The leash, in the two representations that must never drift apart. */
export interface PermissionRequest {
  /** L1 — protocols by name and logo. Never an address. */
  protocols: string[];
  /** L1 — plain sentence shown at the hire step. */
  plain: string;
  /** L3 — what actually gets written into the session key. */
  allowlist: Address[];
  suggestedCapUsd: number;
  suggestedDurationDays: number;
}

export interface AgentPricing {
  model: 'per_action' | 'per_call' | 'subscription' | 'free';
  unitPriceUsd: number;
  currency: 'USDT' | 'USDC' | 'USD1' | 'U';
}

export interface AgentReadiness {
  /** Endpoint responded. Drives the "Active" dot + word. */
  live: boolean;
  lastProbeAt?: string;
  /** Whether the most recent test run completed without error. */
  lastTestRunOk?: boolean;
  /** Ranking input, alongside recency of work and cost. */
  reliabilityScore?: number;
}

export interface AgentProvenance {
  verified: boolean;
  staked?: boolean;
  escrowBacked?: boolean;
  attestations: string[];
  /** Came in through /list rather than being discovered on-chain. */
  selfListed: boolean;
}

export interface AgentProfile {
  identity: AgentIdentity;
  declared: AgentDeclared;
  observed: AgentObserved;
  classification: AgentClassification;
  explanation: AgentExplanation;
  permissions: PermissionRequest;
  pricing: AgentPricing;
  readiness: AgentReadiness;
  provenance: AgentProvenance;
  /** Realized evidence. Only source: 'onchain' may appear as track record. */
  evidence: Fact[];
}
