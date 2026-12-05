# X launch post

I built FillScope for the CoinGecko × Superteam Long Tail hackathon.

Solana explorers tell you a swap succeeded. FillScope tells you whether the execution was fair.

Paste a transaction signature—or a wallet—and get:

• realized input/output from onchain balance changes  
• the historical CoinGecko benchmark at block time  
• estimated execution gap and grade  
• cumulative wallet leakage, coverage, and fees  
• fill-by-fill Solscan proof

It is read-only: no wallet connection and nothing to sign. If price coverage is missing, FillScope withholds the grade instead of inventing a result.

Live: https://fillscope-six.vercel.app  
Code: https://github.com/kishag212/fillscope

#Solana #BuildInPublic

## Suggested media order

1. `screenshots/single-swap.jpg`
2. `screenshots/wallet-report.jpg`

## Short version

I built FillScope for the CoinGecko × Superteam Long Tail hackathon: a read-only Solana execution auditor that compares real wallet balance changes with historical CoinGecko benchmarks.

Audit one swap or a recent wallet history, then verify every fill on Solscan.

Live: https://fillscope-six.vercel.app  
Code: https://github.com/kishag212/fillscope

#Solana #BuildInPublic
