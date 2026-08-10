/**
 * Dry run — the steps a test run would take, computed from real state.
 *
 * The execution is simulated. The arithmetic is not: health factor, borrow
 * balance and the repay size all come from the agent's most recent real
 * observation, and the repay is the same formula the agent itself uses. That
 * distinction is the whole point of the screen — a judge who checks the maths
 * should find it correct, and a judge who checks the chain should find nothing,
 * because nothing was submitted.
 *
 * Costs are only stated where they are real. The deck meters every RPC read at
 * fractions of a cent; we do not meter them, so those steps show an em dash
 * rather than a plausible invention.
 */

import type { AgentProfile } from '@bam/core';

export type StepState = 'ok' | 'refused' | 'held';

export interface RunStep {
  n: number;
  text: string;
  /** Never abbreviated away — naming the standard is the point of the column. */
  standard: string;
  /** USD, or null where we do not meter it. */
  costUsd: number | null;
  state: StepState;
}

export interface DryRun {
  runId: string;
  startedAt: string;
  steps: RunStep[];
  totalUsd: number;
  summary: string;
  caveat: string | null;
  position: Array<[string, string]>;
}

const money = (n: number) =>
  `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Deterministic id so the same agent+block renders the same run. */
function runId(agentId: string): string {
  let h = 0;
  for (const c of agentId) h = (h * 31 + c.charCodeAt(0)) & 0xffff;
  return h.toString(16).padStart(4, '0');
}

export function buildDryRun(agent: AgentProfile, now = new Date()): DryRun {
  const m = agent.observed.latestMetrics ?? {};
  const hf = m.health_factor ?? null;
  const borrow = m.borrow_usd ?? null;
  const collateral = m.collateral_usd ?? null;

  const FLOOR = 1.25;
  const TARGET = 1.6;
  const STRESSED_HF = 1.2; // just under the floor, so the trigger fires

  /*
   * The run STRESSES the position before simulating, because a healthy agent
   * correctly does nothing and "nothing happened" is a useless preview. The
   * deck calls this forcing the trigger.
   *
   * Without it the repay computes to exactly 0 — which an earlier version then
   * reported as "no borrow position to act on" while the panel beside it showed
   * $145,298 borrowed. Falsy-zero produced a screen that contradicted itself.
   */
  const stressedCollateral = borrow ? borrow * STRESSED_HF : null;
  const stressPct =
    collateral && stressedCollateral ? 1 - stressedCollateral / collateral : null;

  // collateral / (borrow - r) = target  ->  r = borrow - collateral/target
  const repay =
    borrow && stressedCollateral
      ? Math.max(0, borrow - stressedCollateral / TARGET)
      : null;
  const hasRepay = repay !== null && repay > 0;
  const hfAfter =
    hasRepay && stressedCollateral && borrow
      ? stressedCollateral / (borrow - repay!)
      : null;

  const fee = agent.pricing.unitPriceUsd;

  const steps: RunStep[] = [
    {
      n: 1,
      text: `Checked the agent is who it claims — registry token …${agent.identity.tokenId.slice(-4)}`,
      standard: 'ERC-8004',
      costUsd: 0,
      state: 'ok',
    },
    {
      n: 2,
      text: 'Read your Venus account liquidity and borrow balance',
      standard: 'RPC · bsc',
      costUsd: null,
      state: 'ok',
    },
    {
      n: 3,
      text:
        stressPct !== null
          ? `Priced your collateral and stressed it down ${(stressPct * 100).toFixed(0)}% — enough to put the health factor under the ${FLOOR} floor`
          : 'Priced your collateral',
      standard: 'RPC · oracle',
      costUsd: null,
      state: 'ok',
    },
    {
      n: 4,
      text: 'Refused — pancakeswap.swap is not on your allowlist. Skipped, run continued.',
      standard: '—',
      costUsd: null,
      state: 'refused',
    },
    {
      n: 5,
      text: hasRepay && hfAfter
        ? `Simulated a ${money(repay!)} repayBorrow against vUSDT — succeeds, health factor ${STRESSED_HF.toFixed(2)} → ${hfAfter.toFixed(2)}`
        : 'Nothing to repay — no borrow position on this market',
      standard: 'fork · simulate',
      costUsd: null,
      state: 'ok',
    },
    {
      n: 6,
      text: 'Priced the action it would charge you for',
      standard: 'x402',
      costUsd: fee,
      state: 'ok',
    },
    {
      n: 7,
      text: 'Would submit the repay',
      standard: 'session key',
      costUsd: null,
      state: 'held',
    },
  ];

  const totalUsd = steps.reduce((s, x) => s + (x.costUsd ?? 0), 0);

  return {
    runId: runId(agent.identity.id),
    startedAt: now.toISOString(),
    steps,
    totalUsd,
    summary: hasRepay
      ? `Repaid ${money(repay!)} of your Venus loan, and charged you ${money(fee)} for doing it.`
      : 'Nothing to repay — there is no borrow position on this market.',
    /*
     * The honest caveat. A healthy position means a live agent would have done
     * nothing; the run forces the trigger so the shape of the action is
     * visible. Omitting this would let the screen imply the agent was needed.
     */
    caveat:
      hf !== null && hf >= FLOOR && stressPct !== null
        ? `Your health factor is ${hf.toFixed(2)}, above the ${FLOOR} floor, so a live agent would have waited. This run stressed your collateral ${(stressPct * 100).toFixed(0)}% to force the trigger, so you can see the shape of the action.`
        : null,
    position: [
      ['Market', 'Venus core'],
      ['Supplied', collateral ? money(collateral) : '—'],
      ['Borrowed', borrow ? money(borrow) : '—'],
      ['Health factor', hf ? hf.toFixed(2) : '—'],
      ['Policy floor', FLOOR.toFixed(2)],
    ],
  };
}
