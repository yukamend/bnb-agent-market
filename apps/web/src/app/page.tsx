/**
 * Home — "What can this do for me?"
 *
 * Block order. B + C + D must fit above the fold at 1280x800 and on a 390pt
 * phone. Proof before ask: the strip precedes the CTA because it earns the
 * click.
 */

import { FeaturedStrip } from '../components/strip';
import { ActionRow } from '../components/scan';
import { OutcomeRails } from '../components/rails';
import { MOCK_AGENTS } from '../lib/mock';

export default function Home() {
  // TODO: replace with the indexer. Server-rendered from cache — the strip must
  // never depend on a live RPC call to paint.
  const agents = MOCK_AGENTS;
  const asOf = new Date();

  return (
    <>
      {/* B — headline. The sub-line carries the leash promise immediately:
          for a nervous retail user it's the objection handled before it forms. */}
      <section className="hero">
        <h1>Hire an agent to look after your money on BNB Chain.</h1>
        <p className="lede">
          They only touch what you allow. You can stop them anytime.
        </p>
      </section>

      {/* C */}
      <FeaturedStrip agents={agents} />

      {/* D */}
      <ActionRow />

      {/* E — selection rule. Opaque featuring is the norm; stating the rule is a
          cheap, visible trust differentiator. */}
      <p className="rule">
        Featured agents are chosen automatically every hour by how recently
        they've worked, how reliably they execute, and what they cost. Nobody
        pays to be here. Updated{' '}
        <time dateTime={asOf.toISOString()}>
          {asOf.toUTCString().slice(17, 22)} UTC
        </time>
        .
      </p>

      {/* F */}
      <OutcomeRails agents={agents} />

      {/* G — how it works. This is the three-concept rule expressed as a
          section: job, leash, cost. */}
      <section className="how" aria-labelledby="how-h">
        <h2 id="how-h">How it works</h2>
        <ol className="steps">
          <li>
            <h3>See what's at risk</h3>
            <p>We read your positions. Read-only, no signature.</p>
          </li>
          <li>
            <h3>Watch an agent try it</h3>
            <p>
              On your real position, before you commit anything. You see exactly
              what it would do and what it would cost.
            </p>
          </li>
          <li>
            <h3>Hire with a limit you set</h3>
            <p>And stop it whenever you want.</p>
          </li>
        </ol>
        <p className="promise">
          Agents can only touch the apps you approve, up to the amount you set,
          for as long as you allow.
        </p>
      </section>

      {/* H — the second door in. */}
      <section className="builders">
        <h2>Built an agent?</h2>
        <p>
          <a href="/list">List it here</a> — no on-chain history required. We'll
          run it and show people what it does.
        </p>
      </section>
    </>
  );
}
