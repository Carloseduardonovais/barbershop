import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit, { ipKeyGenerator, type Options } from "express-rate-limit";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

// Trust the first proxy (required in Replit's production environment where
// requests arrive via a reverse proxy that sets X-Forwarded-For).
app.set("trust proxy", 1);

// ── Security headers ──────────────────────────────────────────────────────────
app.use(
  helmet({
    // CSP disabled — Vite/React dev serves inline scripts; configure per-env in prod
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

// ── CORS — allow Replit dev domain + explicit production origin ───────────────
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

// Always allow the Replit dev preview domain (ends with .repl.co or .replit.dev)
app.use(
  cors((req, callback) => {
    const host = req.headers.host;
    callback(null, {
    credentials: true,
    origin(origin, cb) {
      const callback = cb;
      // Same-origin / server-to-server requests have no origin
      if (!origin) return callback(null, true);
      // Same site (e.g. the Netlify site calling its own /api)
      try { if (host && new URL(origin).host === host) return callback(null, true); } catch { /* ignore */ }
      const replitPattern = /\.(repl\.co|replit\.dev|repl\.run|replit\.app)$/i;
      if (replitPattern.test(origin)) return callback(null, true);
      if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
      // In development allow everything; in production be strict
      if (process.env.NODE_ENV !== "production") return callback(null, true);
      callback(new Error(`CORS: ${origin} not allowed`));
    },
    });
  }),
);

// Client IP: Netlify sends x-nf-client-connection-ip; serverless req.ip can be undefined
const clientKey: Options["keyGenerator"] = (req) => {
  const nf = req.headers["x-nf-client-connection-ip"];
  const ip = (Array.isArray(nf) ? nf[0] : nf) ?? req.ip ?? "unknown";
  return ipKeyGenerator(ip);
};
const limiterBase = { keyGenerator: clientKey, validate: { ip: false } } as const;

// ── Global rate limiter (generous — 300 req/min per IP) ──────────────────────
const globalLimiter = rateLimit({
  ...limiterBase,
  windowMs: 60_000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please slow down." },
});

// ── Auth rate limiter (tight — 15 req/15 min per IP) ─────────────────────────
const authLimiter = rateLimit({
  ...limiterBase,
  windowMs: 15 * 60_000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication attempts, try again later." },
  skipSuccessfulRequests: false,
});

// ── Upload rate limiter (20 req/min per IP) ──────────────────────────────────
const uploadLimiter = rateLimit({
  ...limiterBase,
  windowMs: 60_000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Upload rate limit exceeded." },
});

// ── Request logger ────────────────────────────────────────────────────────────
app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return { id: req.id, method: req.method, url: req.url?.split("?")[0] };
      },
      res(res) {
        return { statusCode: res.statusCode };
      },
    },
  }),
);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

// ── Apply route-specific limiters before the main router ─────────────────────
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api/auth/refresh", authLimiter);
app.use("/api/upload", uploadLimiter);
app.use("/api/gallery/upload", uploadLimiter);
app.use("/api/inventory/upload-image", uploadLimiter);
app.use("/api/storage/request-upload-url", uploadLimiter);
app.use("/api", globalLimiter);
app.use("/api", router);

export default app;
