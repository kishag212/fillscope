# FillScope

FillScope audits the execution quality of completed Solana swaps. Paste one transaction signature for a fill-level report, or a wallet address to screen recent activity and measure cumulative execution leakage across detected swaps.

Built from December 3, 2026 for the **Long Tail: Trading & Financial Markets with Coingecko Data** track.

- Live app: <https://fillscope-six.vercel.app>
- Interactive signed-report proof: <https://fillscope-six.vercel.app/?sample=swap>
- Public source: <https://github.com/kishag212/fillscope>
- 2:44 demo: <https://youtu.be/NcX316kBN1I>
- Build post: <https://x.com/kishag212/status/2129100827541586089>

Submitted to the [Long Tail: Trading & Financial Markets with Coingecko Data](https://superteam.fun/earn/listing/long-tail-trading-and-financial-markets-with-coingecko-data) track on December 7, 2026.

## Judge path

1. Open the live app.
2. Click **Load verified sample** to inspect a reconstructed USDC → USDT fill.
3. Switch to **Wallet report** and click **Load sample wallet**.
4. Review the cumulative gap, price coverage, fees, grade, and per-fill Solscan evidence.
5. Paste another finalized Solana signature or wallet address to test the live pipeline.

## Product proof

### Single-swap audit

![FillScope single-swap execution report](screenshots/single-swap.jpg)

### Wallet execution report

![FillScope wallet execution report](screenshots/wallet-report.jpg)

### Signed evidence export

![FillScope signed execution-report export](screenshots/signed-report-proof.png)

## Why it exists

Wallets show that a swap succeeded. They rarely show whether the result was fair. A trader may lose value to route selection, pool fees, price impact, stale quotes, or thin liquidity without seeing those costs summarized anywhere.

FillScope makes both one fill and a recent wallet history auditable:

1. Reads the finalized transaction with Solana `getTransaction` using `jsonParsed` encoding.
2. Compares signer-owned pre- and post-token balances to identify the input and output.
3. Fetches the nearest historical USD price for each asset from Coingecko API.
4. Reports the benchmark gap, estimated dollar cost, grade, route, and evidence links.
5. In wallet mode, repeats the process across recent finalized transactions and aggregates only swaps with complete price coverage.

## How Coingecko API is used

Coingecko data is the benchmark layer, not decoration. FillScope calls the historical market-chart range endpoint by Solana token address (or coin ID for native SOL), finds the observation nearest the transaction time, and uses those prices to calculate the expected USD value on each side of the fill.

The result is explicitly attributed in the interface. If Coingecko lacks coverage for either asset, FillScope withholds that fill's grade instead of inventing a price. Wallet aggregates exclude unpriced swaps and disclose the coverage ratio.

## How Solana is used

The product starts with a real Solana mainnet signature. It reads the finalized transaction, signer, slot, fee, logs, native balances, and SPL pre/post balances. The balance evidence determines what the user actually sent and received. Every report links back to the transaction and signer on Solscan.

## Run locally

```bash
npm run dev
```

Open <http://localhost:4173>. The public Coingecko API works without a key at lower rate limits. For higher limits, copy `.env.example` to `.env`, export the variables in your shell, or set them in the deployment environment.

## Test

```bash
npm test
npm run check
```

## Current scope

- Finalized Solana mainnet swaps.
- Signer-owned SPL balance changes and meaningful native SOL changes.
- Historical Coingecko pricing with an explicit observation timestamp.
- Conservative grading: missing price coverage produces no grade.
- Wallet reports over the latest 5–15 finalized transactions.
- Aggregate execution cost, coverage, observation confidence, fees, and fill-by-fill proof.

The benchmark gap can include pool fees, routing, price impact, and data-granularity error. FillScope is an analytical tool, not financial advice or a tax-lot calculator.

## Next

- Add pool-level liquidity and recent-trade context from Coingecko Onchain API.
- Expand wallet history with pagination and date-range controls.
- Separate protocol fees, priority fees, price impact, and benchmark timing.
- Export a signed, shareable execution report for treasury review.

## Signed report exports

Every completed swap or wallet analysis can be exported as a device-signed JSON evidence package. The package includes the full analysis, a SHA-256 digest, an ECDSA P-256 signature, the public verification key, and a stable signer fingerprint. Recipients can upload it at `/verify.html`; verification runs locally and detects any change to the report.

The signature identifies the exporting browser key. It is deliberately not described as a wallet signature, user identity check, or FillScope attestation.
