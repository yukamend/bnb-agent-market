/**
 * The leash, in one shape.
 *
 * THE INVARIANT THIS PACKAGE EXISTS TO HOLD:
 *
 *   The sentence shown to the user and the parameters written on-chain are
 *   BOTH pure functions of a single PermissionRequest. Never hand-write the
 *   sentence.
 *
 * manifest.json previously carried `permissionPlain` as prose alongside an
 * `allowlist` array — two representations free to drift. Drift here means
 * telling someone their agent can only repay while granting it something
 * broader, on the one screen where that matters most.
 */

export type Address = `0x${string}`;

export type ProtocolId = 'venus' | 'pancakeswap-v3' | 'lista';

/** What an agent is allowed to do, declared abstractly. */
export type ActionId =
  | 'repay'      // pay down a loan
  | 'supply'     // deposit into a lending market
  | 'rebalance'; // move a concentrated-liquidity position

export interface Capability {
  protocol: ProtocolId;
  action: ActionId;
}

/** One concrete on-chain call the session will permit. */
export interface AllowedCall {
  to: Address;
  /** Human form, e.g. "repayBorrow(uint256)". Also what generates the copy. */
  signature: string;
  /** 4-byte selector derived from `signature`. */
  selector: `0x${string}`;
  /** Plain-language label for L2. */
  label: string;
  /** Contract's brand name for L1/L2. Never an address at those layers. */
  protocolName: string;
}

export interface PermissionRequest {
  agentId: string;
  agentName: string;
  capabilities: Capability[];
  /** Total exposure, not a rate. See spendPeriodFor() in session.ts. */
  capUsd: number;
  durationDays: number;
  /** Token the cap is denominated in. */
  capToken: Address;
  capTokenSymbol: string;
}

/** Everything a surface needs to render a permission, at all three layers. */
export interface PermissionCopy {
  /** L1 — the sentence the user reads and confirms. */
  plain: string;
  /** L1 — anchors the cap against something real. Null if unknown. */
  anchor: string | null;
  /** L2 — what it looks at. No permission needed, shown for completeness. */
  reads: string[];
  /** L2 — what it can do, plain verbs. */
  can: string[];
  /**
   * L2 — what it cannot do. Derived by subtracting granted actions from the
   * protocol's full dangerous set, never written by hand. Negative space
   * reassures more than positive claims.
   */
  cannot: string[];
  /** L2 — cost line. */
  cost: string;
  /** L3 — collapsed by default. */
  detail: {
    calls: AllowedCall[];
    capRaw: string;
    expiryIso: string;
    /** Populated after granting. */
    sessionPublicKey?: string;
    keystoreTx?: string;
  };
}

/** A session that exists on-chain. */
export interface ActiveSession {
  walletAddress: Address;
  publicKey: `0x${string}`;
  agentId: string;
  request: PermissionRequest;
  expiry: number;
  /**
   * Spend consumed so far. `source` matters: if we reconstruct it from indexed
   * transactions rather than reading the validator, the UI must say so rather
   * than present it as ground truth.
   */
  spent?: { usd: number; source: 'onchain' | 'reconstructed' };
}
