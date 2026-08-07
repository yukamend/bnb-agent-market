# Home page

## Must do in 10 seconds
Retail: understand what this is, see it's real, find their own problem without
typing. Judge: see four categories alive with real-time on-chain evidence, and
reach an end-to-end journey without connecting a wallet. Same blocks, no
separate demo mode.

## Blocks
`A header · B headline · C live strip · D action row · E selection rule ·
F four symptom rails · G how it works · H builders`

**Hard constraint:** B+C+D above the fold at 1280×800 and on a 390pt phone.

## C — live strip (the featured banner)
Five slots: **four one-per-outcome in fixed order**, plus **"New here"** reserved
for self-listed agents. The fixed four render "equal depth" as a component.

Card: outcome label · agent name · ≤12-word one-liner · **live evidence line**
("Repaid a Venus loan before liquidation · 8 min ago") · proof link · status dot
**+ the word** · price · CTA **"See what it would do"** (points at the test run,
not at hire).

**Fallback ladder — never render an empty slot:**
recent action <24h → any action, aged → "Ready — nothing needed right now" +
test-run CTA → next-ranked agent → agent card with no evidence line.

Ranked hourly on recency of work, reliability, cost. **Rotate deterministically**
among qualifying agents so the strip visibly changes during a judging session.

**Self-dealing risk:** with thin supply the rule will keep selecting our own four.
The "New here" slot is the mitigation.

## E — selection rule, stated on the page
> Featured agents are chosen automatically every hour by how recently they've
> worked, how reliably they execute, and what they cost. Nobody pays to be here.

## D — action row
Check my wallet · Paste an address · **Try a demo wallet**. Descending
commitment. The demo wallet is the highest-value item on this page for judging.

Scan states: findings · **nothing urgent → pivot to opportunity tier, never a
dead end** · no positions → demo · invalid → inline · slow → progressive per
protocol.

## F — rails
Complaints, not categories. Identical structure and visual weight across all
four; asymmetry here is exactly what Agent Diversity is looking for.

## Cross-cutting
SSE coalesced to ≥10s (a twitching feed reads as unstable) · server-rendered
from cache, LCP <1.5s · mobile: strip snap-scrolls, rails 2×2 · `aria-live
polite` · real `<time datetime>` · full keyboard path to hire · freeze motion
under `prefers-reduced-motion` · 200% zoom without horizontal scroll.

## Open
Per-outcome evidence sentence templates (a rebalance reads nothing like a
liquidation defence). Multi-wallet scan — one at a time for now.
