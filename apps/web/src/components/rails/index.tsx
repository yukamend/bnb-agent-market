/**
 * Block F — the four symptom rails.
 *
 * Complaints, not categories. Click, never type.
 *
 * Identical structure and visual weight across all four. Asymmetry here is
 * exactly what the Agent Diversity criterion is looking for, so the rails are
 * generated from OUTCOMES rather than hand-written — you cannot accidentally
 * give one more care than another.
 */

import { OUTCOMES, outcomeDef, type AgentProfile } from '@bam/core';

export function OutcomeRails({ agents }: { agents: AgentProfile[] }) {
  return (
    <section className="rails-section" aria-labelledby="rails-h">
      <h2 id="rails-h">Or start with what's bothering you</h2>
      <ul className="rails">
        {OUTCOMES.map((o) => {
          const def = outcomeDef(o);
          const pool = agents.filter((a) => a.classification.outcome === o);
          const live = pool.filter((a) => a.readiness.live).length;
          return (
            <li className="rail" key={o}>
              <a href={`/c/${o}`}>
                <h3>“{def.symptom}”</h3>
                <p className="rail-why">{def.why}</p>
                <p className="rail-count">
                  {pool.length} {pool.length === 1 ? 'agent' : 'agents'}
                  {live > 0 && <> · {live} working now</>}
                </p>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
