import { scoreExecution } from "../lib/core.mjs";
import { analyzeTransaction, fetchSignatures, fetchTransaction } from "../lib/services.mjs";

const ADDRESS_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(body));
}

export function summarize(wallet, signatures, swaps) {
  const priced = swaps.filter((swap) => swap.score.costUsd != null);
  const inputUsd = priced.reduce((sum, swap) => sum + Math.abs(swap.input.amount) * swap.input.price, 0);
  const outputUsd = priced.reduce((sum, swap) => sum + Math.abs(swap.output.amount) * swap.output.price, 0);
  const score = inputUsd > 0
    ? scoreExecution({ amount: -inputUsd, price: 1 }, { amount: outputUsd, price: 1 })
    : { grade: "—", label: "Price coverage incomplete", tone: "unknown", slippagePct: null, costUsd: null };
  const distances = priced.flatMap((swap) => [swap.input.distanceMs, swap.output.distanceMs]).filter(Number.isFinite);
  const worstDistance = distances.length ? Math.max(...distances) : null;
  const confidence = worstDistance == null ? "Incomplete" : worstDistance <= 10 * 60_000 ? "High" : worstDistance <= 60 * 60_000 ? "Moderate" : "Broad";
  return {
    wallet,
    scannedCount: signatures.length,
    swapCount: swaps.length,
    pricedCount: priced.length,
    coveragePct: swaps.length ? (priced.length / swaps.length) * 100 : 0,
    totalInputUsd: inputUsd || null,
    totalOutputUsd: outputUsd || null,
    totalFeeSol: swaps.reduce((sum, swap) => sum + swap.feeSol, 0),
    score,
    confidence,
    periodStart: swaps.length ? Math.min(...swaps.map((swap) => swap.blockTime)) : null,
    periodEnd: swaps.length ? Math.max(...swaps.map((swap) => swap.blockTime)) : null,
    swaps: swaps.sort((a, b) => b.blockTime - a.blockTime),
    methodology: "Recent finalized signatures are screened for two-sided signer balance changes. Each detected swap is benchmarked independently against the nearest Coingecko historical USD observations.",
  };
}

export async function analyzeWallet(wallet, limit = 12) {
  const signatures = (await fetchSignatures(wallet, limit)).filter((item) => !item.err);
  if (!signatures.length) throw new Error("No finalized transactions were found for this wallet.");
  const results = await Promise.allSettled(signatures.map(async ({ signature }) => {
    const transaction = await fetchTransaction(signature);
    return analyzeTransaction(signature, transaction, wallet);
  }));
  const swaps = results.filter((result) => result.status === "fulfilled").map((result) => result.value);
  if (!swaps.length) throw new Error(`No two-sided swaps were found in the latest ${signatures.length} finalized transactions.`);
  return summarize(wallet, signatures, swaps);
}

export default async function handler(req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "Use GET /api/wallet?address=…" });
  const url = new URL(req.url, "http://localhost");
  const wallet = String(req.query?.address || url.searchParams.get("address") || "").trim();
  const requestedLimit = Number(req.query?.limit || url.searchParams.get("limit") || 12);
  const limit = Math.max(5, Math.min(15, Number.isFinite(requestedLimit) ? Math.round(requestedLimit) : 12));
  if (!ADDRESS_PATTERN.test(wallet)) return send(res, 400, { error: "Enter a valid base58 Solana wallet address." });
  try {
    return send(res, 200, await analyzeWallet(wallet, limit));
  } catch (error) {
    return send(res, 422, { error: error.message || "The wallet could not be analyzed." });
  }
}
