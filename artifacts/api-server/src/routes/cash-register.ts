import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import {
  cashRegistersTable, cashTransactionsTable,
  paymentsTable, appointmentsTable,
} from "@workspace/db";
import { eq, and, gte, lt, sql, desc } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router = Router();

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function registerDto(reg: typeof cashRegistersTable.$inferSelect) {
  return {
    id: reg.id,
    date: reg.date,
    openedAt: reg.openedAt,
    closedAt: reg.closedAt ?? null,
    openedBy: reg.openedBy,
    openingBalance: parseFloat(reg.openingBalance ?? "0"),
    closingBalance: reg.closingBalance ? parseFloat(reg.closingBalance) : null,
    notes: reg.notes ?? null,
    status: reg.status,
  };
}

async function dayPaymentTotals(date: string) {
  const dayStart = new Date(`${date}T00:00:00.000Z`);
  const dayEnd = new Date(`${date}T23:59:59.999Z`);

  // Get all payments for completed/in_progress appointments on this date
  const rows = await db
    .select({
      method: paymentsTable.method,
      amount: paymentsTable.amount,
    })
    .from(paymentsTable)
    .innerJoin(appointmentsTable, eq(paymentsTable.appointmentId, appointmentsTable.id))
    .where(
      and(
        gte(appointmentsTable.scheduledAt, dayStart),
        lt(appointmentsTable.scheduledAt, dayEnd),
        eq(paymentsTable.status, "paid"),
      ) as any,
    );

  const byMethod: Record<string, number> = {};
  let total = 0;
  for (const r of rows) {
    const amt = parseFloat(String(r.amount));
    byMethod[r.method] = (byMethod[r.method] ?? 0) + amt;
    total += amt;
  }

  return { total, byMethod, count: rows.length };
}

// GET /api/cash-register/today  — today's register status + summary
router.get("/today", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const date = todayStr();
  const [register] = await db.select().from(cashRegistersTable).where(eq(cashRegistersTable.date, date)).limit(1);

  const payments = await dayPaymentTotals(date);

  if (!register) {
    res.json({ date, register: null, payments, transactions: [] });
    return;
  }

  const transactions = await db
    .select()
    .from(cashTransactionsTable)
    .where(eq(cashTransactionsTable.registerId, register.id))
    .orderBy(desc(cashTransactionsTable.createdAt));

  const expenses = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + parseFloat(String(t.amount)), 0);

  const manualIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + parseFloat(String(t.amount)), 0);

  res.json({
    date,
    register: registerDto(register),
    payments,
    transactions,
    summary: {
      totalIncome: payments.total + manualIncome,
      totalExpenses: expenses,
      netBalance: payments.total + manualIncome - expenses,
    },
  });
});

// GET /api/cash-register/:date  — specific date summary
router.get("/:date", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const date = String(req.params['date']); // "YYYY-MM-DD"
  const [register] = await db.select().from(cashRegistersTable).where(eq(cashRegistersTable.date, date)).limit(1);
  const payments = await dayPaymentTotals(date);

  if (!register) {
    res.json({ date, register: null, payments, transactions: [] });
    return;
  }

  const transactions = await db
    .select()
    .from(cashTransactionsTable)
    .where(eq(cashTransactionsTable.registerId, register.id))
    .orderBy(desc(cashTransactionsTable.createdAt));

  const expenses = transactions.filter((t) => t.type === "expense").reduce((s, t) => s + parseFloat(String(t.amount)), 0);
  const manualIncome = transactions.filter((t) => t.type === "income").reduce((s, t) => s + parseFloat(String(t.amount)), 0);

  res.json({
    date,
    register: registerDto(register),
    payments,
    transactions,
    summary: {
      totalIncome: payments.total + manualIncome,
      totalExpenses: expenses,
      netBalance: payments.total + manualIncome - expenses,
    },
  });
});

// POST /api/cash-register/open  — open today's register
router.post("/open", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const date = todayStr();
  const existing = await db.select().from(cashRegistersTable).where(eq(cashRegistersTable.date, date)).limit(1);
  if (existing.length > 0) {
    res.status(409).json({ error: "Cash register already open for today" });
    return;
  }

  const { openingBalance = 0, notes } = req.body;
  const [register] = await db.insert(cashRegistersTable).values({
    date,
    openedBy: req.user!.id,
    openingBalance: String(openingBalance),
    notes,
  }).returning();

  res.status(201).json(registerDto(register!));
});

// POST /api/cash-register/:id/close  — close register
router.post("/:id/close", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const [register] = await db.select().from(cashRegistersTable).where(eq(cashRegistersTable.id, String(req.params['id']))).limit(1);
  if (!register) { res.status(404).json({ error: "Not found" }); return; }
  if (register.status === "closed") { res.status(409).json({ error: "Already closed" }); return; }

  const { closingBalance, notes } = req.body;

  const [updated] = await db.update(cashRegistersTable).set({
    status: "closed",
    closedAt: new Date(),
    closingBalance: closingBalance !== undefined ? String(closingBalance) : null,
    notes: notes ?? register.notes,
  }).where(eq(cashRegistersTable.id, register.id)).returning();

  res.json(registerDto(updated!));
});

// POST /api/cash-register/:id/transactions  — add expense or manual income
router.post("/:id/transactions", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { type, amount, description, paymentMethod, appointmentId } = req.body;
  if (!type || amount === undefined || !description) {
    res.status(400).json({ error: "type, amount, description are required" });
    return;
  }

  const [register] = await db.select().from(cashRegistersTable).where(eq(cashRegistersTable.id, String(req.params['id']))).limit(1);
  if (!register) { res.status(404).json({ error: "Register not found" }); return; }

  const [tx] = await db.insert(cashTransactionsTable).values({
    registerId: register.id,
    type,
    amount: String(amount),
    description,
    paymentMethod: paymentMethod ?? null,
    appointmentId: appointmentId ?? null,
    createdBy: req.user!.id,
  }).returning();

  res.status(201).json({
    ...tx,
    amount: parseFloat(String(tx!.amount)),
  });
});

// DELETE /api/cash-register/transactions/:txId  — remove a manual transaction
router.delete("/transactions/:txId", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  await db.delete(cashTransactionsTable).where(eq(cashTransactionsTable.id, String(req.params['txId'])));
  res.status(204).send();
});

export default router;
