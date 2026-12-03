# [Project name]

_Replace the heading above with the project's name, and this line with one sentence describing what this app does for users._

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

_Populate as you build — short repo map plus pointers to the source-of-truth file for DB schema, API contracts, theme files, etc._

## Architecture decisions

_Populate as you build — non-obvious choices a reader couldn't infer from the code (3-5 bullets)._

## Product

_Describe the high-level user-facing capabilities of this app once they exist._

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

## Deploy — Netlify + Supabase

- `netlify.toml` builds the front (`artifacts/barber-app`) and bundles the API into Netlify Functions (`artifacts/api-server/build-netlify.mjs` → `netlify/functions-built/`).
- `/api/*` → function `api` (Express via serverless-http). Lembretes WhatsApp → function agendada `whatsapp-cron` (a cada 5 min).
- Uploads: Supabase Storage (bucket privado `uploads`), servidos por `/api/storage/objects/...`.
- Env no Netlify: `DATABASE_URL` (Supabase transaction pooler, porta 6543), `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_ORIGINS`, opcional `WHATSAPP_API_URL/KEY/INSTANCE`.
- Schema/seed no Supabase: `DATABASE_URL=... pnpm --filter @workspace/db run push` e `pnpm --filter @workspace/api-server run seed`.
