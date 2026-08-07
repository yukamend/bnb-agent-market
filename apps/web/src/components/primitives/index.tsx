/**
 * Primitives.
 *
 * Hard rules enforced here so no surface can break them:
 *  - status is a dot AND a word, never colour alone
 *  - every relative time carries a real <time datetime>
 *  - nothing renders that isn't a Fact
 */

import type { Fact } from '@bam/core';

export function RelativeTime({ iso }: { iso: string }) {
  const ms = Date.now() - Date.parse(iso);
  const mins = Math.floor(ms / 60_000);
  const label =
    mins < 1 ? 'just now'
    : mins < 60 ? `${mins} min ago`
    : mins < 60 * 24 ? `${Math.floor(mins / 60)} hr ago`
    : `${Math.floor(mins / (60 * 24))} days ago`;
  return <time dateTime={iso}>{label}</time>;
}

export function Money({ usd }: { usd: number }) {
  // Dollars first, always. Token amounts are L2 at best.
  const s = usd < 1 ? `$${usd.toFixed(2)}` : `$${usd.toLocaleString('en-US')}`;
  return <span>{s}</span>;
}

export function Status({ live, note }: { live: boolean; note?: string }) {
  // The word is the signal; the dot is decoration. Never invert this.
  return (
    <span className={`status ${live ? 'is-live' : 'is-off'}`}>
      <span className="dot" aria-hidden="true" />
      {note ?? (live ? 'Active' : 'Not responding')}
    </span>
  );
}

/**
 * The only way a value reaches the screen. Carries its own plain rendering and
 * its own proof, and labels itself when it isn't realized on-chain evidence.
 */
export function FactLine({ fact }: { fact: Fact }) {
  const simulated = fact.source === 'simulated';
  return (
    <p className="fact">
      {simulated && <span className="tag tag-sim">Simulated</span>}
      <span className="fact-plain">{fact.plain}</span>{' '}
      <span className="fact-when">
        · <RelativeTime iso={fact.asOf} />
      </span>
      {fact.proof?.length ? (
        <>
          {' · '}
          <a className="fact-proof" href="#">
            {fact.proof[0]?.label ?? 'Proof'}
          </a>
        </>
      ) : null}
    </p>
  );
}
