/**
 * ProtocolAdapter — written once, used four times.
 *
 * This interface is the reason the depth of this project is affordable inside
 * the hackathon window. Each protocol is integrated once and then serves:
 *
 *   1. readPositions   -> the wallet scan
 *   2. toFindings      -> the scan's diagnosis
 *   3. decode          -> test run output AND realized evidence rendering
 *   4. classify        -> behaviour-based agent classification
 *   5. computeMetrics  -> agent performance facts
 *
 * If we slip on schedule, the right lever is cutting protocol count, never
 * cutting an adapter's responsibilities.
 */

import type { Address, Fact, Finding, Outcome } from '@bam/core';
import type { DecodedAction } from '@bam/core';

export type ProtocolId = 'venus' | 'pancake-v3' | 'lista' | 'aave-v3';

export interface Position {
  protocol: ProtocolId;
  kind: 'lend' | 'borrow' | 'lp' | 'stake' | 'idle';
  /** USD value. */
  value: number;
  /** Adapter-specific payload used by toFindings. */
  raw: Record<string, unknown>;
}

export interface RawTx {
  to: Address;
  input: `0x${string}`;
  value?: bigint;
}

export interface ProtocolAdapter {
  id: ProtocolId;
  /** L1 — always the brand name, never an address. */
  displayName: string;
  /** Contracts we index and allowlist. */
  contracts: Address[];

  /** 1 — wallet scan. Batched through Multicall3; one or two round trips. */
  readPositions(owner: Address): Promise<Position[]>;

  /** 2 — diagnosis. Must translate to retail terms: not "health factor 1.4"
   *  but "liquidated if BNB drops 18%". */
  toFindings(positions: Position[]): Finding[];

  /** 3 — plain language for a transaction. Shared by test run and evidence. */
  decode(tx: RawTx): DecodedAction | null;

  /** 4 — signature lookup. Deterministic, auditable, never hallucinates. */
  classify(selector: string): Outcome | null;

  /** 5 — agent performance from indexed events. */
  computeMetrics(operator: Address): Promise<Fact[]>;
}
