# FillScope demo script — 2:40 target

## 0:00–0:20 — The problem

**Screen:** FillScope landing page.

“A wallet receipt tells you a Solana swap succeeded. It usually does not tell you whether the execution was fair. FillScope turns one transaction signature into an auditable execution report.”

## 0:20–0:42 — Run the verified sample

**Screen:** Click **Load verified sample**.

“There is no wallet connection and nothing to sign. I’ll load a verified Jupiter transaction. FillScope reads finalized Solana data and matches it to historical Coingecko prices.”

## 0:42–1:20 — Explain the result

**Screen:** Execution report.

“The signer sent 466.190218 USDC and received 466.231747 USDT. FillScope valued both sides using the closest Coingecko observation to the block time. This trade received an A because the realized value was about two cents better than the benchmark. The route, network fee, signer, slot, and exact market-observation time are all visible.”

## 1:20–1:52 — Show the evidence

**Screen:** Open the transaction and signer links, then return.

“The report is designed for verification. The transaction and account link directly to Solscan. The benchmark names Coingecko as the source, and the methodology explains that the gap can include routing, pool fees, price impact, and data granularity. If either asset has no price coverage, FillScope withholds the grade.”

## 1:52–2:24 — Show the architecture

**Screen:** Repository README and core files.

“Under the hood, the API calls Solana `getTransaction` with parsed output, compares signer-owned pre- and post-token balances, and identifies the largest value leaving and entering the wallet. It then queries Coingecko's historical market-chart endpoint by Solana token address and computes the benchmark difference. Tests cover balance reconstruction, trade isolation, timestamp preservation, and grading.”

## 2:24–2:40 — Close

**Screen:** Return to the report.

“FillScope makes execution leakage visible with one signature. The next step is a wallet-level report that totals hidden execution cost across every swap, giving traders and treasuries a continuous quality-control layer.”
