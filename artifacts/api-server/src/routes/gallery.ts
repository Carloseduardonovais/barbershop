import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { galleryTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router = Router();

// GET /api/gallery — public
router.get("/", async (_req, res: Response) => {
  const items = await db
    .select()
    .from(galleryTable)
    .where(eq(galleryTable.active, true))
    .orderBy(asc(galleryTable.sortOrder), asc(galleryTable.createdAt));
  res.json(items);
});

// GET /api/gallery/all — admin (includes inactive)
router.get("/all", requireAuth, requireAdmin, async (_req, res: Response) => {
  const items = await db
    .select()
    .from(galleryTable)
    .orderBy(asc(galleryTable.sortOrder), asc(galleryTable.createdAt));
  res.json(items);
});

// POST /api/gallery
router.post("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { url, caption, sortOrder } = req.body;
  if (!url) { res.status(400).json({ error: "url is required" }); return; }
  const [item] = await db.insert(galleryTable).values({
    url,
    caption: caption ?? null,
    sortOrder: sortOrder ?? 0,
    active: true,
  }).returning();
  res.status(201).json(item);
});

// PUT /api/gallery/:id
router.put("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { url, caption, sortOrder, active } = req.body;
  const [item] = await db.select().from(galleryTable).where(eq(galleryTable.id, String(req.params["id"]))).limit(1);
  if (!item) { res.status(404).json({ error: "Not found" }); return; }

  await db.update(galleryTable).set({
    ...(url !== undefined && { url }),
    ...(caption !== undefined && { caption }),
    ...(sortOrder !== undefined && { sortOrder }),
    ...(active !== undefined && { active }),
  }).where(eq(galleryTable.id, item.id));

  const [updated] = await db.select().from(galleryTable).where(eq(galleryTable.id, item.id)).limit(1);
  res.json(updated);
});

// DELETE /api/gallery/:id
router.delete("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const [item] = await db.select().from(galleryTable).where(eq(galleryTable.id, String(req.params["id"]))).limit(1);
  if (!item) { res.status(404).json({ error: "Not found" }); return; }
  await db.delete(galleryTable).where(eq(galleryTable.id, item.id));
  res.json({ ok: true });
});

export default router;
