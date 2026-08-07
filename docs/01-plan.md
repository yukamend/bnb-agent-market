# Plan

**Window:** 5 Aug – 9 Sep 2026. **Prize:** $30k + adoption as the BNB Agent
Studio marketplace. Timeline has a **Phase 2 after a public top-3 shortlist** —
don't burn out at submission; keep the system live and accumulating usage.

## Judging criteria (main track)
- **Functionality** — "land, find an agent by category, understand what it does,
  activate it, with minimal friction"
- **Data Quality** — "real-time, accurate data that goes beyond basic counts"
- **Agent Diversity** — "all four categories surfaced with equal depth"

## Priorities
**P0** four agents live on BSC · indexer · four surfaces · working activation
(session key mint → real tx → revoke) · public URL, no login wall
**P1** readiness scoring · liveness · x402 · scan · Agent Advantage Report
**P2** compare view · ERC-8183 escrow hiring · collections · agent-to-agent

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
