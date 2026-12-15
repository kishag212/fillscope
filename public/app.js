import { createSignedPackage } from "./report.js";

const SAMPLE_SWAP = "bciv6kPHkXFqBWGnWoHvQ4Tcv6gFZXajipE8x7Aty5VSCz4U7F3jK2yaFZvFUDDRWxf2i38r2WRoM8oGHqwUJaK";
const SAMPLE_WALLET = "a1Xnxu7n1Rmeph9KP4Q1Cx7o8EPUN16fwPZHQ8ncVLa";
const form = document.querySelector("#analyze-form");
const input = document.querySelector("#signature");
const report = document.querySelector("#report");
const walletReport = document.querySelector("#wallet-report");
const status = document.querySelector("#status");
const submit = form.querySelector("button[type=submit]");
let mode = "swap";
let latestSwap = null;
let latestWallet = null;

const fmt = (value, digits = 4) => new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(value);
const usd = (value) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: Math.abs(value) < 1 ? 4 : 2 }).format(value);
const short = (value, size = 6) => `${value.slice(0, size)}…${value.slice(-size)}`;
const el = (id) => document.querySelector(`#${id}`);
const utc = (seconds, compact = false) => new Date(seconds * 1000).toLocaleString(undefined, compact
  ? { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }
  : { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

function setStatus(message, tone = "loading") {
  status.hidden = false;
  status.className = `status ${tone}`;
  status.innerHTML = tone === "loading" ? `<i></i><span>${message}</span>` : `<span>${message}</span>`;
}

function hideReports() {
  report.hidden = true;
  walletReport.hidden = true;
}

function setMode(nextMode) {
  mode = nextMode;
  hideReports();
  status.hidden = true;
  document.querySelectorAll(".mode-button").forEach((button) => {
    const active = button.dataset.mode === mode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  const wallet = mode === "wallet";
  el("input-label").textContent = wallet ? "Solana wallet address" : "Transaction signature";
  el("submit-label").textContent = wallet ? "Audit wallet" : "Audit fill";
  el("sample-button").textContent = wallet ? "Load sample wallet" : "Load verified sample";
  input.placeholder = wallet ? "Paste a Solana wallet address…" : "Paste a Solana swap signature…";
  input.value = "";
  el("hero-copy").textContent = wallet
    ? "Paste a Solana wallet address. FillScope screens recent activity, isolates swaps, and totals execution leakage across every fill it can price."
    : "Paste a Solana transaction signature. FillScope reconstructs what left your wallet, what arrived, and the hidden execution gap against the market at that moment.";
}

function renderSwap(data) {
  latestSwap = data;
  const inputUsd = Math.abs(data.input.amount) * (data.input.price || 0);
  const outputUsd = Math.abs(data.output.amount) * (data.output.price || 0);
  const observation = data.input.observedAt || data.output.observedAt;
  el("pair-title").textContent = `${data.input.symbol} → ${data.output.symbol}`;
  el("transaction-meta").innerHTML = `<a href="https://solscan.io/tx/${data.signature}" target="_blank" rel="noreferrer">${short(data.signature)} ↗</a><span>${utc(data.blockTime)} UTC</span>`;
  el("grade").textContent = data.score.grade;
  el("grade-label").textContent = data.score.label;
  el("grade-card").dataset.tone = data.score.tone;
  el("slippage").textContent = data.score.slippagePct == null ? "—" : `${data.score.slippagePct < 0 ? "−" : ""}${fmt(Math.abs(data.score.slippagePct), 3)}%`;
  el("cost").textContent = data.score.costUsd == null ? "Historical price unavailable" : `${usd(Math.abs(data.score.costUsd))} ${data.score.costUsd >= 0 ? "estimated cost" : "better than benchmark"}`;
  el("sent").textContent = `${fmt(Math.abs(data.input.amount), 6)} ${data.input.symbol}`;
  el("sent-value").textContent = data.input.price ? `${usd(inputUsd)} benchmark value` : "No Coingecko price match";
  el("received").textContent = `${fmt(Math.abs(data.output.amount), 6)} ${data.output.symbol}`;
  el("received-value").textContent = data.output.price ? `${usd(outputUsd)} benchmark value` : "No Coingecko price match";
  el("network-fee").textContent = `${fmt(data.feeSol, 7)} SOL`;
  el("route-in").textContent = data.input.symbol;
  el("route-out").textContent = data.output.symbol;
  el("venue").textContent = data.venue;
  el("signer").innerHTML = `<a href="https://solscan.io/account/${data.signer}" target="_blank" rel="noreferrer">${short(data.signer)} ↗</a>`;
  el("slot").textContent = new Intl.NumberFormat("en-US").format(data.slot);
  el("observation").textContent = observation ? utc(observation / 1000) : "Unavailable";
  el("method-copy").textContent = `${data.methodology.benchmark}. ${data.methodology.caveat}`;

  const gap = data.score.slippagePct;
  el("verdict").textContent = gap == null
    ? "The on-chain balance changes are verified, but Coingecko did not return historical coverage for both assets. Fill amounts remain auditable; the grade is withheld."
    : gap <= 0
      ? `This fill delivered ${usd(Math.abs(data.score.costUsd))} more value than the nearest Coingecko benchmark. The execution was favorable after routing and pool effects.`
      : `The wallet gave up an estimated ${usd(data.score.costUsd)} versus the nearest Coingecko benchmark. That gap can include DEX fees, routing, price impact, and benchmark timing.`;
  status.hidden = true;
  report.hidden = false;
  walletReport.hidden = true;
  report.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderWallet(data) {
  latestWallet = data;
  const score = data.score;
  const cost = score.costUsd;
  el("wallet-meta").innerHTML = `<a href="https://solscan.io/account/${data.wallet}" target="_blank" rel="noreferrer">${short(data.wallet)} ↗</a><span>${data.periodStart ? `${utc(data.periodStart, true)}–${utc(data.periodEnd, true)} UTC` : "No dated swaps"}</span>`;
  el("wallet-grade").textContent = score.grade;
  el("wallet-grade-label").textContent = score.label;
  el("wallet-grade-card").dataset.tone = score.tone;
  el("wallet-cost").textContent = cost == null ? "—" : usd(Math.abs(cost));
  el("wallet-gap").textContent = cost == null
    ? "No priced swaps"
    : `${score.slippagePct < 0 ? "−" : ""}${fmt(Math.abs(score.slippagePct), 3)}% · ${cost >= 0 ? "estimated leakage" : "better than benchmark"}`;
  el("wallet-swaps").textContent = String(data.swapCount);
  el("wallet-scanned").textContent = `${data.scannedCount} recent transactions screened`;
  el("wallet-coverage").textContent = `${fmt(data.coveragePct, 0)}%`;
  el("wallet-confidence").textContent = `${data.confidence} observation confidence`;
  el("wallet-fees").textContent = `${fmt(data.totalFeeSol, 6)} SOL`;
  el("wallet-method-copy").textContent = `${data.methodology} Coverage is ${data.pricedCount} of ${data.swapCount} detected swaps; unpriced swaps are excluded from the aggregate grade.`;

  el("wallet-rows").innerHTML = data.swaps.map((swap) => {
    const inputValue = swap.input.price ? Math.abs(swap.input.amount) * swap.input.price : null;
    const rowCost = swap.score.costUsd;
    const gapClass = rowCost != null && rowCost <= 0 ? "gap-good" : "gap-bad";
    return `<tr>
      <td>${utc(swap.blockTime, true)}</td>
      <td>${swap.venue}</td>
      <td><strong>${swap.input.symbol} → ${swap.output.symbol}</strong></td>
      <td>${inputValue == null ? "—" : usd(inputValue)}</td>
      <td class="${gapClass}">${rowCost == null ? "Unpriced" : `${rowCost < 0 ? "−" : "+"}${usd(Math.abs(rowCost))}`}</td>
      <td><span class="grade-pill ${swap.score.tone}">${swap.score.grade}</span></td>
      <td><a class="proof-link" href="https://solscan.io/tx/${swap.signature}" target="_blank" rel="noreferrer">View ↗</a></td>
    </tr>`;
  }).join("");
  status.hidden = true;
  report.hidden = true;
  walletReport.hidden = false;
  walletReport.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function analyze(value) {
  hideReports();
  submit.disabled = true;
  setStatus(mode === "wallet"
    ? "Screening recent Solana activity and benchmarking detected swaps…"
    : "Reading Solana balances and matching historical market data…");
  try {
    const endpoint = mode === "wallet"
      ? `/api/wallet?address=${encodeURIComponent(value)}`
      : `/api/analyze?signature=${encodeURIComponent(value)}`;
    const response = await fetch(endpoint);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Analysis failed.");
    if (mode === "wallet") renderWallet(data); else renderSwap(data);
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    submit.disabled = false;
  }
}

async function loadSample() {
  hideReports();
  submit.disabled = true;
  setStatus("Loading preserved, verified on-chain evidence…");
  try {
    const response = await fetch(mode === "wallet" ? "/sample-wallet.json" : "/sample-swap.json");
    const data = await response.json();
    if (!response.ok) throw new Error("The verified sample could not be loaded.");
    if (mode === "wallet") renderWallet(data); else renderSwap(data);
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    submit.disabled = false;
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  analyze(input.value.trim());
});

document.querySelectorAll(".mode-button").forEach((button) => button.addEventListener("click", () => setMode(button.dataset.mode)));
el("sample-button").addEventListener("click", () => {
  input.value = mode === "wallet" ? SAMPLE_WALLET : SAMPLE_SWAP;
  loadSample();
});

function safeFilename(value) {
  return value.replace(/[^a-z0-9_-]/gi, "-").slice(0, 32);
}

async function exportReport(kind, button) {
  const analysis = kind === "wallet" ? latestWallet : latestSwap;
  if (!analysis) return;
  const original = button.textContent;
  button.disabled = true;
  button.textContent = "Signing report…";
  try {
    const signed = await createSignedPackage(kind, analysis);
    const body = `${JSON.stringify(signed, null, 2)}\n`;
    const url = URL.createObjectURL(new Blob([body], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `fillscope-${kind}-${safeFilename(signed.report.subject)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    const fingerprint = document.querySelector(`#${kind}-fingerprint`);
    fingerprint.textContent = `Signer fingerprint ${signed.integrity.signerFingerprint}`;
    button.textContent = "Signed report exported";
    window.setTimeout(() => { button.textContent = original; }, 2400);
  } catch (error) {
    button.textContent = error instanceof Error ? error.message : "Export failed";
    window.setTimeout(() => { button.textContent = original; }, 3000);
  } finally {
    button.disabled = false;
  }
}

document.querySelectorAll("[data-report-export]").forEach((button) => {
  button.addEventListener("click", () => void exportReport(button.dataset.reportExport, button));
});

const sampleMode = new URLSearchParams(window.location.search).get("sample");
if (sampleMode === "swap" || sampleMode === "wallet") {
  setMode(sampleMode);
  input.value = sampleMode === "wallet" ? SAMPLE_WALLET : SAMPLE_SWAP;
  void loadSample();
}
