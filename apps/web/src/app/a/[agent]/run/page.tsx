/**
 * Test run — slide 05.
 *
 * The answer to having no track record: watch it work on your own position,
 * free, nothing signed. This is the screen the whole cold-start argument rests
 * on, so two things matter more than the layout:
 *
 * 1. The standard column is never abbreviated away. Naming ERC-8004, x402 and
 *    the session key at the step that uses them is what makes this legible as
 *    infrastructure rather than a progress animation.
 *
 * 2. Nothing here may imply the run touched a chain. It is labelled a dry run
 *    in the marginal, at the held step, and in the summary — and the costs are
 *    stated only where they are real.
 */

import { notFound } from 'next/navigation';
import { getAgents } from '../../../../lib/agents';
import { buildDryRun, type RunStep } from '../../../../lib/dryrun';

export default async function RunPage({
  params,
}: {
  params: Promise<{ agent: string }>;
}) {
  const { agent: id } = await params;
  const agent = (await getAgents()).find((a) => a.identity.id === id);
  if (!agent) notFound();

  const run = buildDryRun(agent);
  const started = new Date(run.startedAt);

  return (
    <div className="frame">
      <div className="marginal m10">
        <span>● Test run · {agent.declared.name}</span>
        <span>
          ● Run <span className="num">{run.runId}</span> · started{' '}
          <span className="num">
            {started.toISOString().slice(11, 19)}
          </span>{' '}
          · <span className="accent">dry run</span>
        </span>
        <a className="row-link" href={`/a/${id}`}>
          ◂ Back to agent
        </a>
      </div>

      <section className="run-head">
        <h1 className="display d48">Watch it work first</h1>
        <p className="m14 t70 run-lede">
          On your own position. Nothing signed, nothing spent, nothing moved.
        </p>
      </section>

      <div className="run-body rule">
        <aside className="run-side">
          <p className="m10">● Your position, as read</p>
          <dl className="kv m12">
            {run.position.map(([k, v]) => (
              <div key={k}>
                <dt className="t45">{k}</dt>
                <dd className="num">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="m11 t45">
            Read over public RPC. We never ask for a signature to look.
          </p>

          <p className="m10 run-denied-label">● Permission denied</p>
          <p className="m12 state-denied">
            Step 4 refused. <code>pancakeswap.swap</code> is not on your
            allowlist. Add it, or run without it.
          </p>
        </aside>

        <div className="run-main">
          <table className="ledger">
            <thead>
              <tr className="m10">
                <th scope="col">#</th>
                <th scope="col">Step</th>
                <th scope="col">Standard</th>
                <th scope="col">Would cost</th>
              </tr>
            </thead>
            <tbody>
              {run.steps.map((s) => (
                <Step key={s.n} step={s} />
              ))}
            </tbody>
            <tfoot>
              <tr className="m12">
                <td />
                <td className="t45">Total, had this been real</td>
                <td />
                <td className="num">${run.totalUsd.toFixed(4)}</td>
              </tr>
            </tfoot>
          </table>
          <p className="m11 t45 run-note">
            Steps resolve in place — no spinner, no reflow. An em dash is a step
            we do not meter, not a step that was free.
          </p>
        </div>

        <aside className="run-side">
          <p className="m10">● What it would have done</p>
          <p className="m12">{run.summary}</p>
          {run.caveat && <p className="m11 t45">{run.caveat}</p>}

          <p className="m10 run-standards-label">● Standards in this run</p>
          <pre className="tree m12 t70">
            {`├─ ERC-8004    who the agent is
├─ session key what you would sign
├─ x402        how it gets paid
├─ RPC         how it reads
└─ BEP-20      USDT, chain 56`}
          </pre>

          <a className="btn btn-primary run-cta" href={`/hire/${id}`}>
            Hire with a $200 cap
          </a>
          <a className="btn run-cta" href={`/a/${id}/run`}>
            Run it again
          </a>
        </aside>
      </div>
    </div>
  );
}

function Step({ step }: { step: RunStep }) {
  return (
    <tr>
      <td className="num t45">{String(step.n).padStart(2, '0')}</td>
      <td className={step.state === 'refused' ? 'state-error' : undefined}>
        {step.state === 'held' && <span className="cursor">█ </span>}
        {step.text}
        {step.state === 'held' && (
          <span className="accent"> — held, this is a dry run</span>
        )}
      </td>
      <td className="t45">{step.standard}</td>
      <td className="num t70">
        {/* Never invent a cost. An em dash means unmetered, and the note under
            the table says so — a fabricated $0.0006 would be indistinguishable
            from a real one. */}
        {step.costUsd === null ? '—' : `$${step.costUsd.toFixed(4)}`}
      </td>
    </tr>
  );
}
