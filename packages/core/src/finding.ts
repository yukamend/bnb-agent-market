/**
 * Finding — the output of the position scan.
 *
 * Every finding must map to an Outcome. A finding with no agent behind it is
 * noise, so the scanner's scope is defined backwards from what we can sell.
 */

import type { Outcome } from './outcomes';
import type { Proof } from './fact';

export type Severity =
  /** Actively costing money, or could liquidate. Only diagnosable outcomes. */
  | 'at_risk'
  /** An opportunity. All four outcomes can produce these, including grid. */
  | 'opportunity';

export interface Finding {
  id: string;
  severity: Severity;
  outcome: Outcome;
  /** L1 sentence. e.g. "Your Venus loan gets liquidated if BNB drops 18%." */
  headline: string;
  detail?: string;
  /** USD at stake. Primary sort key within a severity band. */
  atStake: number;
  evidence: Proof[];
  /** Agent ids that handle this finding. */
  agents: string[];
}

/** at_risk before opportunity; within a band, most money first. */
export const rankFindings = (findings: Finding[]): Finding[] =>
  [...findings].sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'at_risk' ? -1 : 1;
    return b.atStake - a.atStake;
  });

/**
 * The scan never dead-ends. If nothing is at risk we still have the
 * opportunity tier, which is why "nothing urgent" is a pivot, not an
 * empty state.
 */
export const hasAnything = (findings: Finding[]): boolean => findings.length > 0;
