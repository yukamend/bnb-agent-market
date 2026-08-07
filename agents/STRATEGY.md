# Agent execution architecture

## What the Studio scaffold actually gives us

`bag init` produces an **ERC-8183 seller agent**: it receives a job, quotes a
fixed price, EIP-191 signs the quote, produces a deliverable, submits it, and
settles after the dispute window.

Its entire on-chain write surface is in `app/agent/signing.py`:

```
sign_quote(...)     EIP-191 sign the clamped offer
submit_result(...)  manifest -> upload -> on-chain submit
settle(...)         claim payment after the dispute window
```

And every LLM-facing tool in `app/agent/tools.py` is read-only by design —
quoting the scaffold: *"no on-chain state change, no transferable authority, no
transaction signing... the LLM only produces work text and never moves money or
sets a price."*

## The gap

**There is no DeFi execution path in the scaffold.** No swap, no repay, no
mint/burn of a v3 position. The Studio sells *work products* for $U; our four
agents have to *act on a user's position*.

So the split is:

| Layer | Source |
|---|---|
| ERC-8004 identity, discoverability | Studio |
| ERC-8183 job/quote/settle commerce | Studio |
| Wallet, keystore, LLM, deployment | Studio |
| **DeFi strategy loop + execution** | **ours** |

## How execution works — and why this is the right shape anyway

The agent does **not** spend its own money. It acts on the *user's* position
under a scoped session key granted at hire: call allowlist, spend cap, expiry.

That is exactly the hire model the marketplace is built around, so the agent
side and the marketplace side share one primitive. It also means the test run
works unmodified — same session key, fork RPC instead of mainnet.

**The strategy loop is deterministic Python, not an LLM decision.** The trigger
conditions (health factor floor, tick out of range, grid level crossed, APR
delta) are rules. This is not a limitation we are working around — it is the
correct design, and it gives retail a real safety claim:

> The LLM never signs a trade. It explains what happened; the rules decide.

Keep it that way. The LLM's read-only tools are for producing the explanation
that ends up on the agent's page — not for choosing the action.

## Per-agent triggers

| Agent | Outcome | Trigger (deterministic) | Action |
|---|---|---|---|
| healthguard | protect | health factor < floor | repay / add collateral |
| rangekeeper | liquidity | pool tick outside position range | burn + re-mint range |
| gridrunner | swings | price crosses a grid level | place / fill the opposing order |
| yieldrouter | idle | APR delta > threshold + gas | move supply to the better venue |

## Instrumentation — do this from the first deploy

Emit structured per-action logs from day one. Some metrics cannot be
reconstructed later without replaying price history:

- **gridrunner**: spread captured per fill, gas as % of gross, and *crossings
  the price made vs. fills actually caught* (missed fills are invisible after
  the fact)
- **rangekeeper**: time-in-range is sampled continuously, so it needs a
  heartbeat, not just action events
- **healthguard**: latency from threshold breach to tx landed
- all: gas per action, tx hash, before/after state

These feed `computeMetrics()` in the protocol adapters and the evidence lines on
the featured strip.

## Open decisions

See the deployment note in `docs/01-plan.md` — the Studio's default
`destination = "platform"` is a **48h testnet trial that is auto-reclaimed**,
which conflicts with building a multi-week track record.
