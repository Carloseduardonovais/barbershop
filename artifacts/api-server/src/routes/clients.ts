import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { usersTable, clientsTable } from "@workspace/db";
import { eq, ilike, or, sql } from "drizzle-orm";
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
    avatarUrl: user?.avatarUrl ?? null,
    birthDate: client.birthDate ?? null,
    notes: client.notes ?? null,
    totalVisits: client.totalVisits,
    lastVisitAt: client.lastVisitAt ?? null,
    createdAt: client.createdAt,
  };
}

// GET /api/clients
router.get("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { search, page = "1", limit = "20" } = req.query;
  const pageNum = Math.max(1, parseInt(page as string, 10));
  const limitNum = Math.min(100, parseInt(limit as string, 10));
  const offset = (pageNum - 1) * limitNum;

  let clientsQuery = db.select().from(clientsTable).innerJoin(usersTable, eq(clientsTable.userId, usersTable.id));

  if (search) {
    clientsQuery = clientsQuery.where(
      or(
        ilike(usersTable.name, `%${search}%`),
        ilike(usersTable.email, `%${search}%`),
        ilike(usersTable.phone, `%${search}%`),
      ) as any,
    ) as any;
  }

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(clientsTable)
    .innerJoin(usersTable, eq(clientsTable.userId, usersTable.id));

  const rows = await clientsQuery.limit(limitNum).offset(offset);

  const data = await Promise.all(rows.map((r) => clientDto(r.clients)));
  res.json({ data, total: count, page: pageNum, limit: limitNum });
});

// POST /api/clients
router.post("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, email, password, phone, birthDate, notes } = req.body;
  if (!name || !email || !password || !phone) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  const { hashPassword } = await import("../services/auth");
  const passwordHash = await hashPassword(password);
  const [user] = await db.insert(usersTable).values({ name, email, passwordHash, phone, role: "client" }).returning();
  if (!user) { res.status(500).json({ error: "Failed to create user" }); return; }

  const [client] = await db.insert(clientsTable).values({ userId: user.id, birthDate, notes }).returning();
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

// GET /api/clients/:id
router.get("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, String(req.params['id']))).limit(1);
  if (!client) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await clientDto(client));
});

// PUT /api/clients/:id
router.put("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, phone, birthDate, avatarUrl } = req.body;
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
    updatedAt: new Date(),
  }).where(eq(clientsTable.id, client.id));

  const [updated] = await db.select().from(clientsTable).where(eq(clientsTable.id, client.id)).limit(1);
  res.json(await clientDto(updated!));
});

export default router;
