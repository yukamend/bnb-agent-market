# Architecture

```
INGEST      BSC indexer (ERC-8004/8183, x402 relayer, protocol events)
            + 8004scan for breadth (not source of truth)
   |
NORMALIZE   -> canonical AgentProfile
& CLASSIFY  -> behaviour-based category assignment
   |
EXPLAIN     -> Fact objects {plain, detail, proof, asOf, source}
   |
   +-- SIMULATE            +-- PERMISSION & EXECUTE
   |   forked BSC              plain sentence <-> allowlist+cap+expiry
   |   warm pool, <10s         Altana Keystore + revoke
   |
PRESENT     Next.js · SSE for liveness and activity
```

## The funnel — why there is no LLM over 245k agents
Invert the query. Don't iterate agents asking "what did this do?" — index the
protocols and intersect their sender set with registered agent operators.

| Stage | Method | Survivors |
|---|---|---|
| 0 registry sync | index rows | ~245,000 |
| 1 behavioural intersection | SQL join against protocol logs | dozens–low hundreds |
| 2 classification | method signature → category lookup | same |
| 3 explanation | deterministic templates | same |
| 4 copy polish | LLM, once, cached, reviewable, optional | ~50–200 ever |

Rule-based classification is also more defensible than "an LLM decided": it's
auditable and it never hallucinates a category.

**Second door.** Legit agents with no on-chain history (new, or off-chain/x402
services) never appear in the intersection. They enter via `/list` and prove
themselves through the liveness probe and the test run.

## Progressive disclosure
- **L1 plain** — a sentence, zero jargon. Default view.
- **L2 specific** — numbers, protocols by name, step detail.
- **L3 proof** — tx hashes, calldata, addresses, token id, raw JSON.

L3 is not optional; judges are engineers and a product with no depth reads as a
mockup. But L1 is the default and L3 is never in the path.

## Language rules (L1)
never an address → "PancakeSwap" · gas → network fee · session key → permission ·
revoke → Stop · health factor → "how close you are to liquidation" · token
amounts → dollars first · block numbers → relative time · deploy/stake/subscribe
→ **hire**
