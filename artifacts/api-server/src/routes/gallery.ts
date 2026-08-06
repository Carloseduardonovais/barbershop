import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { galleryTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { ObjectStorageService } from "../lib/objectStorage";
import { RequestUploadUrlBody, RequestUploadUrlResponse } from "@workspace/api-zod";

const objectStorageService = new ObjectStorageService();

const router = Router();

// POST /api/gallery/upload — upload image to object storage
router.post("/upload", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const parsed = RequestUploadUrlBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid fields (name, size, contentType required)" });
    return;
  }
  const { name, size, contentType } = parsed.data;
  if (size > 5 * 1024 * 1024) {
    res.status(400).json({ error: "Arquivo muito grande. Limite: 5 MB" });
    return;
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) {
    res.status(400).json({ error: "Formato inválido. Use JPEG, PNG ou WebP" });
    return;
  }
  try {
    const uploadURL = await objectStorageService.getObjectEntityUploadURL();
    const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
    res.json(RequestUploadUrlResponse.parse({ uploadURL, objectPath, metadata: { name, size, contentType } }));
  } catch (error) {
    res.status(500).json({ error: "Falha ao gerar URL de upload" });
  }
});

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
