# FillScope wallet execution review

**Prepared for:** [Client name]

**Wallet:** [Shortened public address]

**Review period:** [Start]–[End]

**Prepared:** [Date]

## Executive summary

[Three to five sentences explaining what was reviewed, the strongest verified finding, the most important limitation, and the clearest next investigation.]

## Evidence coverage

- Transactions screened: [Count]
- Swaps detected: [Count]
- Swaps with complete historical-price coverage: [Count / percent]
- Routes observed: [Routes]
- Total network fees observed: [SOL]
- Observation confidence: [High / medium / limited, with reason]

## Key findings

1. **[Finding]** — [Evidence, affected transactions, and why it matters.]
2. **[Finding]** — [Evidence, affected transactions, and why it matters.]
3. **[Finding]** — [Evidence, affected transactions, and why it matters.]

## Fill-by-fill evidence

| Time | Pair | Route | Input benchmark | Estimated gap | Grade | Evidence |
| --- | --- | --- | ---: | ---: | --- | --- |
| [UTC] | [Token → Token] | [Route] | [$] | [$ / %] | [Grade] | [Solscan link] |

## Suggested investigations

- [Compare alternative route or aggregator settings on a future transaction.]
- [Investigate recurring timing, liquidity, or price-coverage pattern.]
- [Confirm whether priority fees or protocol-specific costs explain part of the gap.]

These are investigation prompts, not trading instructions or investment recommendations.

## Method and limitations

FillScope reconstructs signer-owned balance changes from finalized Solana transactions and compares the input and output with the nearest available historical market observations. The reported benchmark gap can include DEX fees, routing, price impact, liquidity conditions, and historical-data timing. Missing or coarse price coverage can reduce confidence. This report is analytical information and is not financial, investment, tax, accounting, or legal advice.
