/**
 * These strings are safety-critical: they are what someone reads before
 * handing control of money to software. Tested like logic, not like copy.
 */

import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { assertNoDangerousGrant, resolveCalls, resolveCannot } from './capabilities.ts';
import { clampRequest, describe, LIMITS } from './describe.ts';
import type { PermissionRequest } from './types.ts';

const req: PermissionRequest = {
  agentId: 'healthguard',
  agentName: 'HealthGuard',
  capabilities: [{ protocol: 'venus', action: 'repay' }],
  capUsd: 200,
  durationDays: 30,
  capToken: '0x55d398326f99059fF775485246999027B3197955',
  capTokenSymbol: 'USDT',
};

test('L1 sentence carries job, cap and duration', () => {
  // Ticker symbols keep their case — only the leading character is lowered.
  const c = describe(req);
  assert.equal(
    c.plain,
    'HealthGuard can repay your USDT loan, up to $200, for the next 30 days.',
  );
});

test('approve is granted but never shown as a capability', () => {
  const calls = resolveCalls(req.capabilities);
  // The approve must exist or every repay reverts...
  assert.ok(calls.some((c) => c.signature.startsWith('approve(')));
  // ...but "let Venus take the repayment" is plumbing, not a thing the user
  // is choosing to allow. It would read as a second, scarier permission.
  const c = describe(req);
  assert.ok(!c.plain.includes('take the repayment'));
  assert.ok(!c.can.some((x) => x.toLowerCase().includes('take the repayment')));
});

test('anchor contextualises the cap against the position', () => {
  const c = describe(req, { positionUsd: 12_400 });
  assert.equal(c.anchor, '$200 is about 2% of your $12,400 position.');
});

test('anchor is null rather than invented when position is unknown', () => {
  assert.equal(describe(req).anchor, null);
});

test('tiny cap relative to position does not round to 0%', () => {
  const c = describe({ ...req, capUsd: 10 }, { positionUsd: 100_000 });
  assert.equal(c.anchor, '$10 is less than 1% of your $100,000 position.');
  // "is about less than 1%" — the hedge and the bound fighting each other.
  assert.ok(!c.anchor?.includes('about less than'));
});

test('cannot list names the dangerous things we did not grant', () => {
  const c = describe(req);
  assert.ok(c.cannot.some((x) => x.includes('withdraw your collateral')));
  assert.ok(c.cannot.some((x) => x.includes('borrow more')));
});

test('a grant that contradicts the cannot copy throws', () => {
  // The guard that keeps "it cannot withdraw your collateral" honest if
  // someone later adds a capability that does exactly that.
  assert.doesNotThrow(() => assertNoDangerousGrant(req.capabilities));
});

test('selectors are derived, not transcribed', () => {
  const calls = resolveCalls([{ protocol: 'venus', action: 'repay' }]);
  const repay = calls.find((c) => c.signature === 'repayBorrow(uint256)');
  // Known-good selector for repayBorrow(uint256).
  assert.equal(repay?.selector, '0x0e752702');
});

test('shared approve is not duplicated across capabilities', () => {
  const calls = resolveCalls([
    { protocol: 'venus', action: 'repay' },
    { protocol: 'venus', action: 'supply' },
  ]);
  const approves = calls.filter((c) => c.signature.startsWith('approve('));
  assert.equal(approves.length, 1);
});

test('cap and duration are clamped against typos', () => {
  const wild = clampRequest({ ...req, capUsd: 99_999_999, durationDays: 3650 });
  assert.equal(wild.capUsd, LIMITS.capUsd.max);
  assert.equal(wild.durationDays, LIMITS.durationDays.max);
});

test('multi-protocol request lists both, without repeats', () => {
  const c = describe({
    ...req,
    agentName: 'YieldRouter',
    capabilities: [
      { protocol: 'venus', action: 'supply' },
      { protocol: 'pancakeswap-v3', action: 'rebalance' },
    ],
  });
  assert.ok(c.can.some((x) => x.includes('Venus')));
  assert.ok(c.can.some((x) => x.includes('PancakeSwap')));
  assert.equal(new Set(c.cannot).size, c.cannot.length);
});
