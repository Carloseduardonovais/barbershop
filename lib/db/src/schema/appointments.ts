import { pgTable, text, timestamp, numeric, integer, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { clientsTable } from "./clients";
import { professionalsTable } from "./professionals";
import { servicesTable } from "./services";

export const appointmentStatusEnum = pgEnum("appointment_status", [
  "pending",
  "confirmed",
  "arrived",
  "in_progress",
  "completed",
  "cancelled",
  "no_show",
]);

export const cancelledByEnum = pgEnum("cancelled_by", ["client", "professional", "admin"]);
export const paymentMethodEnum = pgEnum("payment_method", ["pix", "card", "cash"]);

export const appointmentsTable = pgTable("appointments", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  clientId: text("client_id").references(() => clientsTable.id, { onDelete: "set null" }),
  professionalId: text("professional_id").notNull().references(() => professionalsTable.id, { onDelete: "cascade" }),
  status: appointmentStatusEnum("status").notNull().default("pending"),
  scheduledAt: timestamp("scheduled_at").notNull(),
  endsAt: timestamp("ends_at").notNull(),
  notes: text("notes"),
  cancellationReason: text("cancellation_reason"),
  cancelledBy: cancelledByEnum("cancelled_by"),
  paymentMethod: paymentMethodEnum("payment_method"),
  totalPrice: numeric("total_price", { precision: 10, scale: 2 }).notNull().default("0"),
  createdByRole: text("created_by_role").notNull().default("client"), // "client" | "admin"
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const appointmentServicesTable = pgTable("appointment_services", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  appointmentId: text("appointment_id").notNull().references(() => appointmentsTable.id, { onDelete: "cascade" }),
  serviceId: text("service_id").notNull().references(() => servicesTable.id, { onDelete: "set null" }),
  serviceName: text("service_name").notNull(), // snapshot
  priceAtTime: numeric("price_at_time", { precision: 10, scale: 2 }).notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
});

export const insertAppointmentSchema = createInsertSchema(appointmentsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;
export type Appointment = typeof appointmentsTable.$inferSelect;
export type AppointmentService = typeof appointmentServicesTable.$inferSelect;
