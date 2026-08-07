import { pgTable, text, boolean, timestamp, numeric, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { appointmentsTable } from "./appointments";

// ── Product Categories (dynamic, admin-managed) ───────────────────────────────
// scope: 'product' | 'food' | 'service' | 'all'
export const productCategoriesTable = pgTable("product_categories", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  description: text("description"),
  color: text("color").default("#6366f1"),
  scope: text("scope").notNull().default("product"), // product | food | service | all
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ── Products ─────────────────────────────────────────────────────────────────
// type: 'product' | 'food' | 'beverage' | 'service_material' | 'accessory' | …
export const productsTable = pgTable("products", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  type: text("type").notNull().default("product"), // product | food | beverage | service_material | accessory
  imageUrl: text("image_url"),
  sku: text("sku").unique(),
  unit: text("unit").notNull().default("unidade"),
  stockQuantity: numeric("stock_quantity", { precision: 10, scale: 3 }).notNull().default("0"),
  minStock: numeric("min_stock", { precision: 10, scale: 3 }).notNull().default("0"),
  costPrice: numeric("cost_price", { precision: 10, scale: 2 }).notNull(),
  salePrice: numeric("sale_price", { precision: 10, scale: 2 }),
  // forSale: clients can reserve this product during booking
  forSale: boolean("for_sale").notNull().default(false),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ── Product Movements ─────────────────────────────────────────────────────────
// type: in | out | adjustment | sale | consumption | reservation | reservation_fulfilled | reservation_cancelled
export const productMovementsTable = pgTable("product_movements", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  productId: text("product_id").notNull().references(() => productsTable.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  quantity: numeric("quantity", { precision: 10, scale: 3 }).notNull(),
  reason: text("reason").notNull(),
  appointmentId: text("appointment_id").references(() => appointmentsTable.id, { onDelete: "set null" }),
  performedBy: text("performed_by").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ── Product Reservations ──────────────────────────────────────────────────────
// Products reserved by a client during booking; stock allocated on fulfillment
export const productReservationsTable = pgTable("product_reservations", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  appointmentId: text("appointment_id").notNull().references(() => appointmentsTable.id, { onDelete: "cascade" }),
  productId: text("product_id").notNull().references(() => productsTable.id, { onDelete: "cascade" }),
  quantity: numeric("quantity", { precision: 10, scale: 3 }).notNull(),
  priceAtTime: numeric("price_at_time", { precision: 10, scale: 2 }),
  status: text("status").notNull().default("pending"), // pending | fulfilled | cancelled
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ── Zod schemas ───────────────────────────────────────────────────────────────
export const insertProductSchema = createInsertSchema(productsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof productsTable.$inferSelect;
export type ProductMovement = typeof productMovementsTable.$inferSelect;
export type ProductCategory = typeof productCategoriesTable.$inferSelect;
export type ProductReservation = typeof productReservationsTable.$inferSelect;
