---
name: Booking module decisions
description: Architecture decisions for the scheduling/booking module (Sprint 2)
---

# Booking Module — Key Decisions

## Guest booking
`POST /api/appointments` uses `optionalAuth` (not `requireAuth`). Guests submit without a token; their contact info goes into the `notes` field as "Convidado: {name} | Tel: {phone} | Email: {email}". The `createdByRole` field defaults to "guest" for unauthenticated requests.

**Why:** The business requirement is zero friction — no forced registration. The API endpoint is intentionally open.

## Availability API response shape
`GET /api/availability` returns `{ date, professionalId, totalDurationMinutes, slots: [{time, available}] }`.
It does NOT return a plain array. Frontend must access `.slots` from the response object.

**Why:** The route was designed to return metadata alongside the slots array. This caused a runtime bug when frontend assumed a bare array — always use `.slots`.

## Professional specialty field
The generated TypeScript type has `specialty: ProfessionalSpecialty` (enum: "barber" | "manicurist" | "both"). The field is NOT called `specialties` (plural). Filter manicurists with `specialty === 'manicurist' || specialty === 'both'`.

## Booking flow order (Step 0 first)
Step 0 → Especialidade (Barbeiro/Manicure) → Step 1 → Profissional (filtered) → Step 2 → Serviço → Step 3 → Data+Hora → Step 4 → Confirmar → Step 5 → Sucesso

## Admin Agenda
- Week view with absolute-positioned blocks: `top = (startMinutes - HOUR_START*60) / 60 * SLOT_HEIGHT`, `height = durationMinutes / 60 * SLOT_HEIGHT`
- `SLOT_HEIGHT = 64px` per hour, `HOUR_START = 8`, `HOUR_END = 21`
- Appointment detail: Sheet component (right slide-in), not Dialog
- New appointment: Dialog with FAB trigger (bottom-right fixed button)
- `useListAppointments({ from, to })` to fetch the whole week at once

## ClientListResponse shape
`useListClients` returns `ClientListResponse = { data: Client[], total, page, limit }`. Always use `.data` to access the array.
