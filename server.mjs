import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import handler from "./api/analyze.mjs";
import walletHandler from "./api/wallet.mjs";

const root = new URL("./public/", import.meta.url).pathname;
const mime = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" };

createServer(async (req, res) => {
  if (req.url.startsWith("/api/analyze")) {
    const url = new URL(req.url, "http://localhost");
    req.query = Object.fromEntries(url.searchParams);
    return handler(req, res);
  }
  if (req.url.startsWith("/api/wallet")) {
    const url = new URL(req.url, "http://localhost");
    req.query = Object.fromEntries(url.searchParams);
    return walletHandler(req, res);
  }
  const requested = new URL(req.url, "http://localhost").pathname;
  const relative = requested === "/" ? "index.html" : normalize(requested).replace(/^\/+/, "");
  try {
    const body = await readFile(join(root, relative));
    res.setHeader("content-type", `${mime[extname(relative)] || "application/octet-stream"}; charset=utf-8`);
    res.end(body);
  } catch {
    res.statusCode = 404;
    res.end("Not found");
  }
}).listen(process.env.PORT || 4173, () => {
  console.log(`FillScope ready at http://localhost:${process.env.PORT || 4173}`);
});
