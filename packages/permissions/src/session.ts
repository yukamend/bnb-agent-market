/**
 * PermissionRequest -> Altana session parameters.
 *
 * Three constraints from the Altana session docs, each of which would have
 * been a real bug:
 *
 * 1. `signature` takes HUMAN-READABLE signatures, not 4-byte selectors. We
 *    keep the selector in AllowedCall for display and proof, but it must never
 *    be what we send.
 *
 * 2. A call permission with `signature` but no `to` permits that function on
 *    EVERY contract on the chain. Omitting `to` by accident turns "repay your
 *    Venus loan" into "call repayBorrow anywhere". toCallPermissions() refuses
 *    to emit one.
 *
 * 3. Spend limits are in the token's smallest unit, and decimals differ per
 *    chain — the docs call out that the same stablecoin is 6 decimals on
 *    Ethereum and 18 on BNB Chain. Assuming 6 where it is 18 grants
 *    a-millionth of the intent; assuming 18 where it is 6 grants a million
 *    times too much. So decimals are read, never assumed.
 */

import type {
  ActiveSession,
  Address,
  AllowedCall,
  PermissionRequest,
} from './types';
import { resolveCalls } from './capabilities';

export interface CallPermission {
  to: Address;
  signature: string;
}

export interface SpendPermission {
  limit: bigint;
  period: 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year';
  token?: Address;
}

export interface SessionPermissions {
  calls: CallPermission[];
  spend: SpendPermission[];
}

/**
 * Pick a spend period that OUTLASTS the session.
 *
 * Altana spend caps are rolling. A $200/week cap on a 30-day session is really
 * ~$860 of exposure, so "up to $200, for 30 days" would be a lie on the one
 * screen where that matters. Choosing a period longer than the session means
 * the cap can never reset inside it, and the number the user reads is the
 * total they can lose.
 */
export function spendPeriodFor(durationDays: number): SpendPermission['period'] {
  if (durationDays <= 1) return 'day';
  if (durationDays <= 7) return 'week';
  if (durationDays <= 30) return 'month';
  return 'year';
}

export function toCallPermissions(calls: AllowedCall[]): CallPermission[] {
  return calls.map((c) => {
    if (!c.to) {
      throw new Error(
        `call permission for ${c.signature} has no target address. Altana ` +
          `treats a signature without \`to\` as permitting that function on ` +
          `EVERY contract — refusing to grant it.`,
      );
    }
    // Human-readable signature, per the Altana session docs. NOT c.selector.
    return { to: c.to, signature: c.signature };
  });
}

export function toSpendPermissions(
  request: PermissionRequest,
  capTokenDecimals: number,
): SpendPermission[] {
  if (!Number.isInteger(capTokenDecimals) || capTokenDecimals < 0) {
    throw new Error(`refusing to build a spend cap with decimals=${capTokenDecimals}`);
  }
  // Integer maths only — floating point on a spend cap is how you grant 10x.
  const whole = BigInt(Math.round(request.capUsd * 100));
  const limit = (whole * 10n ** BigInt(capTokenDecimals)) / 100n;

  return [
    {
      limit,
      period: spendPeriodFor(request.durationDays),
      token: request.capToken,
    },
  ];
}

export function toSessionPermissions(
  request: PermissionRequest,
  capTokenDecimals: number,
): SessionPermissions {
  return {
    calls: toCallPermissions(resolveCalls(request.capabilities)),
    spend: toSpendPermissions(request, capTokenDecimals),
  };
}

export function expiryFor(durationDays: number, now = Date.now()): number {
  return Math.floor(now / 1000) + durationDays * 24 * 60 * 60;
}

/**
 * The permissions object as granted, stored verbatim.
 *
 * The docs are explicit that sessions must be byte-exact on execute — the
 * permissions passed then must match grant time precisely. So an active
 * session carries what was actually granted rather than rebuilding it from the
 * request; a reordered array or a re-derived limit would fail at execute for
 * reasons that look nothing like the cause.
 */
export interface GrantedSession extends ActiveSession {
  permissions: SessionPermissions;
}
