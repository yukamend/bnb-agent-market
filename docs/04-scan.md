# Position scan

We scan **one BSC address** against a fixed protocol list, and every finding
must map to an Outcome. A finding with no agent behind it is noise.

| Outcome | Contracts read | Finding |
|---|---|---|
| protect | Venus Comptroller + vToken borrows; Aave V3 `getUserAccountData`; Lista CDP | "Your Venus loan gets liquidated if BNB drops 18%." |
| liquidity | Pancake V3 `NonfungiblePositionManager` positions vs pool `slot0`; uncollected fees | "$4,200 out of range for 3 days — earning nothing. Plus $61 in fees uncollected." |
| idle | native BNB + major BEP-20 balances vs current supply APRs | "$3,100 USDT sitting idle. Venus is paying 4.2%." |
| swings | — | opportunity tier only, see below |

**The key translation:** health factor 1.4 means nothing to retail; "liquidated
if BNB drops 18%" means everything. Computing that price-drop distance is the
most valuable thing the scanner does.

## Grid asymmetry — don't fake it
Nobody has an "I should be grid trading" condition in their wallet. Two
severities: **at_risk** (first three outcomes only) and **opportunity** (all
four). Grid appears only as opportunity. A fabricated finding poisons trust in
the three real ones — and the opportunity tier is also what stops "nothing
urgent" being a dead end.

## Technical
Multicall3 batching — one or two round trips, not fifty · prices from Chainlink
feeds on BSC rather than an off-chain API · curated ~20-token list, not an
exhaustive sweep · history ("out of range for 3 days") from our own tick-crossing
index.

**Say what we don't cover.** "We checked Venus, PancakeSwap and Lista. We don't
read Alpaca or Radiant yet." Silent gaps read as bugs.

**Privacy.** Read-only, no signature, no transaction. Don't persist the address
without consent; keep it out of URL query strings. Say "we never ask you to sign
anything to check" on the surface.

**Edge cases.** Contract/multisig reads fine, note it · whale wallets capped and
summarized · empty address routes to demo.
