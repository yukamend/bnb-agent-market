/**
 * Marketplace index — a ledger, not a card grid.
 *
 * Slide 02. Rows of mono text sort and scan far better than cards for
 * something you are comparing, and the design carries ten rows in the space
 * four cards took.
 *
 * Filters are links carrying query params rather than client-side checkboxes:
 * identical behaviour, server-rendered, works without JavaScript, and each
 * state is a real URL a judge can share.
 *
 * Deviation from the deck, noted deliberately: the deck's fourth column is P50
 * latency. Our agents only record latency on actions that do work, and every
 * action so far is a heartbeat — so that column would be four dashes. It shows
 * "Last seen" instead, which is real for every row and carries the same
 * operational meaning. It becomes P50 the moment agents start executing.
 */

import { OUTCOMES, outcomeDef, type AgentProfile, type Outcome } from '@bam/core';
import { getSnapshot } from '../lib/agents';
import { sparkline } from '../lib/plate';
import { RelativeTime } from '../components/primitives';

const REGISTRY_SHORT = '0x8004…a432';

type Search = { [k: string]: string | string[] | undefined };

function selected(search: Search, key: string): string[] {
  const v = search[key];
  return typeof v === 'string' ? v.split(',').filter(Boolean) : [];
}

/** Toggling a filter is a link to the same page with one value flipped. */
function toggleHref(search: Search, key: string, value: string): string {
  const cur = selected(search, key);
  const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(search)) {
    if (typeof v === 'string' && v && k !== key) params.set(k, v);
  }
  if (next.length) params.set(key, next.join(','));
  const qs = params.toString();
  return qs ? `/?${qs}` : '/';
}

export default async function Index({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const search = await searchParams;
  const { agents: all, source, asOf } = await getSnapshot();

  const outcomeFilter = selected(search, 'outcome');
  const toolFilter = selected(search, 'tool');

  const agents = all.filter(
    (a) =>
      (outcomeFilter.length === 0 ||
        (a.classification.outcome && outcomeFilter.includes(a.classification.outcome))) &&
      (toolFilter.length === 0 ||
        a.declared.protocols.some((p) => toolFilter.includes(p.toLowerCase()))),
  );

  const responding = all.filter((a) => a.readiness.live).length;
  const tools = [...new Set(all.flatMap((a) => a.declared.protocols))];

  return (
    <div className="frame">
      <div className="marginal m10">
        <span>● Agents for hire</span>
        <span>
          ● Registry {REGISTRY_SHORT} · chain 56 ·{' '}
          <span className="num">{all.length}</span> listed ·{' '}
          <span className="num">{responding}</span> responding
        </span>
        {/*
          Which data path served this page, and how old it is. The spec asks
          every screen to carry an "as of" stamp; this also makes a silent
          fallback impossible to miss — we shipped a 33-hour-old page once and
          only noticed by checking by hand.
        */}
        <span className={source === 'live' ? undefined : 'state-error'}>
          ● {source === 'live' ? 'Live' : source === 'committed' ? 'Snapshot' : 'Mock data'}
          {asOf && (
            <>
              {' '}
              <RelativeTime iso={asOf} />
            </>
          )}
        </span>
      </div>

      <section className="index-head">
        <div>
          <h1 className="display d48">Agents for hire</h1>
          <p className="m14 t70 index-lede">
            They only touch what you allow. You can stop them anytime.
          </p>
        </div>
      </section>

      <div className="index-body rule">
        <aside className="index-filters" aria-label="Filters">
          <FilterGroup label="Outcome">
            {OUTCOMES.map((o) => (
              <Check
                key={o}
                on={outcomeFilter.includes(o)}
                href={toggleHref(search, 'outcome', o)}
                text={outcomeDef(o).short}
              />
            ))}
          </FilterGroup>

          <FilterGroup label="Tools it may call">
            {tools.map((t) => (
              <Check
                key={t}
                on={toolFilter.includes(t.toLowerCase())}
                href={toggleHref(search, 'tool', t.toLowerCase())}
                text={t}
              />
            ))}
          </FilterGroup>

          <p className="m11 t45 index-nobody">Nobody pays to be listed.</p>
        </aside>

        <div className="index-table-wrap">
          <p className="m10 index-count">
            Rows <span className="num">1–{agents.length}</span> of{' '}
            <span className="num">{all.length}</span>
          </p>

          {agents.length === 0 ? (
            <p className="m12 state-empty">
              No agent matches those filters. Clear one.
            </p>
          ) : (
            <table className="ledger">
              <thead>
                <tr className="m10">
                  <th scope="col">Agent</th>
                  <th scope="col">What it does for you</th>
                  <th scope="col">Tools</th>
                  <th scope="col">Last seen</th>
                  <th scope="col">Per action</th>
                  <th scope="col">7-day</th>
                </tr>
              </thead>
              <tbody>
                {agents.map((a) => (
                  <Row key={a.identity.id} agent={a} />
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ agent: a }: { agent: AgentProfile }) {
  const live = a.readiness.live;
  const last = a.readiness.lastProbeAt;
  return (
    <tr>
      <td>
        <a className="row-link" href={`/a/${a.identity.id}`}>
          {a.declared.name}
        </a>
      </td>
      <td className="t70">
        {/* Exception replaces the description rather than sitting beside it —
            if an agent isn't responding, that IS what you need to know. */}
        {live ? (
          a.explanation.oneLiner
        ) : (
          <span className="state-error">
            Not responding
            {last && (
              <>
                {' '}— last probe <RelativeTime iso={last} />
              </>
            )}
          </span>
        )}
      </td>
      <td className="num t45">{a.declared.protocols.length}</td>
      <td className="num t70">
        {last ? <RelativeTime iso={last} /> : '—'}
      </td>
      <td className="num">${a.pricing.unitPriceUsd.toFixed(2)}</td>
      <td className="spark t45" aria-hidden="true">
        {(a.observed.activity7d ?? []).filter((n) => n > 0).length >= 3
          ? sparkline(a.observed.activity7d ?? [], 7)
          : '—'}
      </td>
    </tr>
  );
}

function FilterGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="filter-group">
      <p className="m10">● {label}</p>
      {children}
    </div>
  );
}

/** Checkbox drawn from the character set, as a link. */
function Check({ on, href, text }: { on: boolean; href: string; text: string }) {
  return (
    <a className="check m12" href={href} aria-pressed={on}>
      <span aria-hidden="true">[{on ? 'x' : ' '}]</span> {text}
    </a>
  );
}
