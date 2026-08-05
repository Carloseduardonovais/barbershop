import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { servicesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router = Router();

function serviceDto(s: typeof servicesTable.$inferSelect) {
  return {
    id: s.id,
    name: s.name,
    category: s.category,
    description: s.description ?? null,
    price: Number(s.price),
    durationMinutes: s.durationMinutes,
    active: s.active,
  };
}

// GET /api/services
router.get("/", async (req: Request, res: Response) => {
  const { category, active } = req.query;
  const conditions = [];
  if (category) conditions.push(eq(servicesTable.category, category as any));
  if (active !== undefined) conditions.push(eq(servicesTable.active, active === "true"));

  const services = conditions.length > 0
    ? await db.select().from(servicesTable).where(and(...conditions) as any)
    : await db.select().from(servicesTable);

  res.json(services.map(serviceDto));
});

// POST /api/services
router.post("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, category, description, price, durationMinutes } = req.body;
  if (!name || !category || price === undefined || !durationMinutes) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }
  const [svc] = await db.insert(servicesTable).values({ name, category, description, price: String(price), durationMinutes }).returning();
  res.status(201).json(serviceDto(svc!));
});

// GET /api/services/:id
router.get("/:id", async (req: Request, res: Response) => {
  const [svc] = await db.select().from(servicesTable).where(eq(servicesTable.id, String(req.params['id']))).limit(1);
  if (!svc) { res.status(404).json({ error: "Not found" }); return; }
  res.json(serviceDto(svc));
});

// PUT /api/services/:id
router.put("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, category, description, price, durationMinutes, active } = req.body;
  await db.update(servicesTable).set({
    ...(name !== undefined && { name }),
    ...(category !== undefined && { category }),
    ...(description !== undefined && { description }),
    ...(price !== undefined && { price: String(price) }),
    ...(durationMinutes !== undefined && { durationMinutes }),
    ...(active !== undefined && { active }),
    updatedAt: new Date(),
  }).where(eq(servicesTable.id, String(req.params['id'])));

  const [updated] = await db.select().from(servicesTable).where(eq(servicesTable.id, String(req.params['id']))).limit(1);
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(serviceDto(updated));
});

// DELETE /api/services/:id
router.delete("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  await db.update(servicesTable).set({ active: false }).where(eq(servicesTable.id, String(req.params['id'])));
  res.status(204).end();
});

export default router;
