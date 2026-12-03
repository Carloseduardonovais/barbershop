// Bundles the Express API + scheduler into self-contained Netlify Functions.
// Output: <repo>/netlify/functions-built/{api,whatsapp-cron}.mjs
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
  format: "esm",
  outdir,
  outExtension: { ".js": ".mjs" },
  external: ["pg-native", "pino-pretty"],
  logLevel: "info",
  banner: {
    js: `import { createRequire as __cr } from 'node:module';
import __p from 'node:path';
import __u from 'node:url';
globalThis.require = __cr(import.meta.url);
globalThis.__filename = __u.fileURLToPath(import.meta.url);
globalThis.__dirname = __p.dirname(globalThis.__filename);`,
  },
});
