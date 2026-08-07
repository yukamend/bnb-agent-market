# yieldrouter

**Outcome:** `idle` — Routes idle assets to best available APR

Deployed via BNB Agent Studio (`pip install bnbagent-studio`) with an
ERC-8004 identity and ERC-8183 task interface, running on BSC mainnet.

Deploy early and leave running: a track record cannot be created
retroactively, and the test run needs a live agent to exercise.

## Instrumentation
Emit per-action structured logs from day one. Some metrics (missed grid
crossings, spread capture) cannot be reconstructed later without replaying
price history.
