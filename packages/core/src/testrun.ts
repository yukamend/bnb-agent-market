/**
 * Test run — a real hire, executed against a forked chain.
 *
 * Not a "preview" the agent has to implement. We mint a genuine session key
 * with genuine caps and point it at a forked BSC node carrying the user's
 * cloned state. Hire and test differ by one config value: the RPC URL.
 *
 * Consequences worth preserving:
 *  - any agent gets a test run, including third parties who never onboarded
 *  - the preview is predictive, because it is the same execution path
 *  - "your limit would have blocked that" is a true statement, not a second
 *    layer of simulation
 */

import type { Outcome } from './outcomes';
import type { Fact, Proof } from './fact';

/**
 * Most agents correctly do nothing most of the time. Scenarios are what make a
 * test run informative without waiting for a real crash — and they are why
 * hiring decisions here do not depend on track record at all.
 */
export type ScenarioId =
  | 'now'            // current state, no manipulation
  | 'price_drop_20'  // protect
  | 'range_exit'     // liquidity
  | 'swing_6'        // swings
  | 'deploy_idle';   // idle

export interface Scenario {
  id: ScenarioId;
  /** L1 — "See what it would do if BNB drops 20%" */
  label: string;
  /**
   * Oracle override is fine for lending. Move pool price with a whale swap
   * rather than writing slot0 — writing storage desyncs tick state and the
   * agent reads garbage.
   */
  method: 'none' | 'oracle_override' | 'whale_swap';
}

export const DEFAULT_SCENARIO: Record<Outcome, ScenarioId> = {
  protect: 'price_drop_20',
  liquidity: 'range_exit',
  swings: 'swing_6',
  idle: 'deploy_idle',
};

export type TestRunOutcome =
  | 'acted'
  /** Quiet state, nothing needed. Honest — offer a scenario. */
  | 'no_action'
  /** Did nothing under a scenario. A legitimate, valuable negative signal. */
  | 'no_reaction'
  /** Attempted to exceed the session key. The best trust demo we have. */
  | 'blocked'
  | 'timeout'
  | 'error';

export interface DecodedAction {
  /** L1 — "Repay $840 of your USDT loan" */
  plain: string;
  /** L2 — protocol by name, amounts, ordering. */
  detail: string;
  protocol: string;
  /** L3 */
  calldata: string;
  to: string;
}

/** The money shot. What changed about the user's risk, not what the gas cost. */
export interface StateDelta {
  label: string;
  before: string;
  after: string;
}

export interface TestRunResult {
  agentId: string;
  scenario: ScenarioId;
  outcome: TestRunOutcome;
  /** L1 one-liner with the before/after baked in. */
  summary: string;
  actions: DecodedAction[];
  deltas: StateDelta[];
  costUsd: number;
  durationMs: number;
  /** Fork block height. L3. */
  forkBlock: number;
  proof: Proof[];
  /** Always source: 'simulated'. Never mixed into realized evidence. */
  facts: Fact[];
}
