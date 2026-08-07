---
name: Stabilization Sprint outcomes
description: Key decisions, fixes, and constraints discovered during the stabilization sprint
---

## lib/db build — Project References

`lib/db` uses TypeScript project references (`composite: true`, `emitDeclarationOnly: true`).
To rebuild after schema changes, run `pnpm exec tsc --build` from `artifacts/api-server/`.
The `exports` field in lib/db/package.json points to `./src/index.ts` (direct TS source), so
esbuild bundles it directly; only the TypeScript project reference chain needs the compiled `.d.ts`.

**Why:** The api-server tsconfig has `"references": [{ "path": "../../lib/db" }]`, so tsc reads
the compiled `.d.ts` from `lib/db/dist/`; esbuild reads the raw TS source.

## seed.ts deletion order

When re-seeding, always delete in this order to avoid FK violations:
1. `payments`
2. `appointment_services`
3. `appointments`
4. `professional_services`
5. `services` (then re-insert)
6. Products / categories separately

**Why:** `appointment_services.service_id` has NOT NULL + FK to `services.id`. Deleting services
before appointment_services triggers a constraint violation.

## seed.ts build target

`seed.ts` must be added as an esbuild entry point in `build.mjs` alongside `index.ts`.
Script: `"seed": "node ./build.mjs && node --enable-source-maps ./dist/seed.mjs"`

## API login response shape

`POST /api/auth/login` returns `{ accessToken, refreshToken, user: { id, name, email, role, mustChangePassword, ... } }`.
The field is `accessToken`, NOT `token`. Tests and clients must use `accessToken`.

## Inventory stats endpoint requires auth

`GET /api/inventory/stats` is behind `requireAuth + requireAdmin`. Public access returns 401.

## Availability endpoint URL

Booking availability is at `/api/availability`, not `/api/booking/availability`.
Router mounts it as: `router.use("/availability", availability)`.

## Playwright in Replit NixOS

Chromium headless shell downloaded by `npx playwright install chromium` fails to launch due to
missing shared libs (`libglib-2.0.so.0`). Browser-based E2E tests cannot run natively in the
Replit workspace. Workaround: use `e2e/api-tests.mjs` (pure Node.js fetch) for API coverage.
Full Playwright UI tests run in CI environments with system libs.

## ESLint config

ESLint config at `artifacts/barber-app/eslint.config.js` uses flat config format (ESLint v9).
Max warnings set to 60 (mostly unused imports in complex pages). `@typescript-eslint/no-explicit-any`
is OFF — too many legacy `any` casts with dynamic API data.
Run: `pnpm --filter @workspace/barber-app exec eslint src --max-warnings 60 --ext .ts,.tsx`

## React.Fragment key pattern

In `inventory.tsx`, the expandable table rows use `<React.Fragment key={p.id}>` (not `<>`)
because the key prop must be on the outermost element returned by `.map()`.
`React` must be imported explicitly: `import React, { useState, ... } from 'react'`.
