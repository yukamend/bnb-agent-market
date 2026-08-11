/**
 * Agent detail — the hero screen.
 *
 * Block order is the argument, and it is deliberate: what it does, then what
 * it can touch, and only then what it costs. Leading with the leash rather
 * than the price is what makes handing money to software feel considered
 * rather than reckless.
 *
 * The accent appears exactly twice, per the spec's budget: the agent name and
 * the single active tab.
 */

import { notFound } from 'next/navigation';
import { describe, type PermissionRequest } from '@bam/permissions';
import { outcomeDef, type AgentProfile } from '@bam/core';
import { getAgents } from '../../../lib/agents';
import { getCapabilities } from '../../../lib/capabilities';
import { plate } from '../../../lib/plate';
import { RelativeTime } from '../../../components/primitives';

const USDT = '0x55d398326f99059fF775485246999027B3197955' as const;

function statsFor(a: AgentProfile) {
  const counts = a.observed.actionCounts ?? {};
  const total = Object.values(counts).reduce((s, n) => s + n, 0);
  const errors = counts.error ?? 0;
  const acted = (counts.act ?? 0);
  return {
    total,
    acted,
    responded: total === 0 ? null : Math.round(((total - errors) / total) * 100),
  };
}

export default async function AgentPage({
  params,
}: {
  params: Promise<{ agent: string }>;
}) {
  const { agent: id } = await params;
  const agent = (await getAgents()).find((a) => a.identity.id === id);
  if (!agent) notFound();

  const outcome = agent.classification.outcome;
  const def = outcome ? outcomeDef(outcome) : null;
  const stats = statsFor(agent);

  const request: PermissionRequest = {
    agentId: id,
    agentName: agent.declared.name,
    capabilities: getCapabilities(id),
    capUsd: agent.permissions.suggestedCapUsd,
    durationDays: agent.permissions.suggestedDurationDays,
    capToken: USDT,
    capTokenSymbol: 'USDT',
  };
  const perm = describe(request, { pricePerActionUsd: agent.pricing.unitPriceUsd });
  const latest = agent.evidence.at(-1);

  return (
    <div className="frame">
      <div className="marginal m10">
        {/* The deck's slides each carry the brand in their marginal; in the
            app the site header already does that, so repeating it here was
            the same words twice on one screen. */}
        <span>● {def?.category ?? 'agent'}</span>
        <span>
          ● {agent.declared.protocols.join(' · ')}
          {agent.identity.tokenId && <> · ERC-8004 #{agent.identity.tokenId}</>}
        </span>
        <a className="row-link" href="/">
          ◂ Back to index
        </a>
      </div>

      {/* 1 — what it does */}
      <section className="agent-hero">
        <div>
          <h1 className="display d56 accent">{agent.declared.name}</h1>
          <p className="m14 t70 agent-lede">{agent.explanation.oneLiner}.</p>
          <p className="m12 t45 agent-promise">
            It only touches what you allow, up to the limit you set. You can
            stop it in one click, and it never moves funds out of your wallet.
          </p>
        </div>
        <pre className="plate t45" aria-hidden="true">
          {plate(id)}
        </pre>
      </section>

      <section className="agent-stats rule">
        <Stat label="Per action" value={`$${agent.pricing.unitPriceUsd.toFixed(2)}`}
              note="USDT · settled per call" />
        <Stat label="Actions taken" value={String(stats.total)}
              note={stats.acted === 0 ? 'all heartbeats · 0 writes yet' : `${stats.acted} writes`} />
        <Stat label="Responded" value={stats.responded === null ? '—' : String(stats.responded)}
              unit={stats.responded === null ? undefined : '%'}
              note={agent.observed.firstSeen
                ? `since ${new Date(agent.observed.firstSeen).toUTCString().slice(5, 16)}`
                : 'no samples yet'} />
        <Stat label="Runtime" value={agent.readiness.live ? 'Live' : 'Quiet'}
              note="operator-hosted · deterministic policy" small />
      </section>

      {/* 2 — what it can touch. Before cost, deliberately. */}
      <section className="agent-touch rule">
        <div>
          <p className="m10">● What it can touch</p>
          <pre className="tree m12">
            <span className="t70">{agent.declared.name}</span>
            {'\n├─ '}
            <span className="t45">READS</span>
            {perm.reads.map((r, i) => (
              <span key={r}>
                {`\n│  ${i === perm.reads.length - 1 ? '└' : '├'}─ `}
                <span className="t70">{r}</span>
              </span>
            ))}
            {'\n├─ '}
            <span className="t45">WRITES</span>
            {perm.can.map((c) => (
              <span key={c}>
                {'\n│  └─ '}
                <span className="t100">{c}</span>
              </span>
            ))}
            {'\n└─ '}
            <span className="t45">SPENDS</span>
            {'\n   ├─ '}
            <span className="num">
              up to ${request.capUsd.toFixed(2)} of your USDT
            </span>
            {'\n   └─ '}
            <span className="num">
              ${agent.pricing.unitPriceUsd.toFixed(2)} per action, to the agent
            </span>
            {'\n\n'}
            <span className="t45">
              {`Never: ${perm.cannot
                .map((c) => c.replace(/^It cannot /, ''))
                .join(', ')}.`}
            </span>
          </pre>
        </div>

        <div>
          <p className="m10">● What it is watching right now</p>
          {latest ? (
            <>
              <p className="m12">{latest.plain}</p>
              <p className="m11 t45">
                {latest.source === 'onchain' ? 'Confirmed on-chain' : 'Probe'}{' '}
                <RelativeTime iso={latest.asOf} />.
              </p>
            </>
          ) : (
            <p className="m12 state-empty">Nothing observed yet.</p>
          )}

          <a className="btn btn-primary agent-cta" href={`/a/${id}/run`}>
            Run it on my position — free
          </a>
          <p className="m11 t45">Nothing signed. Read-only.</p>
        </div>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  unit,
  note,
  small,
}: {
  label: string;
  value: string;
  unit?: string;
  note: string;
  small?: boolean;
}) {
  return (
    <div>
      <p className="m10">● {label}</p>
      {/* Numbers are the largest thing in any block that has one. */}
      <p className={small ? 'm14' : 'stat'}>
        {value}
        {unit && <span className="stat-unit">{unit}</span>}
      </p>
      <p className="m11 t45">{note}</p>
    </div>
  );
}
