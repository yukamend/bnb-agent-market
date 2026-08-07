/**
 * Home — "What can this do for me?"
 *
 * One job: get someone to a test run. The whole product rests on the claim
 * that you cannot judge an agent by track record because nobody has one, so
 * you watch one work on your own position instead. Anything that doesn't move
 * a visitor toward that is clutter.
 *
 * Four blocks:
 *   1 what this is        one line
 *   2 what it looks like  the four agents, working — proof AND explanation
 *   3 what you do         one input
 *   4 how it works        three steps
 *
 * Proof still precedes the ask, but the duplicate browse layer is gone: the
 * agent row IS the category listing at this supply level.
 */

import { FeaturedStrip } from '../components/strip';
import { ActionRow } from '../components/scan';
import { MOCK_AGENTS } from '../lib/mock';

export default function Home() {
  // TODO: replace with the indexer. Server-rendered from cache — must never
  // depend on a live RPC call to paint.
  const agents = MOCK_AGENTS;

  return (
    <>
      <section className="hero">
        <h1>Hire an agent to look after your money on BNB Chain.</h1>
        <p className="lede">
          They only touch what you allow. You can stop them anytime.
        </p>
      </section>

      <FeaturedStrip agents={agents} />

      <ActionRow />

      <section className="how" aria-labelledby="how-h">
        <h2 id="how-h" className="section-h">
          How it works
        </h2>
        <ol className="steps">
          <li>
            <h3>See what&rsquo;s at risk</h3>
            <p>We read your positions. Nothing to sign.</p>
          </li>
          <li>
            <h3>Watch an agent try it</h3>
            <p>On your own position, before you commit anything.</p>
          </li>
          <li>
            <h3>Hire with a limit you set</h3>
            <p>And stop it whenever you want.</p>
          </li>
        </ol>
      </section>
    </>
  );
}
