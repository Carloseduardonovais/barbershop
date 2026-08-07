---
name: RC1 Sprint Outcomes
description: Key decisions, bugs fixed, and patterns established during the RC1 quality sprint.
---

# RC1 Sprint — Outcomes & Durable Lessons

## JWT Uniqueness
**Rule:** `signRefreshToken` must include `jti: crypto.randomUUID()` to prevent duplicate token inserts.  
**Why:** JWT `iat` is in seconds; two logins within the same second generate an identical token, violating the UNIQUE constraint on `refresh_tokens.token`.  
**How to apply:** Always include `jti` in any `jwt.sign()` call whose output is persisted to a UNIQUE column.

## Simulation Script
`e2e/simulation.mjs` covers a full barbershop day: admin login → service/product CRUD → new client register → booking → cancel → walk-in → professional login → closing report.  
Run with `pnpm simulate`. Requires the API server running on port 8080.  
**Key lessons from debugging:**  
- Appointment creation requires `paymentMethod` field (not optional in API)  
- Inventory movement endpoint is `/:id/movements` (plural, not `movement`)

## Auth Route Zod Schemas
`artifacts/api-server/src/routes/auth.ts` now uses Zod with a `validateBody()` helper that sends 400 on schema errors.  
All other routes still use manual validation — extend this pattern there next.

## TypeScript Build Chain for User Type
`lib/api-zod/src/generated/types/user.ts` holds the `User` interface including `mustChangePassword?: boolean`.  
After modifying it, rebuild: `cd lib/api-zod && pnpm exec tsc -p tsconfig.json` then same for `lib/api-client-react`.  
Alternatively, use type casts in the consuming file and avoid editing generated files.

## Rate Limiter Causes Test Failures
In-memory rate limiters accumulate across test runs within the same server process.  
When tests fail with 429 or unexpected 401 after login: restart the API server to reset limiter state, wait ≥1s between logins (jti fix now ensures token uniqueness regardless).

## RC1 Remaining Tech Debt
1. Zod validation missing from `appointments`, `services`, `inventory`, `clients` routes
2. Refresh token family/reuse detection not implemented
3. `/api/clients/retention` — frontend calls it but endpoint doesn't exist (404)
4. `ImageUpload.tsx` — two near-duplicate upload components in one file
