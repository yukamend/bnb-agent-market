/**
 * Hire — grant the leash.
 *
 * The deck has no dedicated hire screen; slide 08 carries the pattern instead,
 * in its "raising the cap" block: read the sentence, type the word, press the
 * button. Its note is the brief — "confirmation is deliberately boring."
 *
 * Everything shown here is a pure function of one PermissionRequest, so the
 * sentence a user reads and the parameters written on-chain cannot drift apart.
 * That is the entire reason packages/permissions exists.
 *
 * Cap and duration are adjustable, as query params rather than client state:
 * server-rendered, works without JavaScript, and every configuration is a URL.
 * They are clamped, because an unbounded field invites a typo that grants far
 * more than intended.
 */

import { notFound } from 'next/navigation';
import {
  clampRequest,
  describe,
  LIMITS,
  spendPeriodFor,
  type PermissionRequest,
} from '@bam/permissions';
import { getAgents } from '../../../lib/agents';
import { getCapabilities } from '../../../lib/capabilities';

const USDT = '0x55d398326f99059fF775485246999027B3197955' as const;
const CONFIRM_WORD = 'HIRE';

type Search = { [k: string]: string | string[] | undefined };

const num = (v: unknown, fallback: number) => {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export default async function HirePage({
  params,
  searchParams,
}: {
  params: Promise<{ agent: string }>;
  searchParams: Promise<Search>;
}) {
  const { agent: id } = await params;
  const search = await searchParams;
  const agent = (await getAgents()).find((a) => a.identity.id === id);
  if (!agent) notFound();

  const request: PermissionRequest = clampRequest({
    agentId: id,
    agentName: agent.declared.name,
    capabilities: getCapabilities(id),
    capUsd: num(search.cap, agent.permissions.suggestedCapUsd),
    durationDays: num(search.days, agent.permissions.suggestedDurationDays),
    capToken: USDT,
    capTokenSymbol: 'USDT',
  });

  const positionUsd =
    agent.observed.latestMetrics?.collateral_usd ?? undefined;
  const perm = describe(request, {
    positionUsd,
    pricePerActionUsd: agent.pricing.unitPriceUsd,
  });

  const expires = new Date(perm.detail.expiryIso);
  const period = spendPeriodFor(request.durationDays);

  const href = (cap: number, days: number) =>
    `/hire/${id}?cap=${cap}&days=${days}`;

  return (
    <div className="frame">
      <div className="marginal m10">
        <span>● Hire · {agent.declared.name}</span>
        <span>
          ● Cap <span className="num">${request.capUsd}</span> ·{' '}
          <span className="num">{request.durationDays}</span> days · nothing
          signed yet
        </span>
        <a className="row-link" href={`/a/${id}`}>
          ◂ Back to agent
        </a>
      </div>

      <section className="hire-head">
        <h1 className="display d48">Give it a leash</h1>
        {/* The sentence. Generated, never written — this is the thing the user
            is actually agreeing to. */}
        <p className="m14 hire-sentence">{perm.plain}</p>
        {perm.anchor && <p className="m12 t45">{perm.anchor}</p>}
      </section>

      <div className="hire-body rule">
        <aside className="hire-side">
          <p className="m10">● Adjust</p>

          <p className="m11 t45 hire-adjust-label">
            Spending cap · {period} period
          </p>
          <div className="chooser m12">
            {[100, 200, 500, 1000].map((c) => (
              <a
                key={c}
                href={href(c, request.durationDays)}
                aria-current={c === request.capUsd}
                className="chip"
              >
                ${c}
              </a>
            ))}
          </div>

          <p className="m11 t45 hire-adjust-label">Runs for</p>
          <div className="chooser m12">
            {[7, 30, 90].map((d) => (
              <a
                key={d}
                href={href(request.capUsd, d)}
                aria-current={d === request.durationDays}
                className="chip"
              >
                {d}d
              </a>
            ))}
          </div>

          <p className="m11 t45 hire-limits">
            Between ${LIMITS.capUsd.min} and $
            {LIMITS.capUsd.max.toLocaleString('en-US')}, up to{' '}
            {LIMITS.durationDays.max} days. The cap is the total for the whole
            period, not a weekly allowance.
          </p>
        </aside>

        <div className="hire-main">
          <p className="m10">● What you are allowing</p>
          <ul className="plain-list m12">
            {perm.can.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>

          <p className="m10 hire-cannot-label">● What it still cannot do</p>
          <ul className="plain-list m12 t70">
            {perm.cannot.map((c) => (
              <li key={c}>{c.replace(/^It cannot /, '')}</li>
            ))}
          </ul>

          <p className="m10 hire-cost-label">● Cost</p>
          <p className="m12">{perm.cost}</p>

          {/* L3, collapsed. Judges and developers want it; nobody else does. */}
          <details className="disclose">
            <summary className="m11 t45">Exact calls and expiry</summary>
            <table className="ledger disclose-table">
              <thead>
                <tr className="m10">
                  <th scope="col">Contract</th>
                  <th scope="col">Function</th>
                  <th scope="col">Selector</th>
                </tr>
              </thead>
              <tbody>
                {perm.detail.calls.map((c) => (
                  <tr key={c.signature + c.to}>
                    <td className="t70">{c.protocolName}</td>
                    <td>{c.signature}</td>
                    <td className="num t45">{c.selector}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="m11 t45">
              Cap {perm.detail.capRaw} · expires{' '}
              {expires.toISOString().replace('T', ' ').slice(0, 16)} UTC
            </p>
          </details>
        </div>

        <aside className="hire-side">
          <p className="m10">● Confirm</p>
          <p className="m12">
            Type <span className="accent">{CONFIRM_WORD}</span> to grant this
            permission.
          </p>

          <form className="hire-confirm" action={`/hire/${id}`} method="get">
            <input type="hidden" name="cap" value={request.capUsd} />
            <input type="hidden" name="days" value={request.durationDays} />
            <label className="sr-only" htmlFor="confirm">
              Type {CONFIRM_WORD} to confirm
            </label>
            <input
              id="confirm"
              name="confirm"
              className="field"
              autoComplete="off"
              spellCheck={false}
              placeholder={CONFIRM_WORD}
            />
            <button className="btn btn-primary hire-submit" type="submit">
              Grant permission
            </button>
          </form>

          {/*
            The honest end of the flow. Granting needs a connected wallet to
            sign, and connect is not built — so the flow says so plainly rather
            than pretending. A stated limit beats a dead button or a fake
            success screen.
          */}
          {search.confirm !== undefined && (
            <p className="m12 state-error hire-blocked">
              {String(search.confirm).trim().toUpperCase() === CONFIRM_WORD
                ? 'Wallet connection is not wired up yet, so this cannot be signed. Everything above is what would be granted.'
                : `Type ${CONFIRM_WORD} exactly to confirm.`}
            </p>
          )}

          <p className="m11 t45 hire-stop">
            You can stop this in one click at any time. Stopping is a single
            transaction and takes effect immediately.
          </p>
        </aside>
      </div>
    </div>
  );
}
