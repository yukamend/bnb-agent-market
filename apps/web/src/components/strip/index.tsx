/**
 * The four agents.
 *
 * One per outcome, fixed order — this is what renders "all four categories
 * surfaced with equal depth" structurally rather than by discipline. It is
 * also the only agent browse on the page: with this much supply, a
 * featured-one-per-category row IS the category listing, and having a separate
 * rails section as well was saying the same thing twice.
 *
 * Card carries five things and no more:
 *   outcome · name · what it just did · price · one action
 *
 * The outcome label already says what the agent does, so a separate
 * description was the same sentence twice. Status is shown ONLY when it is not
 * the happy path — a card reading "8 min ago" is self-evidently alive.
 */

import { outcomeDef, type AgentProfile } from '@bam/core';
import { buildStrip, type FeaturedSlot } from '../../lib/featured';
import { Money, RelativeTime } from '../primitives';

function Card({ slot }: { slot: FeaturedSlot }) {
  const def = outcomeDef(slot.outcome);

  if (!slot.agent) {
    return (
      <li className="card card-empty">
        <p className="card-outcome">{def.label}</p>
        <a className="card-none" href="/list">
          No agent yet — list yours
        </a>
      </li>
    );
  }

  const a = slot.agent;
  const stale = !a.readiness.live;

  return (
    <li className="card">
      <p className="card-outcome">{def.label}</p>
      <h3 className="card-name">{a.declared.name}</h3>

      {slot.evidence ? (
        <p className="card-did">
          {/* A probe fact is what the agent is WATCHING, not what it did.
              Labelling it keeps a heartbeat from reading as track record. */}
          {slot.evidence.source !== 'onchain' && (
            <span className="card-tag">Watching</span>
          )}
          {slot.evidence.plain}
          <span className="card-when">
            {' '}
            <RelativeTime iso={slot.evidence.asOf} />
          </span>
        </p>
      ) : (
        <p className="card-did card-quiet">
          {slot.tier === 'ready' ? 'Ready — nothing needed yet' : 'Not yet active'}
        </p>
      )}

      {/* Exception only. Never a badge for the normal case. */}
      {stale && (
        <p className="card-warn">
          <span aria-hidden="true">▲</span> Not responding
        </p>
      )}

      <p className="card-price">
        <Money usd={a.pricing.unitPriceUsd} /> per action
      </p>

      <a className="btn" href={`/a/${a.identity.id}`}>
        See what it would do
      </a>
    </li>
  );
}

export function FeaturedStrip({ agents }: { agents: AgentProfile[] }) {
  const slots = buildStrip(agents);

  return (
    <section aria-labelledby="agents-h">
      <h2 id="agents-h" className="section-h">
        Working right now
      </h2>
      <ul className="strip" aria-live="polite">
        {slots.map((s) => (
          <Card key={s.outcome} slot={s} />
        ))}
      </ul>
    </section>
  );
}
