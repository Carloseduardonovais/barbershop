import { pgTable, text, boolean, timestamp, pgEnum, integer, smallint } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const specialtyEnum = pgEnum("specialty", ["barber", "manicurist", "both"]);

export const professionalsTable = pgTable("professionals", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }).unique(),
  specialty: specialtyEnum("specialty").notNull(),
  bio: text("bio"),
  avatarUrl: text("avatar_url"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const professionalSchedulesTable = pgTable("professional_schedules", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  professionalId: text("professional_id").notNull().references(() => professionalsTable.id, { onDelete: "cascade" }),
  dayOfWeek: smallint("day_of_week").notNull(), // 0=Sun, 1=Mon … 6=Sat
  startTime: text("start_time").notNull(),       // "HH:MM"
  endTime: text("end_time").notNull(),
  breakStart: text("break_start"),
  breakEnd: text("break_end"),
  active: boolean("active").notNull().default(true),
});

export const professionalVacationsTable = pgTable("professional_vacations", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  professionalId: text("professional_id").notNull().references(() => professionalsTable.id, { onDelete: "cascade" }),
  date: text("date").notNull(), // "YYYY-MM-DD"
  reason: text("reason"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Commission structure (v1: stored but no logic)
export const commissionRulesTable = pgTable("commission_rules", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  professionalId: text("professional_id").notNull().references(() => professionalsTable.id, { onDelete: "cascade" }),
  commissionType: text("commission_type").notNull().default("percent"), // "percent" | "fixed" | "salary"
  commissionValue: integer("commission_value").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertProfessionalSchema = createInsertSchema(professionalsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertProfessional = z.infer<typeof insertProfessionalSchema>;
export type Professional = typeof professionalsTable.$inferSelect;
export type ProfessionalSchedule = typeof professionalSchedulesTable.$inferSelect;
