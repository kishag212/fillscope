const SAMPLE = "bciv6kPHkXFqBWGnWoHvQ4Tcv6gFZXajipE8x7Aty5VSCz4U7F3jK2yaFZvFUDDRWxf2i38r2WRoM8oGHqwUJaK";
const form = document.querySelector("#analyze-form");
const input = document.querySelector("#signature");
const report = document.querySelector("#report");
const status = document.querySelector("#status");
const submit = form.querySelector("button[type=submit]");

const fmt = (value, digits = 4) => new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(value);
const usd = (value) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: Math.abs(value) < 1 ? 4 : 2 }).format(value);
const short = (value, size = 6) => `${value.slice(0, size)}…${value.slice(-size)}`;
const el = (id) => document.querySelector(`#${id}`);

function setStatus(message, tone = "loading") {
  status.hidden = false;
  status.className = `status ${tone}`;
  status.innerHTML = tone === "loading" ? `<i></i><span>${message}</span>` : `<span>${message}</span>`;
}

function render(data) {
  const inputUsd = Math.abs(data.input.amount) * (data.input.price || 0);
  const outputUsd = Math.abs(data.output.amount) * (data.output.price || 0);
  const observation = data.input.observedAt || data.output.observedAt;
  el("pair-title").textContent = `${data.input.symbol} → ${data.output.symbol}`;
  el("transaction-meta").innerHTML = `<a href="https://solscan.io/tx/${data.signature}" target="_blank" rel="noreferrer">${short(data.signature)} ↗</a><span>${new Date(data.blockTime * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC</span>`;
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
  el("observation").textContent = observation ? new Date(observation).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) : "Unavailable";
  el("method-copy").textContent = `${data.methodology.benchmark}. ${data.methodology.caveat}`;

  const gap = data.score.slippagePct;
  const explanation = gap == null
    ? "The on-chain balance changes are verified, but Coingecko did not return historical coverage for both assets. Fill amounts remain auditable; the grade is withheld."
    : gap <= 0
      ? `This fill delivered ${usd(Math.abs(data.score.costUsd))} more value than the nearest Coingecko benchmark. The execution was favorable after routing and pool effects.`
      : `The wallet gave up an estimated ${usd(data.score.costUsd)} versus the nearest Coingecko benchmark. That gap can include DEX fees, routing, price impact, and benchmark timing.`;
  el("verdict").textContent = explanation;
  status.hidden = true;
  report.hidden = false;
  report.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function analyze(signature) {
  report.hidden = true;
  submit.disabled = true;
  setStatus("Reading Solana balances and matching historical market data…");
  try {
    const response = await fetch(`/api/analyze?signature=${encodeURIComponent(signature)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Analysis failed.");
    render(data);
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

document.querySelector("#sample-button").addEventListener("click", () => {
  input.value = SAMPLE;
  analyze(SAMPLE);
});
