// ---------------------------------------------------------------------------
// Tiny static file server for the e2e test suite.
// ---------------------------------------------------------------------------
// Serves files from `./public/` (the build output) over HTTP so
// Playwright can run real layout assertions against the same artifacts
// that wrangler pages deploys.
//
// Pure-Bun (no Node http / express) to keep the dep tree minimal — the
// test suite already pulls in @playwright/test, so adding another HTTP
// framework would be wasted bytes.
//
// Path resolution prevents directory traversal: anything outside ROOT
// returns 403, missing files return 404, unsupported methods return 405.

import { serve } from "bun";
import { resolve, join, normalize, sep } from "node:path";
import { existsSync, statSync } from "node:fs";

const ROOT = resolve("./public");
const PORT = Number(process.env.E2E_PORT ?? 8789);

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function mimeFor(p: string): string {
  const i = p.lastIndexOf(".");
  return MIME[p.slice(i).toLowerCase()] ?? "application/octet-stream";
}

function resolveSafe(urlPath: string): string | null {
  // Strip query string and trailing slash. Map "/" to "/index.html".
  let path = urlPath.split("?")[0];
  if (path.endsWith("/")) path += "index.html";
  if (!path.startsWith("/")) path = "/" + path;
  const abspath = normalize(join(ROOT, path));
  // Block traversal: must stay under ROOT.
  if (!abspath.startsWith(ROOT + sep) && abspath !== ROOT) return null;
  return abspath;
}

const server = serve({
  port: PORT,
  hostname: "127.0.0.1",

  async fetch(req) {
    if (req.method !== "GET" && req.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405 });
    }
    const url = new URL(req.url);
    const abspath = resolveSafe(url.pathname);
    if (!abspath) return new Response("Forbidden", { status: 403 });
    if (!existsSync(abspath)) {
      return new Response("Not found", { status: 404 });
    }
    const stat = statSync(abspath);
    if (!stat.isFile()) {
      return new Response("Forbidden", { status: 403 });
    }
    const file = Bun.file(abspath);
    return new Response(file, {
      status: 200,
      headers: {
        "Content-Type": mimeFor(abspath),
        "Content-Length": String(stat.size),
      },
    });
  },
});

console.log(`[e2e] static server on http://${server.hostname}:${server.port}/  (root=${ROOT})`);
