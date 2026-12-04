# FillScope demo script — 2:55 target

## 0:00–0:20 — The problem

**Screen:** FillScope landing page.

“A wallet receipt tells you a Solana swap succeeded. It usually does not tell you whether the execution was fair—or how much execution leakage accumulated across your wallet. FillScope measures both.”

## 0:20–0:42 — Run the verified sample

**Screen:** Click **Load verified sample**.

“There is no wallet connection and nothing to sign. I’ll load a verified Jupiter transaction. FillScope reads finalized Solana data and matches it to historical Coingecko prices.”

## 0:42–1:20 — Explain the result

**Screen:** Execution report.

“The signer sent 466.190218 USDC and received 466.231747 USDT. FillScope valued both sides using the closest Coingecko observation to the block time. This trade received an A because the realized value was about two cents better than the benchmark. The route, network fee, signer, slot, and exact market-observation time are all visible.”

## 1:20–1:58 — Show the wallet report

**Screen:** Select **Wallet report**, then **Load sample wallet**.

“The same engine can screen recent wallet activity. FillScope isolates two-sided swaps, prices each fill independently, and totals only the swaps with complete market coverage. Here it found two Jupiter swaps, priced both, and calculated the cumulative benchmark gap, aggregate grade, fees, and observation confidence.”

## 1:58–2:25 — Show the evidence

**Screen:** Open the transaction and signer links, then return.

“The report is designed for verification. The transaction and account link directly to Solscan. The benchmark names Coingecko as the source, and the methodology explains that the gap can include routing, pool fees, price impact, and data granularity. If either asset has no price coverage, FillScope withholds the grade.”

## 2:25–2:45 — Show the architecture

**Screen:** Repository README and core files.

“The API calls Solana `getTransaction`, compares signer-owned pre- and post-token balances, then queries Coingecko's historical market-chart endpoint by token address. Tests cover reconstruction, trade isolation, timestamp preservation, grading, and wallet aggregation.”

## 2:45–2:55 — Close

**Screen:** Return to the report.

“FillScope makes execution leakage visible from one fill to a whole wallet—an evidence-first quality-control layer for Solana traders and treasuries.”
