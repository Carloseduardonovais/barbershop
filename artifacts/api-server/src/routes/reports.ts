import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import {
  appointmentsTable,
  appointmentServicesTable,
  paymentsTable,
  clientsTable,
  usersTable,
  professionalsTable,
} from "@workspace/db";
import { eq, and, sql, gte, lte, inArray } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router = Router();

function parseRange(from?: string, to?: string) {
  const now = new Date();
  const toDate = to ? new Date(`${to}T23:59:59`) : now;
  const fromDate = from
    ? new Date(`${from}T00:00:00`)
    : new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
  return { fromDate, toDate };
}

function dateStr(d: Date) {
  return d.toISOString().slice(0, 10);
}

// GET /api/reports
router.get("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { from, to } = req.query as { from?: string; to?: string };
  const { fromDate, toDate } = parseRange(from, to);

  // ── Completed appointments in range ───────────────────────────────────────
  const completedAppts = await db
    .select()
    .from(appointmentsTable)
    .where(
      and(
        eq(appointmentsTable.status, "completed"),
        gte(appointmentsTable.scheduledAt, fromDate),
        lte(appointmentsTable.scheduledAt, toDate),
      ) as any,
    );

  const apptIds = completedAppts.map((a) => a.id);

  // ── Payments for those appointments ───────────────────────────────────────
  const payments =
    apptIds.length > 0
      ? await db
          .select()
          .from(paymentsTable)
          .where(inArray(paymentsTable.appointmentId, apptIds))
      : [];

  // ── Services breakdown ────────────────────────────────────────────────────
  const services =
    apptIds.length > 0
      ? await db
          .select()
          .from(appointmentServicesTable)
          .where(inArray(appointmentServicesTable.appointmentId, apptIds))
      : [];

  // ── Revenue by day ────────────────────────────────────────────────────────
  const revenueByDayMap: Record<string, { revenue: number; appointments: number }> = {};
  for (const appt of completedAppts) {
    const day = dateStr(new Date(appt.scheduledAt));
    if (!revenueByDayMap[day]) revenueByDayMap[day] = { revenue: 0, appointments: 0 };
    revenueByDayMap[day].appointments += 1;
    const apptPayments = payments.filter((p) => p.appointmentId === appt.id);
    revenueByDayMap[day].revenue += apptPayments.reduce((s, p) => s + Number(p.amount), 0);
    if (apptPayments.length === 0) {
      revenueByDayMap[day].revenue += Number(appt.totalPrice);
    }
  }
  // Fill all days in range
  const revenueByDay: { date: string; revenue: number; appointments: number }[] = [];
  const cursor = new Date(fromDate);
  while (cursor <= toDate) {
    const d = dateStr(cursor);
    revenueByDay.push({ date: d, ...(revenueByDayMap[d] ?? { revenue: 0, appointments: 0 }) });
    cursor.setDate(cursor.getDate() + 1);
  }

  // ── Top services ──────────────────────────────────────────────────────────
  const serviceMap: Record<string, { name: string; count: number; revenue: number }> = {};
  for (const s of services) {
    if (!serviceMap[s.serviceName]) serviceMap[s.serviceName] = { name: s.serviceName, count: 0, revenue: 0 };
    serviceMap[s.serviceName].count += 1;
    serviceMap[s.serviceName].revenue += Number(s.priceAtTime);
  }
  const topServices = Object.values(serviceMap)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  // ── Professional performance ───────────────────────────────────────────────
  const profMap: Record<string, { id: string; name: string; appointments: number; revenue: number }> = {};
  for (const appt of completedAppts) {
    if (!profMap[appt.professionalId]) {
      profMap[appt.professionalId] = { id: appt.professionalId, name: "", appointments: 0, revenue: 0 };
    }
    profMap[appt.professionalId].appointments += 1;
    const apptPay = payments.filter((p) => p.appointmentId === appt.id);
    profMap[appt.professionalId].revenue += apptPay.length > 0
      ? apptPay.reduce((s, p) => s + Number(p.amount), 0)
      : Number(appt.totalPrice);
  }
  // Resolve professional names
  const profIds = Object.keys(profMap);
  if (profIds.length > 0) {
    const profs = await db
      .select({ id: professionalsTable.id, userId: professionalsTable.userId })
      .from(professionalsTable)
      .where(inArray(professionalsTable.id, profIds));
    const userIds = profs.map((p) => p.userId);
    const profUsers = userIds.length > 0
      ? await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable).where(inArray(usersTable.id, userIds))
      : [];
    for (const prof of profs) {
      const u = profUsers.find((u) => u.id === prof.userId);
      if (profMap[prof.id]) profMap[prof.id].name = u?.name ?? "Profissional";
    }
  }
  const professionalStats = Object.values(profMap)
    .sort((a, b) => b.revenue - a.revenue)
    .map((p) => ({ ...p, averageTicket: p.appointments > 0 ? p.revenue / p.appointments : 0 }));

  // ── Peak hours ────────────────────────────────────────────────────────────
  const hourMap: Record<number, number> = {};
  for (const appt of completedAppts) {
    const h = new Date(appt.scheduledAt).getHours();
    hourMap[h] = (hourMap[h] ?? 0) + 1;
  }
  const peakHours = Array.from({ length: 14 }, (_, i) => i + 8).map((h) => ({
    hour: h,
    label: `${String(h).padStart(2, "0")}h`,
    count: hourMap[h] ?? 0,
  }));

  // ── Payment methods ───────────────────────────────────────────────────────
  const methodMap: Record<string, { count: number; amount: number }> = {};
  for (const p of payments) {
    const m = p.method ?? "other";
    if (!methodMap[m]) methodMap[m] = { count: 0, amount: 0 };
    methodMap[m].count += 1;
    methodMap[m].amount += Number(p.amount);
  }
  // Also count appointments without payment records
  for (const appt of completedAppts) {
    const hasPay = payments.some((p) => p.appointmentId === appt.id);
    if (!hasPay && appt.paymentMethod) {
      const m = appt.paymentMethod;
      if (!methodMap[m]) methodMap[m] = { count: 0, amount: 0 };
      methodMap[m].count += 1;
      methodMap[m].amount += Number(appt.totalPrice);
    }
  }
  const paymentMethods = Object.entries(methodMap).map(([method, v]) => ({ method, ...v }));

  // ── New vs returning clients ──────────────────────────────────────────────
  const clientIdsInPeriod = [...new Set(completedAppts.filter((a) => a.clientId).map((a) => a.clientId!))];
  let newClients = 0;
  let returningClients = 0;
  for (const cid of clientIdsInPeriod) {
    const [c] = await db.select({ totalVisits: clientsTable.totalVisits }).from(clientsTable).where(eq(clientsTable.id, cid)).limit(1);
    if (!c) continue;
    if (c.totalVisits <= 1) newClients++;
    else returningClients++;
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  const totalRevenue = payments.reduce((s, p) => s + Number(p.amount), 0) ||
    completedAppts.reduce((s, a) => s + Number(a.totalPrice), 0);
  const totalAppointments = completedAppts.length;
  const averageTicket = totalAppointments > 0 ? totalRevenue / totalAppointments : 0;

  res.json({
    summary: { totalRevenue, totalAppointments, averageTicket, newClients, returningClients },
    revenueByDay,
    topServices,
    professionalStats,
    peakHours,
    paymentMethods,
  });
});

export default router;
