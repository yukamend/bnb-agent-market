# bnb-agent-market

Agent marketplace for BNB Chain — submission for **The Smart Money Era: Build the Era**
(5 Aug – 9 Sep 2026). Working name; rename freely.

## The problem we're actually solving

The ERC-8004 registry on BSC has ~245,000 registered agents. Effectively none of
them have real activity in the four required categories — a live query returns 2
results for "health factor", 6 for "grid", 0 for "liquidation", and zero feedback
records across the board.

So a marketplace that only aggregates renders four empty categories and fails the
two criteria that carry the most weight. Two consequences shape everything here:

1. **Supply is manufactured, not aggregated.** We ship four agents of our own,
   one per category, live on BSC.
2. **Hiring decisions cannot rest on track record**, because nobody has one. They
   rest on watching an agent work, on demand, against your own position.

## Core ideas

**Outcomes, not categories.** The four required categories map 1:1 onto four
plain-English outcomes. Users see the outcome; the technical name is L3 only.
Because there are exactly four and every surface renders them symmetrically,
"equal depth" is satisfied structurally rather than by discipline.

**Three concepts, no fourth.** The product may teach only: what it does, what
it's allowed to touch, what it costs. Wallets, keystores, ERC-8004/8183, session
keys, x402, calldata and gas must be expressible within those three or hidden.

**Nothing renders that isn't a `Fact`.** Every displayed value carries its plain
rendering, its detail, its proof, its freshness and its source. That makes retail
legibility an architectural property, and gives honest simulated-vs-real
labelling for free.

**Diagnose, don't ask.** No blank intent box. Read the wallet and report what's
wrong, then match agents to findings.

**Test run = hire, on a fork.** Not a `propose` interface agents must implement —
a real session key pointed at a forked node. Any agent gets one, the preview is
predictive because it's the same code path, and "your limit would have blocked
that" is literally true.

**Scenarios.** Most agents correctly do nothing most of the time. "See what it
would do if BNB drops 20%" is what removes the dependency on track record.

## Layout

```
apps/
  web/          Next.js marketplace (routes mirror the IA one-question-per-surface)
  indexer/      BSC indexer — protocol-first, then intersect with agent operators
  testrun/      warm fork pool, scenario engine, capture + decode
packages/
  core/         domain types: Outcome, Fact, Finding, AgentProfile, TestRun
  adapters/     protocol adapters — written once, used four times
  db/           schema + client
  permissions/  session keys: plain sentence <-> allowlist + cap + expiry
agents/         the four BNB Agent Studio agents (Python)
docs/           plan, architecture, specs
```

`packages/adapters` is the reason the scope is affordable: each protocol is
integrated once and serves the wallet scan, the scan's diagnosis, test-run
decoding, behavioural classification, and agent metrics. **If we slip, cut
protocol count — never an adapter's responsibilities.**

## Setup

```bash
pnpm install
cp .env.example .env   # BSC_RPC_URL is required and must be a paid endpoint
pnpm dev
```

Foundry is needed for the fork pool and is not yet installed:

```bash
curl -L https://foundry.paradigm.xyz | bash && foundryup
```

## Build order

1. Deploy the four agents to BSC mainnet — **starts before everything else**,
   because a track record cannot be created retroactively
2. Indexer → `AgentProfile`
3. Normalize + classify (behaviour-first, rule-based, no LLM in the path)
4. Explain layer → `Fact` objects
5. The four surfaces, rendering only Facts
6. Test run (warm pool)
7. Permissions + dashboard
8. Real-time feed

## Non-negotiables

- Browsing requires no wallet. Connect appears only at hire.
- A demo wallet with seeded positions — the full scan → try → hire narrative for
  someone who will never connect anything.
- Featured slots never render empty; they degrade through a fallback ladder so
  the four-across structure survives a quiet day during judging.
- Simulated facts are never mixed into realized track record.
- Status is never encoded in colour alone.
