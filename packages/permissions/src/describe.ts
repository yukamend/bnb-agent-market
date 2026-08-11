/**
 * PermissionRequest -> copy, at all three layers.
 *
 * The only place a permission becomes words. Both the hire screen and the
 * dashboard render this same shape, so what someone agreed to and what they
 * are living with are visibly the same object.
 */

import { protocolNames, resolveCalls, resolveCannot, resolveReads } from './capabilities';
import type { PermissionCopy, PermissionRequest } from './types';

const DAY_S = 24 * 60 * 60;

export interface DescribeContext {
  /** USD value of the position the cap will be measured against. */
  positionUsd?: number;
  /** Agent's per-action price, for the cost line. */
  pricePerActionUsd?: number;
  /** Overrides "now" in tests. */
  now?: number;
}

function money(usd: number): string {
  return usd < 1 ? `$${usd.toFixed(2)}` : `$${Math.round(usd).toLocaleString('en-US')}`;
}

function duration(days: number): string {
  if (days === 1) return 'the next day';
  if (days === 7) return 'the next week';
  if (days === 30) return 'the next 30 days';
  return `the next ${days} days`;
}

/**
 * "up to $200" is only true if the spend period covers the whole session —
 * a weekly cap over 30 days is really ~4x that. session.ts sets the period to
 * match the duration so this sentence stays honest; if that ever changes, this
 * copy has to change with it.
 */
export function describe(
  request: PermissionRequest,
  ctx: DescribeContext = {},
): PermissionCopy {
  const calls = resolveCalls(request.capabilities);
  const cannot = resolveCannot(request.capabilities);
  const names = protocolNames(request.capabilities);
  const now = ctx.now ?? Date.now();

  // Lead with the verbs, not the protocol — the user cares what happens to
  // their money, not which contract it happens on.
  // Lowercase only the leading character — labels are sentence-cased and
  // contain ticker symbols. Lowercasing the whole string gave "repay your usdt
  // loan", which reads as careless on the screen that most needs to look
  // deliberate.
  const verbs = [...new Set(calls
    .filter((c) => !c.signature.startsWith('approve('))
    .map((c) => c.label.charAt(0).toLowerCase() + c.label.slice(1)))];

  const plain =
    `${request.agentName} can ${joinList(verbs)}, ` +
    `up to ${money(request.capUsd)}, for ${duration(request.durationDays)}.`;

  const anchor =
    ctx.positionUsd && ctx.positionUsd > 0
      ? `${money(request.capUsd)} is ` +
        `${pct(request.capUsd / ctx.positionUsd)} of your ` +
        `${money(ctx.positionUsd)} position.`
      : null;

  const cost = ctx.pricePerActionUsd
    ? `${money(ctx.pricePerActionUsd)} per action, plus the network fee (usually under $0.05).`
    : 'Network fee only.';

  return {
    plain,
    anchor,
    reads: resolveReads(request.capabilities),
    can: calls
      .filter((c) => !c.signature.startsWith('approve('))
      .map((c) => `${c.label} on ${c.protocolName}`),
    cannot: cannot.map((c) => `It cannot ${c}`),
    cost,
    detail: {
      calls,
      capRaw: `${request.capUsd} ${request.capTokenSymbol}`,
      expiryIso: new Date(now + request.durationDays * DAY_S * 1000).toISOString(),
    },
  };
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? 'do nothing';
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/**
 * Returns the whole phrase, not just a number. An earlier version prefixed
 * "about" in the template, which produced "is about less than 1% of" — the
 * hedge and the bound fighting each other.
 */
function pct(fraction: number): string {
  const p = fraction * 100;
  if (p < 0.5) return 'less than 1%';
  if (p > 100) return 'larger than';
  return `about ${Math.round(p)}%`;
}

/**
 * Bounds for the adjustable cap and duration on the hire screen.
 *
 * Defaults are suggestions, not rails — being able to change them is a trust
 * signal even when nobody does. But an unbounded field invites a typo that
 * grants far more than intended, so both ends are clamped.
 */
export const LIMITS = {
  capUsd: { min: 10, max: 100_000, default: 200 },
  durationDays: { min: 1, max: 90, default: 30 },
} as const;

export function clampRequest(r: PermissionRequest): PermissionRequest {
  return {
    ...r,
    capUsd: clamp(r.capUsd, LIMITS.capUsd.min, LIMITS.capUsd.max),
    durationDays: Math.round(
      clamp(r.durationDays, LIMITS.durationDays.min, LIMITS.durationDays.max),
    ),
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
