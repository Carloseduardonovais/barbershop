---
name: BarberHub stack & auth
description: Core tech decisions for the BarberHub monorepo — auth, api-client, image upload flow.
---

## Auth
- JWT + bcrypt (no Clerk). Tokens stored in localStorage.
- `customFetch` in `api-client-react` sends `Authorization: Bearer <token>` automatically.
- `mustChangePassword` flag on users table — login DTO returns it; `useAuth.ts` useEffect redirects to `/change-password`; `AdminRoute` also checks it before granting access; cleared on successful `POST /api/auth/change-password`.

**Why:** Owner wanted simple email/password auth without third-party dependency.

## api-client-react composite build
- Uses `composite: true` with `outDir dist`; after changing `src/index.ts` or any export, must run:
  ```
  pnpm exec tsc -p tsconfig.json
  ```
  inside `lib/api-client-react` — otherwise barber-app TS typecheck fails.

**Why:** Project references require explicit incremental build step.

## Image upload
- `POST /api/upload` (multer + `@types/multer` in api-server) handles multipart, streams to GCS via presigned URL, returns `{ url, objectPath }`.
- Shared `ImageUpload` / `ImageUploadCompact` components in `artifacts/barber-app/src/components/ImageUpload.tsx`.
- Inventory images use a separate `POST /api/inventory/upload-image` presigned-URL flow (client-side PUT to GCS).

**Why:** Single endpoint for all image fields; no public-facing S3 keys in client.

## Admin initial user
- Email: `carlos.antraco@gmail.com`, password: `admin123@`, role: `admin`, `mustChangePassword: true`.
- Insert/upsert via psql with bcrypt hash (cost 12). On first login, forced redirect to `/change-password`.
