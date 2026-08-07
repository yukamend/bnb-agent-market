/**
 * Primitives.
 *
 * Only what is actually rendered. `Status` and `FactLine` lived here unused —
 * dead code that "encodes a principle" is still dead code, and the principles
 * (dot AND word, simulated facts self-label) are recorded in docs. Write them
 * again when a surface needs them, informed by that surface.
 */

import type { Fact } from '@bam/core';

export function RelativeTime({ iso }: { iso: string }) {
  const ms = Date.now() - Date.parse(iso);
  const mins = Math.floor(ms / 60_000);
  const label =
    mins < 1 ? 'just now'
    : mins < 60 ? `${mins} min ago`
    : mins < 60 * 24 ? `${Math.floor(mins / 60)} hr ago`
    : `${Math.floor(mins / (60 * 24))} days ago`;
  return <time dateTime={iso}>{label}</time>;
}

export function Money({ usd }: { usd: number }) {
  // Dollars first, always. Token amounts are L2 at best.
  const s = usd < 1 ? `$${usd.toFixed(2)}` : `$${usd.toLocaleString('en-US')}`;
  return <span>{s}</span>;
}

/** Re-exported for the agent page, which lands next. */
export type { Fact };
