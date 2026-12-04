import { MINTS, pickTrade, reconstructDeltas, scoreExecution } from "../lib/core.mjs";

const SIGNATURE_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{64,100}$/;

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(body));
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(12_000) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload?.status?.error_message || payload?.error || `HTTP ${response.status}`;
    throw new Error(String(detail));
  }
  return payload;
}

function coingeckoConfig() {
  const proKey = process.env.COINGECKO_API_KEY;
  const demoKey = process.env.COINGECKO_DEMO_API_KEY;
  if (proKey) {
    return { base: "https://pro-api.coingecko.com/api/v3", headers: { "x-cg-pro-api-key": proKey } };
  }
  return {
    base: "https://api.coingecko.com/api/v3",
    headers: demoKey ? { "x-cg-demo-api-key": demoKey } : {},
  };
}

async function fetchTransaction(signature) {
  const rpc = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
  const payload = await fetchJson(rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getTransaction",
      params: [signature, { encoding: "jsonParsed", commitment: "finalized", maxSupportedTransactionVersion: 0 }],
    }),
  });
  if (payload.error) throw new Error(payload.error.message || "Solana RPC rejected the request.");
  if (!payload.result) throw new Error("Transaction not found on Solana mainnet.");
  if (payload.result.meta?.err) throw new Error("The transaction failed on-chain and has no completed fill.");
  return payload.result;
}

function nearestPrice(prices, blockTime) {
  if (!Array.isArray(prices) || prices.length === 0) return null;
  const target = blockTime * 1000;
  const point = prices.reduce((best, candidate) => {
    if (!best) return candidate;
    return Math.abs(candidate[0] - target) < Math.abs(best[0] - target) ? candidate : best;
  }, null);
  return { price: Number(point[1]), observedAt: Number(point[0]), distanceMs: Math.abs(point[0] - target) };
}

async function fetchHistoricalPrice(mint, blockTime) {
  const { base, headers } = coingeckoConfig();
  const from = blockTime - 4_000;
  const to = blockTime + 4_000;
  const path = mint === MINTS.SOL
    ? `/coins/solana/market_chart/range`
    : `/coins/solana/contract/${encodeURIComponent(mint)}/market_chart/range`;
  const url = `${base}${path}?vs_currency=usd&from=${from}&to=${to}&precision=full`;
  try {
    const payload = await fetchJson(url, { headers });
    return nearestPrice(payload.prices, blockTime);
  } catch (error) {
    return { price: null, observedAt: null, distanceMs: null, error: error.message };
  }
}

function detectVenue(transaction) {
  const logs = transaction.meta?.logMessages || [];
  const text = logs.join("\n");
  if (text.includes("JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4")) return "Jupiter v6";
  if (text.includes("whirLbMiicVdio4qvUfM5KAg6Ct5VBN2hZLnzJHrQXQ")) return "Orca Whirlpool";
  if (text.includes("675kPX9MHTjS2zt1qfr1NYHuzeMEjEHFgTNq1XJRgup")) return "Raydium AMM";
  return "Solana DEX route";
}

export async function analyze(signature) {
  const transaction = await fetchTransaction(signature);
  const { signer, deltas } = reconstructDeltas(transaction);
  const prices = Object.fromEntries(await Promise.all(
    deltas.map(async ({ mint }) => [mint, await fetchHistoricalPrice(mint, transaction.blockTime)]),
  ));
  const trade = pickTrade(deltas, prices);
  const score = scoreExecution(trade.input, trade.output);
  return {
    signature,
    signer,
    blockTime: transaction.blockTime,
    slot: transaction.slot,
    feeSol: Number(transaction.meta.fee || 0) / 1e9,
    venue: detectVenue(transaction),
    input: trade.input,
    output: trade.output,
    deltas: trade.all,
    score,
    methodology: {
      benchmark: "Nearest Coingecko USD observation within an ±4,000 second window",
      attribution: "Market data provided by Coingecko API",
      caveat: "Benchmark cost can include pool fees, routing, price impact and time-granularity error; it is not a tax-lot calculation.",
    },
  };
}

export default async function handler(req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "Use GET /api/analyze?signature=…" });
  const signature = String(req.query?.signature || new URL(req.url, "http://localhost").searchParams.get("signature") || "").trim();
  if (!SIGNATURE_PATTERN.test(signature)) return send(res, 400, { error: "Enter a valid base58 Solana transaction signature." });
  try {
    return send(res, 200, await analyze(signature));
  } catch (error) {
    return send(res, 422, { error: error.message || "The transaction could not be analyzed." });
  }
}
