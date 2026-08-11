/**
 * Indexer CLI — local disk loader over the shared profile builder.
 *
 * The logic itself lives in @bam/core so the deployed site can run the exact
 * same code over the fleet's uploaded tail. A CLI run and a page render must
 * never disagree about what the data means.
 */

import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { buildProfiles, parseJsonl, type ManifestEntry } from '@bam/core';

export function loadFromDisk(agentsDir: string) {
  const manifest = JSON.parse(
    readFileSync(join(agentsDir, 'manifest.json'), 'utf8'),
  ).agents as Record<string, ManifestEntry>;

  const dataDir = join(agentsDir, 'data');
  const files = existsSync(dataDir)
    ? readdirSync(dataDir).filter((f) => f.endsWith('.jsonl'))
    : [];

  const logs = Object.fromEntries(
    Object.keys(manifest).map((key) => {
      const f = files.find((x) => x === `${key}.jsonl`);
      return [key, f ? parseJsonl(readFileSync(join(dataDir, f), 'utf8')) : []];
    }),
  );
  return { manifest, logs };
}

function main() {
  const root = join(import.meta.dirname, '../../..');
  const out = join(root, 'apps/web/data/agents.json');
  const { manifest, logs } = loadFromDisk(join(root, 'agents'));
  const profiles = buildProfiles(manifest, logs);

  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(profiles, null, 2));
  copyFileSync(
    join(root, 'agents/manifest.json'),
    join(root, 'apps/web/data/manifest.json'),
  );

  for (const p of profiles) {
    const acts = p.evidence.filter((f) => f.source === 'onchain').length;
    console.log(
      `${p.identity.id.padEnd(12)} ${p.readiness.live ? 'live' : 'stale'}  ` +
        `${acts} onchain action(s)  ${p.evidence.length} fact(s)`,
    );
  }
  console.log(`\nwrote ${profiles.length} profiles -> ${out}`);
}

if (process.argv[1]?.includes('indexer')) main();
