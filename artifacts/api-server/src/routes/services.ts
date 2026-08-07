import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { servicesTable } from "@workspace/db";
import { eq, and, asc } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router = Router();

function serviceDto(s: typeof servicesTable.$inferSelect) {
  return {
    id: s.id,
    name: s.name,
    category: s.category,
    description: s.description ?? null,
    imageUrl: (s as any).imageUrl ?? null,
    price: Number(s.price),
    durationMinutes: s.durationMinutes,
    active: s.active,
    sortOrder: (s as any).sortOrder ?? 0,
  };
}

// GET /api/services
router.get("/", async (req: Request, res: Response) => {
  const { category, active } = req.query;
  const conditions = [];
  if (category) conditions.push(eq(servicesTable.category, category as string));
  if (active !== undefined) conditions.push(eq(servicesTable.active, active === "true"));

  const services = conditions.length > 0
    ? await db.select().from(servicesTable).where(and(...conditions) as any).orderBy(asc((servicesTable as any).sortOrder), asc(servicesTable.name))
    : await db.select().from(servicesTable).orderBy(asc((servicesTable as any).sortOrder), asc(servicesTable.name));

  res.json(services.map(serviceDto));
});

// GET /api/services/categories — distinct categories in use
router.get("/categories", async (_req: Request, res: Response) => {
  const rows = await db.selectDistinct({ category: servicesTable.category }).from(servicesTable).where(eq(servicesTable.active, true));
  res.json(rows.map(r => r.category).filter(Boolean));
});

// POST /api/services
router.post("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, category, description, imageUrl, price, durationMinutes, sortOrder } = req.body;
  if (!name || !category || price === undefined || !durationMinutes) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }
  const [svc] = await db.insert(servicesTable).values({
    name, category, description,
    imageUrl: imageUrl ?? null,
    price: String(price),
    durationMinutes,
    sortOrder: sortOrder ?? 0,
  } as any).returning();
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
  const { name, category, description, imageUrl, price, durationMinutes, active, sortOrder } = req.body;
  await db.update(servicesTable).set({
    ...(name !== undefined && { name }),
    ...(category !== undefined && { category }),
    ...(description !== undefined && { description }),
    ...(imageUrl !== undefined && { imageUrl }),
    ...(price !== undefined && { price: String(price) }),
    ...(durationMinutes !== undefined && { durationMinutes }),
    ...(active !== undefined && { active }),
    ...(sortOrder !== undefined && { sortOrder }),
    updatedAt: new Date(),
  } as any).where(eq(servicesTable.id, String(req.params['id'])));

  const [updated] = await db.select().from(servicesTable).where(eq(servicesTable.id, String(req.params['id']))).limit(1);
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(serviceDto(updated));
});

// DELETE /api/services/:id — hard delete (or deactivate)
router.delete("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  await db.update(servicesTable).set({ active: false } as any).where(eq(servicesTable.id, String(req.params['id'])));
  res.status(204).end();
});

export default router;
