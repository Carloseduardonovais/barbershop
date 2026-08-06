---
name: Booking module decisions
description: Architecture decisions for the scheduling/booking module (Sprints 2–4)
---

# Booking Module — Key Decisions

## Guest booking
`POST /api/appointments` uses `optionalAuth` (not `requireAuth`). Guests submit without a token; their contact info goes into the `notes` field as "Convidado: {name} | Tel: {phone} | Email: {email}". The `createdByRole` field defaults to "guest" for unauthenticated requests.

**Why:** The business requirement is zero friction — no forced registration.

## Availability API response shape
`GET /api/availability` returns `{ date, professionalId, totalDurationMinutes, slots: [{time, available}] }`.
It does NOT return a plain array. Frontend must access `.slots` from the response object.

## Professional specialty field
The generated TypeScript type has `specialty: ProfessionalSpecialty` (enum: "barber" | "manicurist" | "both"). The field is NOT called `specialties` (plural).

## Professional ID vs User ID
`professionalId` in the appointments table references `professionalsTable.id`, NOT `usersTable.id`. When the professional dashboard (or any component using `user.id`) needs to filter appointments by professional, it must first call `GET /api/professionals/me` to resolve the professional record. Never pass `user.id` as `professionalId`.

**Why:** Professionals have two IDs — their user account ID and their professional profile ID. This caused a bug where the professional dashboard showed no appointments.

**How to apply:** Any query that needs professionalId from an authenticated professional session: call /api/professionals/me first, then use prof.id.

## Booking flow order (Step 0 first)
Step 0 → Especialidade → Step 1 → Profissional → Step 2 → Serviço → Step 3 → Data+Hora → Step 4 → Confirmar → Step 5 → Sucesso

## ClientListResponse shape
`useListClients` returns `ClientListResponse = { data: Client[], total, page, limit }`. Always use `.data`.

## customFetch usage
`customFetch<T>(url, options?)` returns `T` directly (parsed body). It throws `ApiError` on non-ok responses. Do NOT treat the return value as a `Response` object — `.ok` and `.json()` don't exist on it.

## Admin Agenda
- Week view with absolute-positioned blocks: `top = (startMinutes - HOUR_START*60) / 60 * SLOT_HEIGHT`
- `SLOT_HEIGHT = 64px` per hour, `HOUR_START = 8`, `HOUR_END = 21`

## Waiting list (Sprint 4)
Always fetch with `?all=true` for the fila page stats. If you only fetch active items, the "Atendidos hoje" counter will always be 0 because served items are excluded.
