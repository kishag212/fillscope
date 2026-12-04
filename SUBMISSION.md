# Long Tail submission copy

## Project name

FillScope

## Track

Trading & Financial Markets

## One-liner

Paste a Solana swap signature and see what the fill really cost against Coingecko's historical market benchmark.

## Description

FillScope is an execution-quality report for Solana traders and treasuries. Wallets show that a swap succeeded, but they rarely explain whether the realized price was fair. FillScope can audit one finalized transaction or screen a wallet's recent activity. It reconstructs signer-owned token changes, isolates two-sided swaps, matches each asset to Coingecko market data at the time of execution, and translates the differences into fill-level and cumulative dollar costs and grades.

Every report is evidence-first. It links to the transaction and signer on Solscan, identifies the route when possible, shows the exact observation timestamp, and withholds the grade when Coingecko lacks price coverage. It does not invent prices or claim that every benchmark difference is slippage; the interface explains that the gap can include pool fees, routing, price impact, and historical-data granularity.

## What problem it solves

Execution leakage is difficult to see after a swap—and almost impossible to monitor across a wallet. A trader or treasury reviewer must manually reconstruct balance changes, find contemporaneous market prices, calculate each value difference, and then total the result. FillScope turns that investigation into a read-only lookup with fill-by-fill evidence and a coverage-aware wallet summary.

## How Coingecko API is used

Coingecko is the core benchmark layer. For each asset reconstructed from the transaction, FillScope calls the historical market-chart range endpoint by Solana token address—or by coin ID for native SOL—and selects the observation nearest the block time. Those prices drive the input value, output value, benchmark gap, dollar-cost estimate, and grade. Missing coverage produces an explicit incomplete result instead of a fabricated price.

## How Solana is used

FillScope reads finalized Solana mainnet transactions through `getTransaction` with `jsonParsed` encoding. It uses the signer, slot, fee, logs, account keys, native balances, and signer-owned SPL pre/post balances to determine what actually left and entered the wallet. It recognizes common DEX routes from transaction logs and links every report back to Solscan.

## What was built during the hackathon

- A responsive execution-audit interface.
- A serverless analysis API with strict signature validation.
- Signer-level SPL and native SOL balance reconstruction.
- Historical Coingecko price matching by token address.
- Benchmark-gap, dollar-cost, and conservative grade calculations.
- Jupiter, Orca, and Raydium route detection.
- Evidence links, source attribution, and methodology disclosure.
- A verified sample transaction for one-click judging.
- Wallet-level screening, cumulative execution leakage, price coverage, observation confidence, and evidence table.
- Automated tests for balance reconstruction, trade isolation, timestamp preservation, grading, and wallet aggregation.

## Links

- Live app: https://fillscope-six.vercel.app
- Source: https://github.com/kishag212/fillscope
- Sample transaction: https://solscan.io/tx/bciv6kPHkXFqBWGnWoHvQ4Tcv6gFZXajipE8x7Aty5VSCz4U7F3jK2yaFZvFUDDRWxf2i38r2WRoM8oGHqwUJaK

## Judge path

1. Open the live app.
2. Click **Load verified sample** and review the reconstructed USDC → USDT fill.
3. Switch to **Wallet report** and click **Load sample wallet**.
4. Review the cumulative gap, coverage, fees, aggregate grade, and per-fill Solscan proof.
5. Paste another finalized Solana signature or wallet address to test the live pipeline.
