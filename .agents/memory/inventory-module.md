---
name: Inventory module decisions
description: Product types, categories, food separation, booking filter — all schema/API/UI decisions.
---

## Products: unified table with `type` field
- All sellable items live in `productsTable` — no separate food table.
- `type` column: `product | food | beverage | service_material | accessory` (free text, extensible).
- API GET `/api/inventory` accepts `?type=food` etc. to filter server-side.
- `productDto` includes `type` in response.

**Why:** Simpler than multiple tables; type field makes rendering logic explicit.

## Food / Beverage separation
- Home page: `type === 'food' || type === 'beverage'` → "Alimentos & Bebidas" section; everything else → "Produtos" section.
- Booking picker: filters out `type === 'food' || type === 'beverage'` client-side (those are not reservable via booking flow).

**Why:** Food/beverage can be seen on home but shouldn't be in the scheduling reservation picker.

## Categories: unified with `scope`
- `productCategoriesTable` has `scope` (product | food | service | all), `active boolean`, `sortOrder integer`.
- GET `/api/inventory/categories` accepts `?scope=food` — returns scope-matching + scope='all' categories.
- Admin category dialog includes scope, active, sortOrder, color fields.

**Why:** Single categories table avoids duplication across product types.

## Product reservations
- `productReservationsTable` wires into appointment completion / cancellation lifecycle.
- `forSale: true` = client can reserve via booking; quantity tracked with reservation entries.

## Schema columns added (already migrated)
- `products.type text DEFAULT 'product'`
- `product_categories.scope text DEFAULT 'product'`
- `product_categories.active boolean DEFAULT true`
- `product_categories.sort_order integer DEFAULT 0`
