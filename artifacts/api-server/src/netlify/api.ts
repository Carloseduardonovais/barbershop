/**
 * Netlify Function entry — wraps the Express app.
 * netlify.toml rewrites /api/* → /.netlify/functions/api/:splat
 */
import serverless from "serverless-http";
import app from "../app";
import { runStartupMigration } from "../lib/startup-migration";

const handle = serverless(app, {
  binary: ["image/*", "application/octet-stream", "multipart/form-data"],
  // serverless-http marks the request as already read, so Express 5's body
  // parsers skip it — parse JSON / urlencoded here instead.
  request(req: any) {
    const buf = req.body;
    if (!Buffer.isBuffer(buf)) return;
    const ct = String(req.headers["content-type"] ?? "");
    if (ct.includes("application/json")) {
      try { req.body = buf.length ? JSON.parse(buf.toString("utf8")) : {}; }
      catch { req.body = {}; }
    } else if (ct.includes("application/x-www-form-urlencoded")) {
      req.body = Object.fromEntries(new URLSearchParams(buf.toString("utf8")));
    } else {
      req.body = undefined; // multipart etc. → read from the stream (multer)
    }
  },
});

let ready: Promise<void> | null = null;

export const handler = async (event: any, context: any) => {
  // Run idempotent admin migration once per cold start
  ready ??= runStartupMigration();
  await ready;

  // Restore the public path (/api/...) the Express router expects
  const prefix = "/.netlify/functions/api";
  if (typeof event.path === "string" && event.path.startsWith(prefix)) {
    event.path = "/api" + event.path.slice(prefix.length);
  }
  if (typeof event.rawUrl === "string") {
    try {
      const u = new URL(event.rawUrl);
      if (u.pathname.startsWith("/api")) event.path = u.pathname;
    } catch { /* ignore */ }
  }

  return handle(event, context);
};
