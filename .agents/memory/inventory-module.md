---
name: Inventory module decisions
description: Key decisions for the Products & Inventory module (categories, reservations, movement types, lifecycle wiring)
---

# Inventory Module Decisions

## Schema
- `productCategoriesTable` — admin-managed dynamic categories (name unique, color)
- `productReservationsTable` — tracks client product reservations linked to appointments; status: pending | fulfilled | cancelled
- `productsTable.forSale` (boolean) — marks products available for client reservation during booking
- Movement type is plain `text` (not pgEnum) — supports: in | out | adjustment | sale | consumption | reservation | reservation_fulfilled | reservation_cancelled

**Why:** type-as-text allows adding new movement types without DB migration.

## Reservation lifecycle
- Created: POST /api/inventory/reserve after booking creation (best-effort, won't block booking)
- Fulfilled: auto-triggered in PATCH /api/appointments/:id when status→completed (fire-and-forget)
- Cancelled: auto-triggered in DELETE /api/appointments/:id (fire-and-forget)
- Stock not deducted on reservation; only on fulfillment
- availableQuantity = stockQuantity - sum(pending reservations)

**Why:** Stock is only "real" when the client picks up; reservation is intent only.

## API route order matters
In `inventory.ts`, specific paths must come before `/:id` to avoid route conflicts:
- `/categories`, `/stats`, `/reserve`, `/fulfill/:appointmentId`, `/cancel-reservations/:appointmentId`, `/reservations/:appointmentId` — all before `/:id`

## Frontend
- `/admin/estoque` — full ERP rewrite with Tabs (Produtos | Categorias), filter bar, expandable rows showing movement history, StockGauge component
- Booking step 4 (Confirmar) shows optional product reservation section when forSale products exist
- Dashboard shows product stats widget (stock value, top sold, low stock count)
