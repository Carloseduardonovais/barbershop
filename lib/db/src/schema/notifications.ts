import { pgTable, text, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { appointmentsTable } from "./appointments";

export const notificationTypeEnum = pgEnum("notification_type", [
  "confirmation",
  "reminder_24h",
  "reminder_1h",
  "cancellation",
  "birthday",
  "return_reminder",
]);

export const notificationChannelEnum = pgEnum("notification_channel", [
  "whatsapp",
  "email",
  "sms",
]);

export const notificationStatusEnum = pgEnum("notification_status", [
  "queued",
  "sent",
  "failed",
]);

export const notificationsLogTable = pgTable("notifications_log", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  appointmentId: text("appointment_id").references(() => appointmentsTable.id, { onDelete: "cascade" }),
  type: notificationTypeEnum("type").notNull(),
  channel: notificationChannelEnum("channel").notNull().default("whatsapp"),
  toPhone: text("to_phone"),
  toEmail: text("to_email"),
  status: notificationStatusEnum("status").notNull().default("queued"),
  sentAt: timestamp("sent_at"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type NotificationLog = typeof notificationsLogTable.$inferSelect;
