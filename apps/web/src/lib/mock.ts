/**
 * Mock agents — placeholder until the indexer lands.
 *
 * Deliberately uneven: one outcome has a fresh action, one is aged, one is live
 * but idle, one has no agent at all. That exercises every rung of the fallback
 * ladder so the strip's structural guarantee is visible in dev.
 */

import type { AgentProfile, Outcome } from '@bam/core';

const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const MIN = 60_000;
const DAY = 24 * 60 * MIN;

function agent(
  id: string,
  outcome: Outcome,
  over: Partial<AgentProfile> & {
    name: string;
    oneLiner: string;
    price: number;
    protocols: string[];
  },
): AgentProfile {
  return {
    identity: {
      id,
      chainId: 56,
      registry: '0x8004a169fb4a3325136eb29fa0ceb6d2e539a432',
      tokenId: '0',
      owner: '0x0000000000000000000000000000000000000000',
      operators: [],
    },
    declared: {
      name: over.name,
      description: over.oneLiner,
      skills: [],
      protocols: over.protocols,
      x402Supported: true,
    },
    observed: { contractsTouched: [], actionCounts: {} },
    classification: { outcome, basis: 'behaviour', confidence: 1 },
    explanation: { oneLiner: over.oneLiner, whatItDoes: [] },
    permissions: {
      protocols: over.protocols,
      plain: '',
      allowlist: [],
      suggestedCapUsd: 200,
      suggestedDurationDays: 30,
    },
    pricing: { model: 'per_action', unitPriceUsd: over.price, currency: 'USDT' },
    readiness: { live: true, reliabilityScore: 0.9 },
    provenance: {
      verified: true,
      attestations: [],
      selfListed: false,
    },
    evidence: [],
    ...over,
  } as AgentProfile;
}

export const MOCK_AGENTS: AgentProfile[] = [
  // tier: recent
  agent('healthguard', 'protect', {
    name: 'HealthGuard',
    oneLiner: 'Watches your loan and repays before it can be liquidated',
    price: 0.1,
    protocols: ['Venus'],
    observed: {
      contractsTouched: [],
      actionCounts: { repay: 14 },
      lastActionAt: ago(8 * MIN),
    },
    evidence: [
      {
        plain: 'Repaid a Venus loan before liquidation',
        detail: 'Repaid $840 USDT when the position reached its safety floor',
        proof: [{ kind: 'tx', value: '0xabc…', label: 'View transaction' }],
        asOf: ago(8 * MIN),
        source: 'onchain',
      },
    ],
  }),

  // tier: recent
  agent('rangekeeper', 'liquidity', {
    name: 'RangeKeeper',
    oneLiner: 'Moves your liquidity back into range so it keeps earning',
    price: 0.15,
    protocols: ['PancakeSwap'],
    observed: {
      contractsTouched: [],
      actionCounts: { rebalance: 31 },
      lastActionAt: ago(2 * MIN),
    },
    evidence: [
      {
        plain: 'Rebalanced a $12,000 position back into range',
        detail: 'Moved range to 2,240–2,380 after price left the band',
        proof: [{ kind: 'tx', value: '0xdef…', label: 'View transaction' }],
        asOf: ago(2 * MIN),
        source: 'onchain',
      },
    ],
  }),

  // tier: aged
  agent('gridrunner', 'swings', {
    name: 'GridRunner',
    oneLiner: 'Buys the dips and sells the rips while you sleep',
    price: 0.05,
    protocols: ['PancakeSwap'],
    observed: {
      contractsTouched: [],
      actionCounts: { fill: 142 },
      lastActionAt: ago(3 * DAY),
    },
    evidence: [
      {
        plain: 'Filled 6 orders as BNB swung',
        detail: 'Captured 0.31% average spread across 6 fills',
        proof: [{ kind: 'tx', value: '0x123…', label: 'View transactions' }],
        asOf: ago(3 * DAY),
        source: 'onchain',
      },
    ],
  }),

  // tier: ready — live, but has never acted
  agent('yieldrouter', 'idle', {
    name: 'YieldRouter',
    oneLiner: 'Finds the best rate for idle assets and moves them there',
    price: 0.1,
    protocols: ['Venus', 'Lista'],
  }),

  // the fifth slot
  agent('someone-elses-agent', 'protect', {
    name: 'SentryBot',
    oneLiner: 'Alerts and auto-repays across Venus and Aave',
    price: 0.08,
    protocols: ['Venus', 'Aave'],
    observed: { contractsTouched: [], actionCounts: {}, firstSeen: ago(2 * DAY) },
    provenance: { verified: false, attestations: [], selfListed: true },
  }),
];
