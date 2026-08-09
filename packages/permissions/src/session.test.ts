/**
 * These guard the three things the Altana docs say will bite: signature form,
 * missing `to`, and decimals. Each has a failure mode that is silent and
 * expensive rather than loud.
 */

import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import {
  expiryFor,
  spendPeriodFor,
  toCallPermissions,
  toSessionPermissions,
  toSpendPermissions,
} from './session.ts';
import type { AllowedCall, PermissionRequest } from './types.ts';

const req: PermissionRequest = {
  agentId: 'healthguard',
  agentName: 'HealthGuard',
  capabilities: [{ protocol: 'venus', action: 'repay' }],
  capUsd: 200,
  durationDays: 30,
  capToken: '0x55d398326f99059fF775485246999027B3197955',
  capTokenSymbol: 'USDT',
};

test('sends the human-readable signature, never the selector', () => {
  const perms = toSessionPermissions(req, 18);
  const repay = perms.calls.find((c) => c.signature.startsWith('repayBorrow'));
  assert.equal(repay?.signature, 'repayBorrow(uint256)');
  // A selector here would be silently wrong — it is a valid string.
  assert.ok(!perms.calls.some((c) => c.signature.startsWith('0x')));
});

test('refuses a call permission with no target address', () => {
  // Altana treats {signature} without {to} as permitting that function on
  // EVERY contract. This is the difference between "repay your Venus loan"
  // and "call repayBorrow anywhere on BNB Chain".
  const bad = [{ signature: 'transfer(address,uint256)', to: undefined }] as unknown as AllowedCall[];
  assert.throws(() => toCallPermissions(bad), /every contract/i);
});

test('spend limit uses the token decimals it is given', () => {
  const [spend] = toSpendPermissions(req, 18);
  assert.equal(spend!.limit, 200n * 10n ** 18n);
});

test('wrong decimals would be catastrophic, so they are never assumed', () => {
  // USDT is 18 decimals on BSC and 6 on Ethereum. Same symbol, same request.
  const bsc = toSpendPermissions(req, 18)[0]!.limit;
  const eth = toSpendPermissions(req, 6)[0]!.limit;
  assert.equal(bsc / eth, 10n ** 12n);
});

test('fractional caps survive as integers', () => {
  const [spend] = toSpendPermissions({ ...req, capUsd: 12.34 }, 18);
  assert.equal(spend!.limit, 12_340_000_000_000_000_000n);
});

test('rejects nonsense decimals rather than granting something', () => {
  assert.throws(() => toSpendPermissions(req, -1), /refusing/);
  assert.throws(() => toSpendPermissions(req, 1.5), /refusing/);
});

test('spend period always outlasts the session, so the cap is the total', () => {
  // A rolling cap shorter than the session would let it reset — "$200 for 30
  // days" would really mean ~$860.
  const cases: Array<[number, string]> = [
    [1, 'day'], [7, 'week'], [30, 'month'], [90, 'year'],
  ];
  for (const [days, period] of cases) {
    assert.equal(spendPeriodFor(days), period, `${days} days`);
  }
});

test('expiry is seconds, not milliseconds', () => {
  const now = 1_700_000_000_000;
  const e = expiryFor(30, now);
  assert.equal(e, 1_700_000_000 + 30 * 86_400);
  // A millisecond expiry would be ~54,000 years in the future and the session
  // would never lapse.
  assert.ok(e < 4_000_000_000);
});
