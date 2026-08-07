# Home page

## Its one job
Get someone to a test run.

The product's claim is that you cannot judge an agent by track record, because
nobody has one. So you watch one work on your own position instead. Everything
that doesn't move a visitor toward that is clutter.

## Blocks
```
1 what this is        headline + the leash promise
2 what it looks like  the four agents, working — proof AND explanation
3 what you do         one input (address / demo)
4 how it works        three steps
```
Proof precedes the ask: the agent row earns the click.

## The agent row
Four cards, one per outcome, fixed order. **This is the only agent browse on the
page** — at this supply level a featured-one-per-category row *is* the category
listing, and a separate rails section said the same thing twice.

It also renders "all four categories surfaced with equal depth" structurally, so
a judge sees the criterion satisfied before clicking anything.

Card carries five things and no more:
`outcome · name · what it just did · price · one action`

- No description line — the outcome label already says what the agent does.
- **Status appears only when it is NOT the happy path.** A card reading "8 min
  ago" is self-evidently alive; an "Active" badge on every healthy card is noise
  that makes the broken case harder to spot. When shown, it is a word plus an
  icon, never colour alone.
- CTA is "See what it would do" — points at the test run, not at hire.

### Fallback ladder (`lib/featured.ts`)
Never renders an empty slot; the four-across structure survives a quiet day:
`recent <24h → any action, aged → "Ready — nothing needed yet" → next-ranked
agent → "No agent yet, list yours"`. Deterministic hourly rotation among agents
of equal standing.

## Cut, and why
| Cut | Reason |
|---|---|
| Symptom rails | Duplicated the agent row |
| "New here" fifth slot | Mitigation for a problem we don't have — zero third-party agents |
| Featuring-rule paragraph | Answers an unraised objection; moved to footer |
| Card descriptions | Same sentence as the outcome label |
| "Active" badge | Redundant with a fresh timestamp |

Bring the rails and the fifth slot back when supply justifies them — roughly
once a category holds more agents than one row can show, or once third parties
list.

## Constraints that still hold
Browsing needs no wallet; connect appears only at hire · the demo wallet is the
highest-value element for judging · server-rendered from cache, never a live RPC
call to paint · `aria-live="polite"` · real `<time datetime>` · no horizontal
scroll at 375px or 200% zoom · motion off under `prefers-reduced-motion`.

## Not built yet
The agent page (`/a/[agent]`), the scan endpoint, and hire. The header links to
`/list` and `/#how-h` only — every other route is still a stub.
