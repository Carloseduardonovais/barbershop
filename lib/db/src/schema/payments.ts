import { pgTable, text, timestamp, numeric, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { appointmentsTable } from "./appointments";

export const paymentStatusEnum = pgEnum("payment_status", ["pending", "paid", "refunded"]);

export const paymentsTable = pgTable("payments", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  appointmentId: text("appointment_id").notNull().references(() => appointmentsTable.id, { onDelete: "cascade" }),
  method: text("method").notNull(), // pix | card | cash
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  status: paymentStatusEnum("status").notNull().default("paid"),
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Commission table — structure only, no logic in v1
export const commissionsTable = pgTable("commissions", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  professionalId: text("professional_id").notNull(),
  appointmentId: text("appointment_id").notNull().references(() => appointmentsTable.id, { onDelete: "cascade" }),
  baseAmount: numeric("base_amount", { precision: 10, scale: 2 }).notNull(),
  commissionType: text("commission_type").notNull(),
  commissionRate: numeric("commission_rate", { precision: 10, scale: 2 }),
  commissionAmount: numeric("commission_amount", { precision: 10, scale: 2 }).notNull(),
  status: text("status").notNull().default("pending"), // pending | paid
  paidAt: timestamp("paid_at"),
  period: text("period"),             // "YYYY-MM"
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPaymentSchema = createInsertSchema(paymentsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type Payment = typeof paymentsTable.$inferSelect;
