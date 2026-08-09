/**
 * A2A agent card — the endpoint ERC-8004 registration points at.
 *
 * `bag erc8004 register --protocol A2A` records `<endpoint>` on-chain and
 * expects the card at `<endpoint>/.well-known/agent-card.json`. So an agent
 * registered with endpoint https://host/agents/healthguard resolves here.
 *
 * Served from the marketplace rather than the agents themselves, because the
 * agents are strategy loops on a VPS with no inbound HTTP — and because the
 * marketplace is the thing with a stable public URL.
 *
 * Anything indexed from this card (8004scan reads it) must be true. The
 * `tags` carry the category so third-party indexers can classify these agents
 * into the four outcomes without guessing from prose.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUTCOME_DEFS, type Outcome } from '@bam/core';

interface ManifestEntry {
  name: string;
  oneLiner: string;
  outcome: Outcome;
  pricePerActionUsd: number;
  protocols: string[];
  permissionPlain: string;
}

function manifest(): Record<string, ManifestEntry> {
  const p = join(process.cwd(), 'data', 'manifest.json');
  return JSON.parse(readFileSync(p, 'utf8')).agents;
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const entry = manifest()[id];
  if (!entry) {
    return Response.json({ error: 'unknown agent' }, { status: 404 });
  }

  const base = new URL(req.url).origin;
  const def = OUTCOME_DEFS[entry.outcome];

  return Response.json(
    {
      protocolVersion: '0.3.0',
      name: entry.name,
      description: entry.oneLiner,
      url: `${base}/agents/${id}`,
      version: '0.1.0',
      provider: { organization: 'BNB Agent Market', url: base },
      capabilities: { streaming: false, pushNotifications: false },
      defaultInputModes: ['text/plain'],
      defaultOutputModes: ['application/json'],
      skills: [
        {
          id: entry.outcome,
          name: def.label,
          description: `${entry.oneLiner}. ${entry.permissionPlain}.`,
          tags: [
            // Machine-readable category. The hackathon's four required
            // categories, so an indexer can bucket us without parsing prose.
            def.category,
            entry.outcome,
            ...entry.protocols.map((p) => p.toLowerCase()),
            'defi',
            'bsc',
          ],
        },
      ],
      // Stated plainly: these agents run deterministic rules and the LLM never
      // signs. Claiming autonomous trading intelligence would be false.
      additionalInterfaces: [],
      documentationUrl: `${base}/a/${id}`,
    },
    {
      headers: {
        'content-type': 'application/json',
        'cache-control': 'public, max-age=300',
      },
    },
  );
}
