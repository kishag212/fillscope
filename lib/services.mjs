import { MINTS, pickTrade, reconstructDeltas, scoreExecution } from "./core.mjs";

const RPC_URLS = () => {
  const configured = String(process.env.SOLANA_RPC_URL || "")
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean);
  return [...new Set([
    ...configured,
    "https://moltnode.ag/solana",
    "https://api.mainnet-beta.solana.com",
  ])];
};

export async function fetchJson(url, options = {}) {
  const { timeoutMs = 15_000, ...fetchOptions } = options;
  const response = await fetch(url, { ...fetchOptions, signal: AbortSignal.timeout(timeoutMs) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload?.status?.error_message || payload?.error || `HTTP ${response.status}`;
    throw new Error(String(detail));
  }
  return payload;
}

export function coingeckoConfig() {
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

export async function rpc(method, params) {
  const request = {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    timeoutMs: 12_000,
  };
  let lastError;
  for (const url of RPC_URLS()) {
    try {
      const payload = await fetchJson(url, request);
      if (payload.error) throw new Error(payload.error.message || "Solana RPC rejected the request.");
      return payload.result;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

export async function fetchSignatures(address, limit = 12) {
  return rpc("getSignaturesForAddress", [address, { limit, commitment: "finalized" }]);
}

export async function fetchTransaction(signature) {
  const result = await rpc("getTransaction", [
    signature,
    { encoding: "jsonParsed", commitment: "finalized", maxSupportedTransactionVersion: 0 },
  ]);
  if (!result) throw new Error("Transaction not found on Solana mainnet.");
  if (result.meta?.err) throw new Error("The transaction failed on-chain and has no completed fill.");
  return result;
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

export async function fetchHistoricalPrice(mint, blockTime) {
  const { base, headers } = coingeckoConfig();
  const from = blockTime - 4_000;
  const to = blockTime + 4_000;
  const path = mint === MINTS.SOL
    ? `/coins/solana/market_chart/range`
    : `/coins/solana/contract/${encodeURIComponent(mint)}/market_chart/range`;
  const url = `${base}${path}?vs_currency=usd&from=${from}&to=${to}&precision=full`;
  try {
    const payload = await fetchJson(url, { headers });
    return nearestPrice(payload.prices, blockTime) || { price: null, observedAt: null, distanceMs: null, error: "No price point in range" };
  } catch (error) {
    return { price: null, observedAt: null, distanceMs: null, error: error.message };
  }
}

export function detectVenue(transaction) {
  const text = (transaction.meta?.logMessages || []).join("\n");
  if (text.includes("JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4")) return "Jupiter v6";
  if (text.includes("whirLbMiicVdio4qvUfM5KAg6Ct5VBN2hZLnzJHrQXQ")) return "Orca Whirlpool";
  if (text.includes("675kPX9MHTjS2zt1qfr1NYHuzeMEjEHFgTNq1XJRgup")) return "Raydium AMM";
  return "Solana DEX route";
}

export async function analyzeTransaction(signature, transaction, ownerOverride = null) {
  const { signer, deltas } = reconstructDeltas(transaction, ownerOverride);
  if (!deltas.some((item) => item.amount < 0) || !deltas.some((item) => item.amount > 0)) {
    throw new Error("No two-sided swap was found for this wallet.");
  }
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
