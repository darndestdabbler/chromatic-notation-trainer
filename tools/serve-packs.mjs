// Serves the core's fixture packs (packages/core/fixtures/packs) as static
// files with CORS, so the app can load a pack from a URL on this machine.
//
//   node tools/serve-packs.mjs [--port <n>]   serve on port n (default 8080)
//   node tools/serve-packs.mjs --check        start on a free port, fetch the
//                                             Kite manifest, stop; exit 1 if
//                                             it is not served as it should be
//
// The Kite pack is then at http://localhost:8080/kite-4-369/ (on a phone,
// use this machine's address on the network in place of localhost).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "packages", "core", "fixtures", "packs");
const TYPES = {
  ".json": "application/json; charset=utf-8",
  ".ly": "text/plain; charset=utf-8",
  ".pdf": "application/pdf",
};

const server = createServer(async (request, response) => {
  response.setHeader("Access-Control-Allow-Origin", "*");
  let path;
  try {
    path = resolve(ROOT, "." + decodeURIComponent(new URL(request.url, "http://x").pathname));
  } catch {
    path = ROOT;
  }
  if (request.method !== "GET" || !path.startsWith(ROOT + sep)) {
    response.writeHead(request.method === "GET" ? 403 : 405).end();
    return;
  }
  try {
    const body = await readFile(path);
    response.writeHead(200, { "Content-Type": TYPES[extname(path)] ?? "application/octet-stream" }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});

const args = process.argv.slice(2);
if (args.includes("--check")) {
  server.listen(0, async () => {
    const url = `http://localhost:${server.address().port}/kite-4-369/manifest.json`;
    let failure;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (response.status !== 200) failure = `status ${response.status}`;
      else if (response.headers.get("access-control-allow-origin") !== "*") failure = "no CORS header";
      else JSON.parse(await response.text());
    } catch (error) {
      failure = error.message;
    }
    server.close();
    if (failure) {
      console.error(`${url}: ${failure}`);
      process.exit(1);
    }
    console.log(`served ${url} with CORS`);
  });
} else {
  const at = args.indexOf("--port");
  const port = at >= 0 ? Number(args[at + 1]) : 8080;
  server.listen(port, () => console.log(`serving ${ROOT} at http://localhost:${port}/ (Kite: /kite-4-369/)`));
}
