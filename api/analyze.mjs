import { analyzeTransaction, fetchTransaction } from "../lib/services.mjs";

const SIGNATURE_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{64,100}$/;

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(body));
}

export async function analyze(signature) {
  const transaction = await fetchTransaction(signature);
  return analyzeTransaction(signature, transaction);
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
