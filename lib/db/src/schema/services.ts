import { pgTable, text, boolean, timestamp, numeric, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { professionalsTable } from "./professionals";

// category is now free text — managed by admin (no longer an enum)
export const servicesTable = pgTable("services", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  category: text("category").notNull().default("Geral"),
  description: text("description"),
  imageUrl: text("image_url"),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const professionalServicesTable = pgTable("professional_services", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  professionalId: text("professional_id").notNull().references(() => professionalsTable.id, { onDelete: "cascade" }),
  serviceId: text("service_id").notNull().references(() => servicesTable.id, { onDelete: "cascade" }),
  priceOverride: numeric("price_override", { precision: 10, scale: 2 }),
  durationOverride: integer("duration_override"),
});

export const insertServiceSchema = createInsertSchema(servicesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertService = z.infer<typeof insertServiceSchema>;
export type Service = typeof servicesTable.$inferSelect;
