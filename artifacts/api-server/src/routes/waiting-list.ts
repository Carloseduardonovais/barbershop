import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { waitingListTable, servicesTable, professionalsTable, usersTable } from "@workspace/db";
import { eq, and, inArray, sql, desc } from "drizzle-orm";
import { requireAuth, requireAdmin, requireProfessional } from "../middlewares/auth";

const router = Router();

async function waitingDto(entry: typeof waitingListTable.$inferSelect) {
  const [service] = entry.serviceId
    ? await db.select({ id: servicesTable.id, name: servicesTable.name }).from(servicesTable).where(eq(servicesTable.id, entry.serviceId!)).limit(1)
    : [null];

  let professionalName: string | null = null;
  if (entry.professionalId) {
    const [prof] = await db
      .select({ name: usersTable.name })
      .from(professionalsTable)
      .innerJoin(usersTable, eq(professionalsTable.userId, usersTable.id))
      .where(eq(professionalsTable.id, entry.professionalId!))
      .limit(1);
    professionalName = prof?.name ?? null;
  }

  return {
    id: entry.id,
    name: entry.name,
    phone: entry.phone ?? null,
    notes: entry.notes ?? null,
    professionalId: entry.professionalId ?? null,
    professionalName,
    serviceId: entry.serviceId ?? null,
    serviceName: service?.name ?? null,
    position: entry.position,
    status: entry.status,
    calledAt: entry.calledAt ?? null,
    servedAt: entry.servedAt ?? null,
    createdAt: entry.createdAt,
  };
}

// GET /api/waiting-list  — active queue (waiting + called + serving)
router.get("/", requireAuth, requireProfessional, async (req: Request, res: Response) => {
  const { all } = req.query;
  const rows = all === "true"
    ? await db.select().from(waitingListTable).orderBy(waitingListTable.position, waitingListTable.createdAt)
    : await db.select().from(waitingListTable)
        .where(inArray(waitingListTable.status, ["waiting", "called", "serving"] as any[]))
        .orderBy(waitingListTable.position, waitingListTable.createdAt);

  res.json(await Promise.all(rows.map(waitingDto)));
});

// POST /api/waiting-list  — add person to queue
router.post("/", requireAuth, requireProfessional, async (req: Request, res: Response) => {
  const { name, phone, professionalId, serviceId, notes } = req.body;
  if (!name) { res.status(400).json({ error: "name is required" }); return; }

  // Assign next position
  const [{ maxPos }] = await db
    .select({ maxPos: sql<number>`coalesce(max(${waitingListTable.position}), 0)` })
    .from(waitingListTable)
    .where(inArray(waitingListTable.status, ["waiting", "called", "serving"] as any[]));

  const [entry] = await db.insert(waitingListTable).values({
    name, phone, professionalId: professionalId ?? null, serviceId: serviceId ?? null,
    notes, position: maxPos + 1,
  }).returning();

  res.status(201).json(await waitingDto(entry!));
});

// PATCH /api/waiting-list/:id/call  — call a person (→ called)
router.patch("/:id/call", requireAuth, requireProfessional, async (req: Request, res: Response) => {
  const [entry] = await db.select().from(waitingListTable).where(eq(waitingListTable.id, String(req.params['id']))).limit(1);
  if (!entry) { res.status(404).json({ error: "Not found" }); return; }

  const [updated] = await db.update(waitingListTable)
    .set({ status: "called", calledAt: new Date() })
    .where(eq(waitingListTable.id, entry.id))
    .returning();

  res.json(await waitingDto(updated!));
});

// PATCH /api/waiting-list/:id/serve  — mark as serving (→ serving)
router.patch("/:id/serve", requireAuth, requireProfessional, async (req: Request, res: Response) => {
  const [entry] = await db.select().from(waitingListTable).where(eq(waitingListTable.id, String(req.params['id']))).limit(1);
  if (!entry) { res.status(404).json({ error: "Not found" }); return; }

  const [updated] = await db.update(waitingListTable)
    .set({ status: "serving" })
    .where(eq(waitingListTable.id, entry.id))
    .returning();

  res.json(await waitingDto(updated!));
});

// PATCH /api/waiting-list/:id/done  — mark as served (→ served)
router.patch("/:id/done", requireAuth, requireProfessional, async (req: Request, res: Response) => {
  const [entry] = await db.select().from(waitingListTable).where(eq(waitingListTable.id, String(req.params['id']))).limit(1);
  if (!entry) { res.status(404).json({ error: "Not found" }); return; }

  const [updated] = await db.update(waitingListTable)
    .set({ status: "served", servedAt: new Date() })
    .where(eq(waitingListTable.id, entry.id))
    .returning();

  res.json(await waitingDto(updated!));
});

// PATCH /api/waiting-list/:id/cancel  — remove from queue (→ cancelled)
router.patch("/:id/cancel", requireAuth, requireProfessional, async (req: Request, res: Response) => {
  const [entry] = await db.select().from(waitingListTable).where(eq(waitingListTable.id, String(req.params['id']))).limit(1);
  if (!entry) { res.status(404).json({ error: "Not found" }); return; }

  const [updated] = await db.update(waitingListTable)
    .set({ status: "cancelled" })
    .where(eq(waitingListTable.id, entry.id))
    .returning();

  res.json(await waitingDto(updated!));
});

// DELETE /api/waiting-list/:id  (admin only)
router.delete("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  await db.delete(waitingListTable).where(eq(waitingListTable.id, String(req.params['id'])));
  res.status(204).send();
});

export default router;
