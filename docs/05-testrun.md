# Test run

**A test run is a real hire, executed against a forked chain.** We mint a genuine
session key with genuine caps and point it at a forked BSC node carrying the
user's cloned state. Hire and test differ by one config value: the RPC URL.

Why this beats a cooperative `propose` endpoint:
1. **Zero integration burden** — any agent gets one, including third parties.
2. **Genuinely predictive** — same execution path.
3. **Exercises the real permission system** — "your limit would have blocked
   that" is true, not a second layer of simulation.

## Scenarios — the part that makes it work
Most agents correctly do nothing most of the time. Scenarios remove the
dependency on track record entirely.

| Outcome | Default scenario |
|---|---|
| protect | BNB drops 20% |
| liquidity | price exits your range |
| swings | price swings ±6% over a day |
| idle | deploy current idle balance now |

Oracle override is fine for lending. **Move pool price with a whale swap, not by
writing `slot0`** — writing storage desyncs tick state and the agent reads
garbage.

## Flow
`input (address, no signature) → checkout warm fork + snapshot →
anvil_impersonateAccount → mint fork-scoped session key → apply scenario →
run agent (timeout) → capture txs/traces/state → decode via adapters →
revert snapshot`

## Output
L1 one sentence with the **before/after** — that's the money shot, not the gas:
> "It would repay $840 of your loan, moving you from 'liquidated if BNB drops
> 18%' to 'liquidated if BNB drops 34%'. Cost: about $0.40. Took 6 seconds."

L2 steps + before/after table. L3 decoded calldata, raw txs, trace, fork block.

## Failure modes are signal
| Result | Shown as |
|---|---|
| no_action | "No action needed right now." Offer a scenario. |
| **no_reaction** | "This agent didn't react to a 20% drop." Valuable negative. |
| **blocked** | **"It tried to move $3,000 — your $200 limit would have stopped it."** Best trust demo we have. |
| timeout | partial actions + honest note |
| error | feeds the reliability ranking |

Agents that fail test runs must visibly rank lower — that closes the loop with
the featured strip's selection rule.

## Infrastructure
Warm pool + `evm_snapshot`/`evm_revert`, never cold `--fork-url` per request ·
re-fork every ~2 min · **paid RPC endpoint required**, lazy state fetch will get
you rate-limited into failure during judging · cache per
`(agent, address, scenario, block-bucket)` · rate limit per address/IP.

**Latency: first feedback <2s, complete <10s, and stream the narration**
("Reading your position… Agent is deciding… Simulating…"). A 10s blank wait
reads as broken even when it's fast.

## Honesty & safety
Everything is `source: 'simulated'`, labelled at L1, never mixed into realized
evidence. The agent never touches mainnet and never receives a real key — the
session key exists only on the fork. **No signature, no wallet connection.**

## Advisory variant
x402 API agents advise rather than execute: call the endpoint with position
context, show the response timed and costed. Label **"Advice preview"** vs
**"Action preview"**; never rank the two against each other.

## Scope
**Must:** fork pool, impersonation, session grant, capture/decode for Venus +
Pancake V3, one default scenario per outcome, streamed narration.
**Cut first:** user-defined scenarios, advisory variant, multi-step runs.
**Free byproduct:** the with-agent side of TermiX's Agent Advantage Report.

## Open
Real position (persuasive, personal) vs normalized synthetic (comparable across
agents). Suggested: real on the agent page, synthetic in compare — but that's
two code paths, confirm before building both.
