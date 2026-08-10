/**
 * The four outcomes.
 *
 * These map 1:1 onto the hackathon's four required agent categories. The
 * technical category name is never shown at L1 — the user sees the outcome.
 *
 * Because there are exactly four and every surface renders them symmetrically,
 * "all four categories surfaced with equal depth" is satisfied structurally
 * rather than by discipline.
 */

export const OUTCOMES = [
  'protect',   // health factor monitoring
  'liquidity', // rebalancing
  'idle',      // yield optimisation
  'swings',    // grid trading
] as const;

export type Outcome = (typeof OUTCOMES)[number];

export interface OutcomeDef {
  id: Outcome;
  /** Required hackathon category this satisfies. Internal / L3 only. */
  category: string;
  /** L1 headline, first person, outcome-shaped. */
  label: string;
  /** Short form for filters and chips, where the headline would wrap. */
  short: string;
  /** L1 symptom phrasing used on the home page rails. Complaint, not category. */
  symptom: string;
  /** One line on why this costs the user money. */
  why: string;
  /** Whether the position scan can diagnose this from wallet state alone. */
  diagnosable: boolean;
}

export const OUTCOME_DEFS: Record<Outcome, OutcomeDef> = {
  protect: {
    id: 'protect',
    category: 'health-factor-monitoring',
    short: 'Protect a loan',
    label: "Don't let me get liquidated",
    symptom: "I'm worried about getting liquidated",
    why: 'A sharp price drop can close your loan and take the collateral.',
    diagnosable: true,
  },
  liquidity: {
    id: 'liquidity',
    category: 'rebalancing',
    short: 'Keep liquidity earning',
    label: 'Keep my liquidity earning',
    symptom: 'My liquidity keeps going out of range',
    why: 'Out of range means your position earns nothing until someone moves it.',
    diagnosable: true,
  },
  idle: {
    id: 'idle',
    category: 'yield-optimisation',
    short: 'Put idle assets to work',
    label: 'Put my idle assets to work',
    symptom: 'My assets are sitting idle',
    why: 'Assets sitting in your wallet earn nothing while lending markets pay.',
    diagnosable: true,
  },
  swings: {
    id: 'swings',
    category: 'grid-trading',
    short: 'Trade the swings',
    label: 'Trade the swings while I sleep',
    symptom: "I want to trade the swings but can't watch charts",
    why: 'Price moves round the clock; most of it happens while you are away.',
    // Grid is discretionary, not diagnosable. Never fabricate an at-risk
    // finding for it — a bogus finding poisons trust in the three real ones.
    diagnosable: false,
  },
};

export const outcomeDef = (o: Outcome): OutcomeDef => OUTCOME_DEFS[o];
