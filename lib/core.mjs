export const MINTS = {
  SOL: "So11111111111111111111111111111111111111112",
  USDC: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  USDT: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
};

const LABELS = new Map([
  [MINTS.SOL, "SOL"],
  [MINTS.USDC, "USDC"],
  [MINTS.USDT, "USDT"],
  ["DezXAZ8z7PnrnRJjz3wXBoRgixCa6tXjW8cX4TAb1pPB", "BONK"],
  ["JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", "JUP"],
  ["EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzL93T8aY6W9v", "WIF"],
]);

export function shortAddress(value, size = 5) {
  if (!value || value.length <= size * 2 + 1) return value || "";
  return `${value.slice(0, size)}…${value.slice(-size)}`;
}

export function tokenLabel(mint) {
  return LABELS.get(mint) || shortAddress(mint, 4);
}

function balanceMap(rows = [], owner) {
  const balances = new Map();
  for (const row of rows) {
    if (row.owner !== owner) continue;
    const current = balances.get(row.mint) || 0;
    balances.set(row.mint, current + Number(row.uiTokenAmount?.uiAmountString || 0));
  }
  return balances;
}

export function reconstructDeltas(transaction, ownerOverride = null) {
  if (!transaction?.transaction?.message || !transaction?.meta) {
    throw new Error("Transaction metadata is unavailable.");
  }

  const accountKeys = transaction.transaction.message.accountKeys || [];
  const signerIndex = ownerOverride
    ? accountKeys.findIndex((key) => key.pubkey === ownerOverride)
    : accountKeys.findIndex((key) => key.signer);
  if (signerIndex < 0) throw new Error("No transaction signer was found.");

  const signer = ownerOverride || accountKeys[signerIndex].pubkey;
  const before = balanceMap(transaction.meta.preTokenBalances, signer);
  const after = balanceMap(transaction.meta.postTokenBalances, signer);
  const mints = new Set([...before.keys(), ...after.keys()]);
  const deltas = [];

  for (const mint of mints) {
    const amount = (after.get(mint) || 0) - (before.get(mint) || 0);
    if (Math.abs(amount) > 1e-12) {
      deltas.push({ mint, symbol: tokenLabel(mint), amount, source: "spl-token" });
    }
  }

  const preLamports = Number(transaction.meta.preBalances?.[signerIndex] || 0);
  const postLamports = Number(transaction.meta.postBalances?.[signerIndex] || 0);
  const feeLamports = Number(transaction.meta.fee || 0);
  const nativeDelta = (postLamports - preLamports + feeLamports) / 1e9;
  const wrappedSol = deltas.find((item) => item.mint === MINTS.SOL);

  // Native SOL is only added when it represents more than account rent noise and
  // wrapped SOL was not already observed for the signer.
  if (!wrappedSol && Math.abs(nativeDelta) > 0.003) {
    deltas.push({ mint: MINTS.SOL, symbol: "SOL", amount: nativeDelta, source: "native" });
  }

  return { signer, signerIndex, deltas };
}

export function pickTrade(deltas, prices) {
  const enriched = deltas.map((delta) => {
    const priceInfo = prices[delta.mint] || {};
    const price = priceInfo.price ?? null;
    return {
      ...delta,
      price,
      observedAt: priceInfo.observedAt ?? null,
      distanceMs: priceInfo.distanceMs ?? null,
      usdValue: price == null ? null : Math.abs(delta.amount * price),
    };
  });
  const rank = (items) => [...items].sort((a, b) => {
    const aRank = a.usdValue ?? Math.abs(a.amount);
    const bRank = b.usdValue ?? Math.abs(b.amount);
    return bRank - aRank;
  });
  const input = rank(enriched.filter((item) => item.amount < 0))[0];
  const output = rank(enriched.filter((item) => item.amount > 0))[0];
  if (!input || !output) {
    throw new Error("FillScope could not isolate both sides of a swap for the signer.");
  }
  return { input, output, all: enriched };
}

export function scoreExecution(input, output) {
  if (!input.price || !output.price) {
    return {
      grade: "—",
      label: "Price coverage incomplete",
      tone: "unknown",
      slippagePct: null,
      costUsd: null,
    };
  }
  const inputUsd = Math.abs(input.amount) * input.price;
  const outputUsd = Math.abs(output.amount) * output.price;
  const costUsd = inputUsd - outputUsd;
  const slippagePct = inputUsd ? (costUsd / inputUsd) * 100 : null;
  const absolute = Math.abs(slippagePct || 0);
  if (absolute <= 0.25) return { grade: "A", label: "Tight execution", tone: "good", slippagePct, costUsd };
  if (absolute <= 1) return { grade: "B", label: "Acceptable execution", tone: "fair", slippagePct, costUsd };
  if (absolute <= 3) return { grade: "C", label: "Material price impact", tone: "warn", slippagePct, costUsd };
  return { grade: "D", label: "High execution cost", tone: "bad", slippagePct, costUsd };
}
