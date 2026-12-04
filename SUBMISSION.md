# Long Tail submission copy

## Project name

FillScope

## Track

Trading & Financial Markets

## One-liner

Paste a Solana swap signature and see what the fill really cost against Coingecko's historical market benchmark.

## Description

FillScope is an execution-quality report for Solana traders and treasuries. Wallets show that a swap succeeded, but they rarely explain whether the realized price was fair. FillScope starts with a finalized transaction signature, reconstructs the signer's token balance changes, matches both assets to Coingecko market data at the time of the swap, and translates the difference into an estimated dollar cost and an easy-to-read grade.

Every report is evidence-first. It links to the transaction and signer on Solscan, identifies the route when possible, shows the exact observation timestamp, and withholds the grade when Coingecko lacks price coverage. It does not invent prices or claim that every benchmark difference is slippage; the interface explains that the gap can include pool fees, routing, price impact, and historical-data granularity.

## What problem it solves

Execution leakage is difficult to see after a swap. A trader or treasury reviewer must manually reconstruct balance changes, find contemporaneous market prices, and calculate the value difference. FillScope turns that investigation into a single read-only lookup that can be shared with a reviewer.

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
- Automated tests for balance reconstruction, trade isolation, timestamp preservation, and grading.

## Links

- Live app: https://fillscope-six.vercel.app
- Source: https://github.com/kishag212/fillscope
- Sample transaction: https://solscan.io/tx/bciv6kPHkXFqBWGnWoHvQ4Tcv6gFZXajipE8x7Aty5VSCz4U7F3jK2yaFZvFUDDRWxf2i38r2WRoM8oGHqwUJaK

## Judge path

1. Open the live app.
2. Click **Load verified sample**.
3. Review the reconstructed USDC → USDT swap, benchmark values, grade, route, and evidence trail.
4. Paste another finalized Solana swap signature to test the live pipeline.
