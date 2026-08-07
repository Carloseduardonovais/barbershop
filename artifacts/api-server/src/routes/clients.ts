import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { usersTable, clientsTable, appointmentsTable, appointmentServicesTable } from "@workspace/db";
import { eq, ilike, or, sql, desc, and, gte, lt, isNotNull, lte } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router = Router();

async function clientDto(client: typeof clientsTable.$inferSelect) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, client.userId)).limit(1);
  return {
    id: client.id,
    userId: client.userId,
    name: user?.name ?? "",
    email: user?.email ?? "",
    phone: user?.phone ?? "",
    whatsapp: client.whatsapp ?? null,
    avatarUrl: user?.avatarUrl ?? null,
    birthDate: client.birthDate ?? null,
    notes: client.notes ?? null,
    privateNotes: client.privateNotes ?? null,
    isActive: client.isActive,
    totalVisits: client.totalVisits,
    lastVisitAt: client.lastVisitAt ?? null,
    createdAt: client.createdAt,
  };
}

// GET /api/clients
router.get("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { search, page = "1", limit = "20", isActive } = req.query;
  const pageNum = Math.max(1, parseInt(page as string, 10));
  const limitNum = Math.min(100, parseInt(limit as string, 10));
  const offset = (pageNum - 1) * limitNum;

  const conditions: any[] = [];

  if (search) {
    conditions.push(
      or(
        ilike(usersTable.name, `%${search}%`),
        ilike(usersTable.email, `%${search}%`),
        ilike(usersTable.phone, `%${search}%`),
        ilike(clientsTable.whatsapp, `%${search}%`),
      ),
    );
  }

  if (isActive !== undefined) {
    conditions.push(eq(clientsTable.isActive, isActive === "true"));
  }

  const baseQuery = db
    .select()
    .from(clientsTable)
    .innerJoin(usersTable, eq(clientsTable.userId, usersTable.id));

  const filteredQuery = conditions.length
    ? (baseQuery.where(conditions.length === 1 ? conditions[0] : and(...conditions)) as any)
    : baseQuery;

  const countQuery = db
    .select({ count: sql<number>`count(*)::int` })
    .from(clientsTable)
    .innerJoin(usersTable, eq(clientsTable.userId, usersTable.id));

  const filteredCountQuery = conditions.length
    ? (countQuery.where(conditions.length === 1 ? conditions[0] : and(...conditions)) as any)
    : countQuery;

  const [[{ count }], rows] = await Promise.all([
    filteredCountQuery,
    filteredQuery.orderBy(desc(clientsTable.lastVisitAt)).limit(limitNum).offset(offset),
  ]);

  const data = await Promise.all(rows.map((r: any) => clientDto(r.clients)));
  res.json({ data, total: count, page: pageNum, limit: limitNum });
});

// POST /api/clients
router.post("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, email, password, phone, whatsapp, birthDate, notes, privateNotes } = req.body;
  if (!name || !email || !password || !phone) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  const { hashPassword } = await import("../services/auth");
  const passwordHash = await hashPassword(password);
  const [user] = await db.insert(usersTable).values({ name, email, passwordHash, phone, role: "client" }).returning();
  if (!user) { res.status(500).json({ error: "Failed to create user" }); return; }

  const [client] = await db.insert(clientsTable).values({ userId: user.id, birthDate, notes, privateNotes, whatsapp }).returning();
  res.status(201).json(await clientDto(client!));
});

// GET /api/clients/me
router.get("/me", requireAuth, async (req: Request, res: Response) => {
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.userId, req.user!.id)).limit(1);
  if (!client) { res.status(404).json({ error: "Client profile not found" }); return; }
  res.json(await clientDto(client));
});

// PUT /api/clients/me
router.put("/me", requireAuth, async (req: Request, res: Response) => {
  const { name, phone, birthDate, avatarUrl } = req.body;
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.userId, req.user!.id)).limit(1);
  if (!client) { res.status(404).json({ error: "Client profile not found" }); return; }

  if (name !== undefined || phone !== undefined || avatarUrl !== undefined) {
    await db.update(usersTable).set({
      ...(name !== undefined && { name }),
      ...(phone !== undefined && { phone }),
      ...(avatarUrl !== undefined && { avatarUrl }),
      updatedAt: new Date(),
    }).where(eq(usersTable.id, req.user!.id));
  }

  if (birthDate !== undefined) {
    await db.update(clientsTable).set({ birthDate, updatedAt: new Date() }).where(eq(clientsTable.id, client.id));
  }

  const [updated] = await db.select().from(clientsTable).where(eq(clientsTable.id, client.id)).limit(1);
  res.json(await clientDto(updated!));
});

// GET /api/clients/:id/profile  — full CRM profile (admin only)
router.get("/:id/profile", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const clientId = String(req.params['id']);
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, clientId)).limit(1);
  if (!client) { res.status(404).json({ error: "Not found" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, client.userId)).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  // All appointments with services
  const appointments = await db
    .select()
    .from(appointmentsTable)
    .where(eq(appointmentsTable.clientId, clientId))
    .orderBy(desc(appointmentsTable.scheduledAt));

  const appointmentIds = appointments.map((a) => a.id);
  const allServices = appointmentIds.length
    ? await db.select().from(appointmentServicesTable).where(
        sql`${appointmentServicesTable.appointmentId} = ANY(${sql.raw(`ARRAY[${appointmentIds.map((id) => `'${id}'`).join(",")}]::text[]`)})`,
      )
    : [];

  // Compute CRM metrics
  const completedAppts = appointments.filter((a) => a.status === "completed" || a.status === "in_progress");
  const totalSpent = completedAppts.reduce((sum, a) => sum + parseFloat(a.totalPrice ?? "0"), 0);
  const averageTicket = completedAppts.length > 0 ? totalSpent / completedAppts.length : 0;

  // Return frequency: avg days between completed visits
  let returnFrequencyDays: number | null = null;
  if (completedAppts.length >= 2) {
    const sorted = [...completedAppts].sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
    let totalDays = 0;
    for (let i = 1; i < sorted.length; i++) {
      const diff = (new Date(sorted[i].scheduledAt).getTime() - new Date(sorted[i - 1].scheduledAt).getTime()) / (1000 * 60 * 60 * 24);
      totalDays += diff;
    }
    returnFrequencyDays = Math.round(totalDays / (sorted.length - 1));
  }

  // Next appointment
  const now = new Date();
  const nextAppointment = appointments.find(
    (a) => new Date(a.scheduledAt) > now && a.status !== "cancelled" && a.status !== "no_show",
  ) ?? null;

  // Build appointment history with their services
  const historyWithServices = appointments.slice(0, 20).map((appt) => {
    const services = allServices.filter((s) => s.appointmentId === appt.id);
    return {
      id: appt.id,
      scheduledAt: appt.scheduledAt,
      endsAt: appt.endsAt,
      status: appt.status,
      totalPrice: appt.totalPrice,
      paymentMethod: appt.paymentMethod,
      notes: appt.notes,
      services: services.map((s) => ({
        serviceName: s.serviceName,
        priceAtTime: s.priceAtTime,
        durationMinutes: s.durationMinutes,
      })),
    };
  });

  res.json({
    // Base info
    id: client.id,
    userId: client.userId,
    name: user.name,
    email: user.email,
    phone: user.phone ?? "",
    whatsapp: client.whatsapp ?? null,
    avatarUrl: user.avatarUrl ?? null,
    birthDate: client.birthDate ?? null,
    notes: client.notes ?? null,
    privateNotes: client.privateNotes ?? null,
    isActive: client.isActive,
    createdAt: client.createdAt,
    // CRM metrics
    totalVisits: client.totalVisits,
    lastVisitAt: client.lastVisitAt ?? null,
    totalSpent,
    averageTicket,
    returnFrequencyDays,
    nextAppointment: nextAppointment
      ? {
          id: nextAppointment.id,
          scheduledAt: nextAppointment.scheduledAt,
          endsAt: nextAppointment.endsAt,
          status: nextAppointment.status,
          totalPrice: nextAppointment.totalPrice,
          services: allServices
            .filter((s) => s.appointmentId === nextAppointment.id)
            .map((s) => ({ serviceName: s.serviceName, durationMinutes: s.durationMinutes })),
        }
      : null,
    // History (last 20)
    appointmentHistory: historyWithServices,
  });
});

// GET /api/clients/:id
router.get("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, String(req.params['id']))).limit(1);
  if (!client) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await clientDto(client));
});

// PUT /api/clients/:id
router.put("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, phone, whatsapp, birthDate, avatarUrl, notes, privateNotes, isActive } = req.body;
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, String(req.params['id']))).limit(1);
  if (!client) { res.status(404).json({ error: "Not found" }); return; }

  if (name !== undefined || phone !== undefined || avatarUrl !== undefined) {
    await db.update(usersTable).set({
      ...(name !== undefined && { name }),
      ...(phone !== undefined && { phone }),
      ...(avatarUrl !== undefined && { avatarUrl }),
      updatedAt: new Date(),
    }).where(eq(usersTable.id, client.userId));
  }

  await db.update(clientsTable).set({
    ...(birthDate !== undefined && { birthDate }),
    ...(notes !== undefined && { notes }),
    ...(privateNotes !== undefined && { privateNotes }),
    ...(whatsapp !== undefined && { whatsapp }),
    ...(isActive !== undefined && { isActive }),
    updatedAt: new Date(),
  }).where(eq(clientsTable.id, client.id));

  const [updated] = await db.select().from(clientsTable).where(eq(clientsTable.id, client.id)).limit(1);
  res.json(await clientDto(updated!));
});

// GET /api/clients/retention — at-risk, never-returned, and upcoming birthdays
router.get("/retention", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const now = new Date();

  // At-risk: haven't visited in 30-90 days
  const inactiveFrom = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  const inactiveTo   = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const atRiskClients = await db
    .select()
    .from(clientsTable)
    .where(
      and(
        isNotNull(clientsTable.lastVisitAt),
        gte(clientsTable.lastVisitAt, inactiveFrom),
        lte(clientsTable.lastVisitAt, inactiveTo),
        eq(clientsTable.isActive, true),
      ) as any,
    )
    .orderBy(desc(clientsTable.lastVisitAt))
    .limit(20);

  // Never returned: only 1 visit, lastVisitAt > 14 days ago
  const neverReturnedCutoff = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  const neverReturnedClients = await db
    .select()
    .from(clientsTable)
    .where(
      and(
        eq(clientsTable.totalVisits, 1),
        isNotNull(clientsTable.lastVisitAt),
        lt(clientsTable.lastVisitAt, neverReturnedCutoff),
        eq(clientsTable.isActive, true),
      ) as any,
    )
    .limit(20);

  // Upcoming birthdays — next 7 days
  const birthdayClients: any[] = [];
  for (let d = 0; d <= 7; d++) {
    const day = new Date(now.getTime() + d * 24 * 60 * 60 * 1000);
    const mm = String(day.getMonth() + 1).padStart(2, "0");
    const dd = String(day.getDate()).padStart(2, "0");
    const monthDay = `${mm}-${dd}`;
    const rows = await db
      .select()
      .from(clientsTable)
      .where(
        and(
          isNotNull(clientsTable.birthDate),
          sql`RIGHT(${clientsTable.birthDate}, 5) = ${monthDay}`,
          eq(clientsTable.isActive, true),
        ) as any,
      );
    for (const c of rows) {
      birthdayClients.push({ ...c, daysUntilBirthday: d });
    }
  }

  // Resolve user info for all lists
  const resolveList = async (list: typeof clientsTable.$inferSelect[]) => {
    return Promise.all(list.map(async (c) => {
      const [u] = await db.select().from(usersTable).where(eq(usersTable.id, c.userId)).limit(1);
      const daysSince = c.lastVisitAt
        ? Math.floor((now.getTime() - new Date(c.lastVisitAt).getTime()) / (1000 * 60 * 60 * 24))
        : null;
      return {
        id: c.id,
        name: u?.name ?? "",
        phone: u?.phone ?? "",
        whatsapp: c.whatsapp ?? null,
        totalVisits: c.totalVisits,
        lastVisitAt: c.lastVisitAt ?? null,
        daysSinceLastVisit: daysSince,
        birthDate: c.birthDate ?? null,
      };
    }));
  };

  const resolveBirthdays = async (list: any[]) => {
    return Promise.all(list.map(async (c) => {
      const [u] = await db.select().from(usersTable).where(eq(usersTable.id, c.userId)).limit(1);
      return {
        id: c.id,
        name: u?.name ?? "",
        phone: u?.phone ?? "",
        whatsapp: c.whatsapp ?? null,
        birthDate: c.birthDate,
        daysUntilBirthday: c.daysUntilBirthday,
      };
    }));
  };

  res.json({
    atRisk: await resolveList(atRiskClients),
    neverReturned: await resolveList(neverReturnedClients),
    birthdays: await resolveBirthdays(birthdayClients),
  });
});

export default router;
