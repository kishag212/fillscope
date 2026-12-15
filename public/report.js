export const REPORT_SCHEMA = "fillscope.execution-report.v1";
const KEY_STORAGE = "fillscope-report-signing-key-v1";

function sorted(value) {
  if (Array.isArray(value)) return value.map(sorted);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sorted(value[key])]));
  }
  return value;
}

export function canonicalize(value) {
  return JSON.stringify(sorted(value));
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function base64UrlToBytes(value) {
  const padded = value.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function digest(value, cryptoApi) {
  const bytes = new TextEncoder().encode(value);
  return bytesToBase64Url(await cryptoApi.subtle.digest("SHA-256", bytes));
}

export function buildEvidenceReport(kind, analysis, generatedAt = new Date().toISOString()) {
  if (!['swap', 'wallet'].includes(kind)) throw new Error("Unsupported report type.");
  if (!analysis || (kind === "swap" ? !analysis.signature : !analysis.wallet)) {
    throw new Error("The analysis is missing its primary evidence identifier.");
  }
  return {
    schema: REPORT_SCHEMA,
    kind,
    generatedAt,
    network: "solana-mainnet",
    subject: kind === "swap" ? analysis.signature : analysis.wallet,
    sources: {
      ledger: "Solana finalized transaction data",
      benchmark: "CoinGecko historical USD market observations",
    },
    analysis,
    disclaimer: "Analytical evidence only. This report is not financial, tax, legal, or investment advice.",
  };
}

async function getOrCreateDeviceKey(storage, cryptoApi) {
  const saved = storage?.getItem(KEY_STORAGE);
  if (saved) {
    try {
      const jwk = JSON.parse(saved);
      return await cryptoApi.subtle.importKey(
        "jwk",
        jwk,
        { name: "ECDSA", namedCurve: "P-256" },
        true,
        ["sign"],
      );
    } catch {
      storage?.removeItem(KEY_STORAGE);
    }
  }
  const pair = await cryptoApi.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const privateJwk = await cryptoApi.subtle.exportKey("jwk", pair.privateKey);
  storage?.setItem(KEY_STORAGE, JSON.stringify(privateJwk));
  return pair.privateKey;
}

export async function createSignedPackage(kind, analysis, options = {}) {
  const cryptoApi = options.cryptoApi || globalThis.crypto;
  const storage = options.storage === undefined ? globalThis.localStorage : options.storage;
  if (!cryptoApi?.subtle) throw new Error("Secure report signing is unavailable in this browser.");

  const report = buildEvidenceReport(kind, analysis, options.generatedAt);
  const payload = canonicalize(report);
  const privateKey = await getOrCreateDeviceKey(storage, cryptoApi);
  const privateJwk = await cryptoApi.subtle.exportKey("jwk", privateKey);
  const publicJwk = { kty: privateJwk.kty, crv: privateJwk.crv, x: privateJwk.x, y: privateJwk.y, ext: true };
  const publicIdentity = canonicalize(publicJwk);
  const signature = await cryptoApi.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    new TextEncoder().encode(payload),
  );

  return {
    report,
    integrity: {
      algorithm: "ECDSA-P256-SHA256",
      digest: await digest(payload, cryptoApi),
      signature: bytesToBase64Url(signature),
      publicKey: publicJwk,
      signerFingerprint: (await digest(publicIdentity, cryptoApi)).slice(0, 24),
      assurance: "Device-signed evidence package. The signature detects changes and identifies the exporting browser key; it is not a wallet signature or FillScope attestation.",
    },
  };
}

export async function verifySignedPackage(packageValue, cryptoApi = globalThis.crypto) {
  try {
    if (!cryptoApi?.subtle || packageValue?.report?.schema !== REPORT_SCHEMA) {
      return { valid: false, reason: "Unsupported or malformed FillScope report." };
    }
    const { report, integrity } = packageValue;
    if (integrity?.algorithm !== "ECDSA-P256-SHA256" || !integrity.publicKey || !integrity.signature) {
      return { valid: false, reason: "The integrity block is incomplete." };
    }
    const payload = canonicalize(report);
    const currentDigest = await digest(payload, cryptoApi);
    if (currentDigest !== integrity.digest) {
      return { valid: false, reason: "The report contents do not match the recorded digest." };
    }
    const fingerprint = (await digest(canonicalize(integrity.publicKey), cryptoApi)).slice(0, 24);
    if (fingerprint !== integrity.signerFingerprint) {
      return { valid: false, reason: "The signer fingerprint does not match the public key." };
    }
    const publicKey = await cryptoApi.subtle.importKey(
      "jwk",
      integrity.publicKey,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    const valid = await cryptoApi.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      publicKey,
      base64UrlToBytes(integrity.signature),
      new TextEncoder().encode(payload),
    );
    return valid
      ? { valid: true, reason: "Signature and digest verified.", fingerprint }
      : { valid: false, reason: "The cryptographic signature is invalid." };
  } catch {
    return { valid: false, reason: "The report could not be verified." };
  }
}
