import test from "node:test";
import assert from "node:assert/strict";
import { MINTS, pickTrade, reconstructDeltas, scoreExecution } from "../lib/core.mjs";
import { summarize } from "../api/wallet.mjs";
import { buildEvidenceReport, createSignedPackage, verifySignedPackage } from "../public/report.js";

const OWNER = "a1Xnxu7n1Rmeph9KP4Q1Cx7o8EPUN16fwPZHQ8ncVLa";
const row = (accountIndex, mint, owner, amount) => ({ accountIndex, mint, owner, uiTokenAmount: { uiAmountString: String(amount) } });

test("reconstructs signer-owned SPL balance deltas", () => {
  const transaction = {
    transaction: { message: { accountKeys: [{ pubkey: OWNER, signer: true }] } },
    meta: {
      fee: 5000,
      preBalances: [1_000_000_000],
      postBalances: [999_995_000],
      preTokenBalances: [row(1, MINTS.USDC, OWNER, 500), row(2, MINTS.USDT, OWNER, 0)],
      postTokenBalances: [row(1, MINTS.USDC, OWNER, 100), row(2, MINTS.USDT, OWNER, 399.5)],
    },
  };
  const result = reconstructDeltas(transaction);
  assert.equal(result.signer, OWNER);
  assert.deepEqual(result.deltas.map(({ symbol, amount }) => ({ symbol, amount })), [
    { symbol: "USDC", amount: -400 },
    { symbol: "USDT", amount: 399.5 },
  ]);
});

test("picks the highest-value input and output", () => {
  const result = pickTrade([
    { mint: MINTS.USDC, symbol: "USDC", amount: -500 },
    { mint: MINTS.USDT, symbol: "USDT", amount: 498 },
    { mint: "dust", symbol: "dust", amount: 2 },
  ], {
    [MINTS.USDC]: { price: 1 },
    [MINTS.USDT]: { price: 1 },
    dust: { price: 0.0001 },
  });
  assert.equal(result.input.symbol, "USDC");
  assert.equal(result.output.symbol, "USDT");
});

test("preserves benchmark observation timestamps", () => {
  const observedAt = 1_774_468_800_000;
  const result = pickTrade([
    { mint: MINTS.USDC, symbol: "USDC", amount: -10 },
    { mint: MINTS.USDT, symbol: "USDT", amount: 9.99 },
  ], {
    [MINTS.USDC]: { price: 1, observedAt, distanceMs: 500 },
    [MINTS.USDT]: { price: 1, observedAt, distanceMs: 500 },
  });
  assert.equal(result.input.observedAt, observedAt);
  assert.equal(result.output.distanceMs, 500);
});

test("grades a tight fill", () => {
  const result = scoreExecution({ amount: -500, price: 1 }, { amount: 499.5, price: 1 });
  assert.equal(result.grade, "A");
  assert.equal(result.costUsd, 0.5);
});

test("aggregates wallet execution without counting unpriced swaps", () => {
  const priced = {
    signature: "a",
    blockTime: 100,
    feeSol: 0.00001,
    input: { amount: -100, price: 1 },
    output: { amount: 99, price: 1 },
    score: { costUsd: 1 },
  };
  const unpriced = {
    signature: "b",
    blockTime: 200,
    feeSol: 0.00002,
    input: { amount: -5, price: null },
    output: { amount: 6, price: null },
    score: { costUsd: null },
  };
  const result = summarize(OWNER, [{}, {}, {}], [priced, unpriced]);
  assert.equal(result.scannedCount, 3);
  assert.equal(result.swapCount, 2);
  assert.equal(result.pricedCount, 1);
  assert.equal(result.score.grade, "B");
  assert.equal(result.score.costUsd, 1);
});

test("builds a versioned evidence report", () => {
  const report = buildEvidenceReport("swap", { signature: "abc", score: { grade: "A" } }, "2026-12-15T12:00:00.000Z");
  assert.equal(report.schema, "fillscope.execution-report.v1");
  assert.equal(report.subject, "abc");
  assert.equal(report.generatedAt, "2026-12-15T12:00:00.000Z");
});

test("signs, verifies, and detects changes to an evidence report", async () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  const signed = await createSignedPackage(
    "swap",
    { signature: "abc", score: { grade: "A", costUsd: 0.25 } },
    { storage, generatedAt: "2026-12-15T12:00:00.000Z" },
  );
  const verified = await verifySignedPackage(signed);
  assert.equal(verified.valid, true);
  assert.equal(verified.fingerprint, signed.integrity.signerFingerprint);

  signed.report.analysis.score.grade = "D";
  const tampered = await verifySignedPackage(signed);
  assert.equal(tampered.valid, false);
  assert.match(tampered.reason, /digest/);
});
