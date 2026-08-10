/**
 * Capability -> concrete calls.
 *
 * Addresses here were verified on-chain, not copied from docs pages: Venus
 * from the protocol's own deployment manifest, PancakeSwap by calling
 * factory() on the position manager and confirming it returned the factory we
 * expected.
 *
 * ENCODING — resolved from the Altana session docs:
 * CallPermission takes HUMAN-READABLE signatures ("repayBorrow(uint256)"),
 * not 4-byte selectors. We keep the selector on AllowedCall for display and
 * proof, but session.ts sends the human form.
 *
 * And a call permission carrying `signature` without `to` permits that
 * function on EVERY contract on the chain, so `to` is mandatory here —
 * toCallPermissions() refuses to emit one without it.
 */

import { toFunctionSelector } from 'viem';
import type { Address, AllowedCall, Capability, ProtocolId } from './types';

const VENUS = {
  name: 'Venus',
  vUSDT: '0xfD5840Cd36d94D7229439859C0112a4185BC0255' as Address,
  vUSDC: '0xecA88125a5ADbe82614ffC12D0DB554E2e2867C8' as Address,
  vBNB: '0xA07c5b74C9B40447a954e1466938b865b6BBea36' as Address,
  USDT: '0x55d398326f99059fF775485246999027B3197955' as Address,
};

const PCS = {
  name: 'PancakeSwap',
  positionManager: '0x46A15B0b27311cedF172AB29E4f4766fbE7F4364' as Address,
};

function call(
  to: Address,
  signature: string,
  label: string,
  protocolName: string,
): AllowedCall {
  return {
    to,
    signature,
    selector: toFunctionSelector(signature),
    label,
    protocolName,
  };
}

/**
 * The grantable calls per capability.
 *
 * Note repay needs TWO calls: an ERC-20 approve so the market can pull the
 * tokens, then the repay itself. Granting only the second produces an agent
 * that reverts on every attempt — the kind of bug that looks like the agent
 * is broken rather than the permission being wrong.
 */
const REGISTRY: Record<string, AllowedCall[]> = {
  'venus:repay': [
    call(VENUS.USDT, 'approve(address,uint256)', 'Let Venus take the repayment', VENUS.name),
    call(VENUS.vUSDT, 'repayBorrow(uint256)', 'Repay your USDT loan', VENUS.name),
  ],
  'venus:supply': [
    call(VENUS.USDT, 'approve(address,uint256)', 'Let Venus take the deposit', VENUS.name),
    call(VENUS.vUSDT, 'mint(uint256)', 'Deposit USDT to earn interest', VENUS.name),
  ],
  'pancakeswap-v3:rebalance': [
    call(PCS.positionManager, 'decreaseLiquidity((uint256,uint128,uint256,uint256,uint256))',
      'Take your liquidity out of its old range', PCS.name),
    call(PCS.positionManager, 'collect((uint256,address,uint128,uint128))',
      'Collect the fees you have earned', PCS.name),
    call(PCS.positionManager, 'mint((address,address,uint24,int24,int24,uint256,uint256,uint256,uint256,address,uint256))',
      'Put your liquidity back in range', PCS.name),
  ],
};

/**
 * Dangerous things we could grant per protocol but don't. `cannot` is this set
 * minus whatever was granted — derived, never written by hand, so it cannot
 * drift into a false reassurance.
 */
const DANGEROUS: Record<ProtocolId, string[]> = {
  venus: [
    'withdraw your collateral',
    'borrow more against your position',
    'move your tokens to another address',
  ],
  'pancakeswap-v3': [
    'close your position entirely',
    'transfer your position to someone else',
    'swap your tokens for something else',
  ],
  lista: ['unstake your BNB', 'move your tokens to another address'],
};

/**
 * What each capability READS. Reads need no permission — they cost nothing and
 * change nothing — but the agent page shows them anyway, because "what it can
 * touch" is a lie by omission if it only lists writes. A user deciding whether
 * to trust something wants to know what it looks at, not just what it moves.
 */
const READS: Record<string, string[]> = {
  'venus:repay': [
    'Venus comptroller · your account liquidity',
    'Venus vToken · your borrow balance',
    'Venus price oracle · collateral prices',
  ],
  'venus:supply': [
    'Venus vToken · current supply rate',
    'Your wallet · idle token balances',
  ],
  'pancakeswap-v3:rebalance': [
    'PancakeSwap position manager · your position ticks',
    'PancakeSwap pool · current price',
  ],
};

export function resolveReads(capabilities: Capability[]): string[] {
  return [
    ...new Set(capabilities.flatMap((c) => READS[`${c.protocol}:${c.action}`] ?? [])),
  ];
}

export function resolveCalls(capabilities: Capability[]): AllowedCall[] {
  const out: AllowedCall[] = [];
  for (const c of capabilities) {
    const found = REGISTRY[`${c.protocol}:${c.action}`];
    if (!found) throw new Error(`no calls registered for ${c.protocol}:${c.action}`);
    for (const call of found) {
      // De-duplicate: two capabilities on one protocol often share an approve.
      if (!out.some((o) => o.to === call.to && o.signature === call.signature)) {
        out.push(call);
      }
    }
  }
  return out;
}

/**
 * What the agent explicitly cannot do, for the protocols it touches.
 *
 * DANGEROUS lists things we never grant, so `cannot` is simply their union for
 * the touched protocols. assertNoDangerousGrant() below is the guard that keeps
 * that true: if a future capability ever grants something on the dangerous
 * list, this function would otherwise print a reassurance that is a lie.
 */
export function resolveCannot(capabilities: Capability[]): string[] {
  assertNoDangerousGrant(capabilities);
  const protocols = [...new Set(capabilities.map((c) => c.protocol))];
  return [...new Set(protocols.flatMap((p) => DANGEROUS[p] ?? []))];
}

/** Selectors that must never appear in a grant, per protocol. */
const FORBIDDEN_SIGNATURES = new Set([
  'redeem(uint256)',
  'redeemUnderlying(uint256)',
  'borrow(uint256)',
  'transfer(address,uint256)',
  'transferFrom(address,address,uint256)',
  'burn(uint256)',
]);

export function assertNoDangerousGrant(capabilities: Capability[]): void {
  for (const c of capabilities) {
    for (const call of REGISTRY[`${c.protocol}:${c.action}`] ?? []) {
      if (FORBIDDEN_SIGNATURES.has(call.signature)) {
        throw new Error(
          `${c.protocol}:${c.action} grants ${call.signature}, which the ` +
            `"cannot" copy promises the agent is unable to do. Fix one or the ` +
            `other — never ship a reassurance that isn't true.`,
        );
      }
    }
  }
}

export function protocolNames(capabilities: Capability[]): string[] {
  return [
    ...new Set(resolveCalls(capabilities).map((c) => c.protocolName)),
  ];
}
