import { verifySignedPackage } from "./report.js";

const input = document.querySelector("#report-file");
const result = document.querySelector("#verification-result");

input.addEventListener("change", async () => {
  const file = input.files?.[0];
  if (!file) return;
  result.hidden = false;
  result.className = "verification-result loading";
  result.innerHTML = "<strong>Checking report…</strong><span>Recomputing its digest and signature.</span>";
  try {
    const packageValue = JSON.parse(await file.text());
    const verdict = await verifySignedPackage(packageValue);
    result.className = `verification-result ${verdict.valid ? "verified" : "invalid"}`;
    result.innerHTML = verdict.valid
      ? `<strong>Verified</strong><span>${verdict.reason} Signer fingerprint: <code>${verdict.fingerprint}</code></span>`
      : `<strong>Not verified</strong><span>${verdict.reason}</span>`;
  } catch {
    result.className = "verification-result invalid";
    result.innerHTML = "<strong>Not verified</strong><span>This file is not valid JSON.</span>";
  }
});
