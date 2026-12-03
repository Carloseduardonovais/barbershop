// Bundles the Express API + scheduler into self-contained Netlify Functions.
// Output: <repo>/netlify/functions-built/{api,whatsapp-cron}.js (CommonJS — Netlify's
// bundler re-wraps functions as CJS, so ESM-only globals like import.meta break)
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { rm } from "node:fs/promises";
import { build } from "esbuild";

globalThis.require = createRequire(import.meta.url);

const dir = path.dirname(fileURLToPath(import.meta.url));
const outdir = path.resolve(dir, "../../netlify/functions-built");

await rm(outdir, { recursive: true, force: true });

await build({
  entryPoints: {
    api: path.resolve(dir, "src/netlify/api.ts"),
    "whatsapp-cron": path.resolve(dir, "src/netlify/whatsapp-cron.ts"),
  },
  platform: "node",
  target: "node20",
  bundle: true,
  format: "cjs",
  outdir,
  outExtension: { ".js": ".js" },
  external: ["pg-native", "pino-pretty"],
  logLevel: "info",
});
