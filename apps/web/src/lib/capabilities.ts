/**
 * Which capabilities each agent needs.
 *
 * Structured, not prose — the permission sentence is generated from this, so
 * there is no second representation to drift out of sync with the grant.
 */
import type { Capability } from '@bam/permissions';

const BY_AGENT: Record<string, Capability[]> = {
  healthguard: [{ protocol: 'venus', action: 'repay' }],
  rangekeeper: [{ protocol: 'pancakeswap-v3', action: 'rebalance' }],
  gridrunner: [{ protocol: 'pancakeswap-v3', action: 'rebalance' }],
  yieldrouter: [{ protocol: 'venus', action: 'supply' }],
};

export function getCapabilities(agentId: string): Capability[] {
  return BY_AGENT[agentId] ?? [];
}
