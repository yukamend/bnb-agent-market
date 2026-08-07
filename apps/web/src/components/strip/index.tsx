/**
 * Block C — the live strip. The hero.
 *
 * Five slots: four one-per-outcome in fixed order, plus "New here" reserved for
 * self-listed agents. Proof before ask — this precedes the CTA because it earns
 * the click.
 */

import { outcomeDef, type AgentProfile } from '@bam/core';
import { buildStrip, newHere, type FeaturedSlot } from '../../lib/featured';
import { FactLine, Money, Status } from '../primitives';

function Card({ slot }: { slot: FeaturedSlot }) {
  const def = outcomeDef(slot.outcome);

  // Slot with no agent at all. Still renders — becomes an invitation.
  if (!slot.agent) {
    return (
      <li className="card card-empty">
        <p className="card-outcome">{def.label}</p>
        <p className="card-none">No agent here yet.</p>
        <a className="btn btn-quiet" href="/list">
          List yours
        </a>
      </li>
    );
  }

  const a = slot.agent;
  return (
    <li className="card">
      <p className="card-outcome">{def.label}</p>
      <h3 className="card-name">{a.explanation.oneLiner ? a.declared.name : a.declared.name}</h3>
      <p className="card-does">{a.explanation.oneLiner}</p>

      {slot.evidence ? (
        <FactLine fact={slot.evidence} />
      ) : (
        <p className="fact fact-quiet">
          {slot.tier === 'ready'
            ? 'Ready — nothing needed right now'
            : 'Listed, not yet active'}
        </p>
      )}

      <div className="card-foot">
        <Status live={a.readiness.live} />
        <span className="card-price">
          from <Money usd={a.pricing.unitPriceUsd} /> per action
        </span>
      </div>

      {/* Points at the test run, not at hire. Lower commitment, accurate,
          and it routes into the flow that actually converts. */}
      <a className="btn" href={`/a/${a.identity.id}`}>
        See what it would do
      </a>
    </li>
  );
}

export function FeaturedStrip({ agents }: { agents: AgentProfile[] }) {
  const slots = buildStrip(agents);
  const fresh = newHere(agents);

  return (
    <section aria-labelledby="strip-h">
      <h2 id="strip-h" className="sr-only">
        Agents working right now
      </h2>

      {/* polite, never assertive — an agent action must not interrupt a screen
          reader mid-sentence */}
      <ul className="strip" aria-live="polite">
        {slots.map((s) => (
          <Card key={s.outcome} slot={s} />
        ))}
      </ul>

      {/* Deliberately outside the four-across grid. The four are the
          equal-depth guarantee and should read as one unit; this is an
          addendum, not a fifth category. */}
      {fresh && (
        <div className="new-here">
          <p className="card-outcome">New here</p>
          <div className="new-here-body">
            <h3 className="card-name">{fresh.declared.name}</h3>
            <p className="card-does">{fresh.explanation.oneLiner}</p>
            <Status live={fresh.readiness.live} />
            <span className="card-price">
              from <Money usd={fresh.pricing.unitPriceUsd} /> per action
            </span>
            <a className="btn btn-quiet" href={`/a/${fresh.identity.id}`}>
              See what it would do
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
