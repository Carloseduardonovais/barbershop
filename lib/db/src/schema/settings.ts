import { pgTable, text, boolean, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const settingsTable = pgTable("settings", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  shopName: text("shop_name").notNull().default("Mk Barbershop Unissex"),
  slogan: text("slogan"),
  brandTagline: text("brand_tagline"),
  heroImageUrl: text("hero_image_url"),
  logoUrl: text("logo_url"),
  address: text("address"),
  phone: text("phone"),
  email: text("email"),
  slotIntervalMinutes: integer("slot_interval_minutes").notNull().default(30),
  cancellationWindowHours: integer("cancellation_window_hours").notNull().default(2),
  whatsappEnabled: boolean("whatsapp_enabled").notNull().default(false),
  whatsappApiUrl: text("whatsapp_api_url"),
  whatsappNumber: text("whatsapp_number"),
  instagramUrl: text("instagram_url"),
  facebookUrl: text("facebook_url"),
  // Business hours
  openTime: text("open_time").default("09:00"),
  closeTime: text("close_time").default("20:00"),
  businessDays: text("business_days").default("seg,ter,qua,qui,sex,sab"),
  // Editable public-site content (texts, section order/visibility, theme, custom blocks)
  siteContent: jsonb("site_content").$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertSettingsSchema = createInsertSchema(settingsTable).omit({ id: true, updatedAt: true });
export type InsertSettings = z.infer<typeof insertSettingsSchema>;
export type Settings = typeof settingsTable.$inferSelect;
