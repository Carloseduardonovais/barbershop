import { pgTable, pgEnum, text, timestamp, integer } from "drizzle-orm/pg-core";
import { professionalsTable } from "./professionals";
import { servicesTable } from "./services";

export const waitingStatusEnum = pgEnum("waiting_status", [
  "waiting",
  "called",
  "serving",
  "served",
  "cancelled",
]);

export const waitingListTable = pgTable("waiting_list", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  phone: text("phone"),
  notes: text("notes"),
  professionalId: text("professional_id").references(() => professionalsTable.id, { onDelete: "set null" }),
  serviceId: text("service_id").references(() => servicesTable.id, { onDelete: "set null" }),
  position: integer("position").notNull().default(0),
  status: waitingStatusEnum("status").notNull().default("waiting"),
  calledAt: timestamp("called_at"),
  servedAt: timestamp("served_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
