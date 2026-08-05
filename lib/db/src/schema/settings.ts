import { pgTable, text, boolean, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const settingsTable = pgTable("settings", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  shopName: text("shop_name").notNull().default("BarberHub"),
  address: text("address"),
  phone: text("phone"),
  email: text("email"),
  logoUrl: text("logo_url"),
  slotIntervalMinutes: integer("slot_interval_minutes").notNull().default(30),
  cancellationWindowHours: integer("cancellation_window_hours").notNull().default(2),
  whatsappEnabled: boolean("whatsapp_enabled").notNull().default(false),
  whatsappApiUrl: text("whatsapp_api_url"),
  instagramUrl: text("instagram_url"),
  facebookUrl: text("facebook_url"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertSettingsSchema = createInsertSchema(settingsTable).omit({ id: true, updatedAt: true });
export type InsertSettings = z.infer<typeof insertSettingsSchema>;
export type Settings = typeof settingsTable.$inferSelect;
