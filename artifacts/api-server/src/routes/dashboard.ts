import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import {
  appointmentsTable,
  paymentsTable,
  clientsTable,
  productsTable,
  servicesTable,
  appointmentServicesTable,
  professionalsTable,
  usersTable,
} from "@workspace/db";
import { eq, sql, and, gte, lte } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router = Router();

function getPeriodRange(period: string): { from: Date; to: Date } {
  const now = new Date();
  const to = new Date(now);
  to.setHours(23, 59, 59, 999);

  if (period === "today") {
    const from = new Date(now);
    from.setHours(0, 0, 0, 0);
    return { from, to };
  }
  if (period === "week") {
    const from = new Date(now);
    from.setDate(from.getDate() - 6);
    from.setHours(0, 0, 0, 0);
    return { from, to };
  }
  // month
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  return { from, to };
}

// GET /api/dashboard/stats
router.get("/stats", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const period = (req.query.period as string) ?? "today";
  const { from, to } = getPeriodRange(period);

  const [stats] = await db
    .select({
      totalAppointments: sql<number>`count(*)::int`,
      completedAppointments: sql<number>`count(*) filter (where ${appointmentsTable.status} = 'completed')::int`,
      cancelledAppointments: sql<number>`count(*) filter (where ${appointmentsTable.status} = 'cancelled')::int`,
      pendingAppointments: sql<number>`count(*) filter (where ${appointmentsTable.status} in ('pending', 'confirmed'))::int`,
    })
    .from(appointmentsTable)
    .where(
      and(
        gte(appointmentsTable.scheduledAt, from),
        lte(appointmentsTable.scheduledAt, to),
      ),
    );

  const [revenueRow] = await db
    .select({ total: sql<number>`coalesce(sum(amount), 0)::float` })
    .from(paymentsTable)
    .innerJoin(appointmentsTable, eq(paymentsTable.appointmentId, appointmentsTable.id))
    .where(
      and(
        eq(paymentsTable.status, "paid"),
        gte(appointmentsTable.scheduledAt, from),
        lte(appointmentsTable.scheduledAt, to),
      ),
    );

  const [clientRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(clientsTable)
    .where(gte(clientsTable.createdAt, from));

  const [lowStockRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(productsTable)
    .where(sql`${productsTable.stockQuantity} <= ${productsTable.minStock}`);

  res.json({
    totalAppointments: stats?.totalAppointments ?? 0,
    completedAppointments: stats?.completedAppointments ?? 0,
    cancelledAppointments: stats?.cancelledAppointments ?? 0,
    pendingAppointments: stats?.pendingAppointments ?? 0,
    totalRevenue: revenueRow?.total ?? 0,
    newClients: clientRow?.count ?? 0,
    lowStockProducts: lowStockRow?.count ?? 0,
  });
});

// GET /api/dashboard/appointments-by-day
router.get("/appointments-by-day", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
  thirtyDaysAgo.setHours(0, 0, 0, 0);

  const rows = await db
    .select({
      date: sql<string>`date(${appointmentsTable.scheduledAt})::text`,
      count: sql<number>`count(*)::int`,
    })
    .from(appointmentsTable)
    .where(gte(appointmentsTable.scheduledAt, thirtyDaysAgo))
    .groupBy(sql`date(${appointmentsTable.scheduledAt})`)
    .orderBy(sql`date(${appointmentsTable.scheduledAt})`);

  res.json(rows);
});

// GET /api/dashboard/top-services
router.get("/top-services", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const rows = await db
    .select({
      serviceId: appointmentServicesTable.serviceId,
      serviceName: appointmentServicesTable.serviceName,
      count: sql<number>`count(*)::int`,
    })
    .from(appointmentServicesTable)
    .innerJoin(appointmentsTable, eq(appointmentServicesTable.appointmentId, appointmentsTable.id))
    .where(gte(appointmentsTable.scheduledAt, monthStart))
    .groupBy(appointmentServicesTable.serviceId, appointmentServicesTable.serviceName)
    .orderBy(sql`count(*) desc`)
    .limit(10);

  res.json(rows);
});

// GET /api/dashboard/professional-stats
router.get("/professional-stats", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const period = (req.query.period as string) ?? "month";
  const { from, to } = getPeriodRange(period === "week" ? "week" : "month");

  const rows = await db
    .select({
      professionalId: appointmentsTable.professionalId,
      appointmentsCount: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(${paymentsTable.amount}), 0)::float`,
    })
    .from(appointmentsTable)
    .leftJoin(paymentsTable, and(eq(paymentsTable.appointmentId, appointmentsTable.id), eq(paymentsTable.status, "paid")))
    .where(
      and(
        eq(appointmentsTable.status, "completed"),
        gte(appointmentsTable.scheduledAt, from),
        lte(appointmentsTable.scheduledAt, to),
      ),
    )
    .groupBy(appointmentsTable.professionalId);

  const enriched = await Promise.all(
    rows.map(async (row) => {
      const [prof] = await db.select().from(professionalsTable).where(eq(professionalsTable.id, row.professionalId!)).limit(1);
      const [user] = prof ? await db.select().from(usersTable).where(eq(usersTable.id, prof.userId)).limit(1) : [undefined];
      return {
        professionalId: row.professionalId,
        professionalName: user?.name ?? "Unknown",
        appointmentsCount: row.appointmentsCount,
        revenue: row.revenue,
      };
    }),
  );

  res.json(enriched);
});

export default router;
