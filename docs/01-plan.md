# Plan

**Window:** 5 Aug – 9 Sep 2026. **Prize:** $30k + adoption as the BNB Agent
Studio marketplace. Timeline has a **Phase 2 after a public top-3 shortlist** —
don't burn out at submission; keep the system live and accumulating usage.

## Judging criteria (main track)
- **Functionality** — "land, find an agent by category, understand what it does,
  activate it, with minimal friction"
- **Data Quality** — "real-time, accurate data that goes beyond basic counts"
- **Agent Diversity** — "all four categories surfaced with equal depth"

## Scope: the marketplace is the product

The hackathon judges a marketplace, not agents. Effort splits on one line:

> **Agent work that surfaces on the marketplace is in scope. Agent work about
> safely handling real money is not.**

The four agents exist because the registry has almost nothing live in the four
required categories — "health factor" returns 2 results, "grid" returns 6, all
with zero activity, and BNB's own landscape post lists no DeFi agents on BSC.
Four empty categories fails Agent Diversity outright. So the agents must exist
and look credible; they do not need to be good at trading.

**Agents must:** hold an ERC-8004 identity on BSC (pass/fail eligibility) ·
produce a good L1 sentence per category (Data Quality) · execute well enough to
produce decodable calldata **on a fork** (the test run).

**Agents need not:** touch mainnet capital · be profitable · handle execution
edge cases · have precise amount maths. The test run runs on a forked chain, so
the bar is "decodable", not "safe with money".

**Dropped:** mainnet funding, RangeKeeper's mint-tick fix, GridRunner's
Swap-events accuracy, repay-amount precision. The observe fleet keeps running —
it is free, built, and feeds the evidence lines.

Python agent readers are frozen. The indexer and adapters are written in
**TypeScript**; duplication is only dangerous when both copies keep evolving.

## Positioning: we answer BNB's own stated gap

Their AI agent landscape post names the gap directly:

> "application-level demand remains unproven"

Nobody hires these agents. That is exactly what the test run targets — you
cannot judge an agent with no track record, so you watch one work on your own
position instead. This is not a cold-start workaround, it is the answer to the
problem they say they have. Say it in their words in the submission.

It also reframes the prize: they are not buying a directory, they are buying
demand generation.

## Priorities
**P0** four agents live on BSC · indexer · four surfaces · working activation
(session key mint → real tx → revoke) · public URL, no login wall
**P1** readiness scoring · liveness · x402 · scan · Agent Advantage Report ·
**BAS attestations** (BNB's own trust infra, fills AgentProvenance.attestations,
GraphQL API — marketplace-side, so it survives the agent scope cut)
**P2** compare view · ERC-8183 escrow hiring · collections · agent-to-agent ·
**BAP-578** (BNB's native Non-Fungible Agent standard). Those agents won't be
rebalancers, so it does nothing for Agent Diversity — but keep a second registry
source a config entry rather than a rewrite, and say so.

## Bounty stacking — one build, four prizes
| Prize | What qualifies |
|---|---|
| Main $30k | the marketplace |
| Altana 50k XP | activation flow = their checklist verbatim (allowlist, cap, expiry, Keystore, revoke) |
| TermiX $6k/$3k/$1k | **Agent Advantage Report is 30% of their score and most teams will skip it.** The test-run harness produces the with-agent side for free. |
| PancakeSwap 1000 CAKE | RangeKeeper is literally the stated ask |

## Positioning — do not get this wrong
AltLayer is a sponsor and "200,000+ agents on BNB Chain" is *their headline
metric*. Never frame the product as exposing a spam-filled registry. The
sybil/clone filtering runs **silently, as ranking** — never as a statistic on
screen. Say "here are the agents ready to work today", show a Verified badge,
never show the denominator. Curation framing, not exposé.

## Risks
| Risk | Mitigation |
|---|---|
| Mainnet capital loss | hard cap ~$500, tight session caps |
| Agent Studio CLI immature | day-1 spike; fall back to bnbagent-sdk + manual ERC-8004 |
| Public RPC rate limits kill the fork pool | paid endpoint, set up in week 1 |
| Judges can't reach the site | uptime monitor, no auth wall, demo wallet |
| Scope creep into a two-sided task market | post-a-task/bid side stays P2 |
