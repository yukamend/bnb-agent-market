/**
 * Agent data for the page.
 *
 * Reads the indexer's snapshot. Falls back to mocks only when the snapshot is
 * missing, and says so loudly in the server log — silently serving mock data
 * that looks real is how a demo lies to its own authors.
 */

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { AgentProfile } from '@bam/core';
import { MOCK_AGENTS } from './mock';

const SNAPSHOT = join(process.cwd(), 'data', 'agents.json');

export function getAgents(): AgentProfile[] {
  if (!existsSync(SNAPSHOT)) {
    console.warn(
      `[agents] no snapshot at ${SNAPSHOT} — serving MOCKS. Run: pnpm indexer`,
    );
    return MOCK_AGENTS;
  }
  return JSON.parse(readFileSync(SNAPSHOT, 'utf8')) as AgentProfile[];
}
