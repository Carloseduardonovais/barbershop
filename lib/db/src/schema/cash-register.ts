import { pgTable, pgEnum, text, timestamp, numeric } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { appointmentsTable } from "./appointments";

export const cashRegisterStatusEnum = pgEnum("cash_register_status", ["open", "closed"]);
export const cashTransactionTypeEnum = pgEnum("cash_transaction_type", ["income", "expense"]);

export const cashRegistersTable = pgTable("cash_registers", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  date: text("date").notNull().unique(), // "YYYY-MM-DD" — one register per day
  openedAt: timestamp("opened_at").notNull().defaultNow(),
  closedAt: timestamp("closed_at"),
  openedBy: text("opened_by").notNull().references(() => usersTable.id),
  openingBalance: numeric("opening_balance", { precision: 10, scale: 2 }).notNull().default("0"),
  closingBalance: numeric("closing_balance", { precision: 10, scale: 2 }),
  notes: text("notes"),
  status: cashRegisterStatusEnum("status").notNull().default("open"),
});

export const cashTransactionsTable = pgTable("cash_transactions", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  registerId: text("register_id").notNull().references(() => cashRegistersTable.id, { onDelete: "cascade" }),
  type: cashTransactionTypeEnum("type").notNull(),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  description: text("description").notNull(),
  paymentMethod: text("payment_method"), // pix | card | cash
  appointmentId: text("appointment_id").references(() => appointmentsTable.id, { onDelete: "set null" }),
  createdBy: text("created_by").notNull().references(() => usersTable.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
