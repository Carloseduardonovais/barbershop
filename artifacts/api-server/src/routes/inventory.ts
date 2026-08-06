import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { productsTable, productMovementsTable } from "@workspace/db";
import { eq, lte, sql } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { ObjectStorageService } from "../lib/objectStorage";
import { RequestUploadUrlBody, RequestUploadUrlResponse } from "@workspace/api-zod";

const objectStorageService = new ObjectStorageService();

const router = Router();

function productDto(p: typeof productsTable.$inferSelect) {
  return {
    id: p.id,
    name: p.name,
    description: p.description ?? null,
    category: p.category,
    imageUrl: p.imageUrl ?? null,
    sku: p.sku ?? null,
    unit: p.unit,
    stockQuantity: Number(p.stockQuantity),
    minStock: Number(p.minStock),
    costPrice: Number(p.costPrice),
    salePrice: p.salePrice ? Number(p.salePrice) : null,
    active: p.active,
    createdAt: p.createdAt,
  };
}

// POST /api/inventory/upload-image — upload product image to object storage
router.post("/upload-image", requireAuth, requireAdmin, async (req: Request, res: Response) => {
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

// GET /api/inventory
router.get("/", async (req: Request, res: Response) => {
  const { lowStock } = req.query;
  const products = lowStock === "true"
    ? await db.select().from(productsTable).where(
        sql`${productsTable.stockQuantity} <= ${productsTable.minStock}`,
      )
    : await db.select().from(productsTable);
  res.json(products.map(productDto));
});

// POST /api/inventory
router.post("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, description, category, imageUrl, sku, unit, minStock, costPrice, salePrice } = req.body;
  if (!name || !category || !unit || minStock === undefined || costPrice === undefined) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }
  const [p] = await db.insert(productsTable).values({
    name, description: description ?? null, category, imageUrl: imageUrl ?? null, sku, unit,
    minStock: String(minStock),
    costPrice: String(costPrice),
    salePrice: salePrice !== undefined ? String(salePrice) : null,
  }).returning();
  res.status(201).json(productDto(p!));
});

// GET /api/inventory/:id
router.get("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const [p] = await db.select().from(productsTable).where(eq(productsTable.id, String(req.params['id']))).limit(1);
  if (!p) { res.status(404).json({ error: "Not found" }); return; }
  res.json(productDto(p));
});

// PUT /api/inventory/:id
router.put("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, description, category, imageUrl, sku, unit, minStock, costPrice, salePrice, active } = req.body;
  await db.update(productsTable).set({
    ...(name !== undefined && { name }),
    ...(description !== undefined && { description }),
    ...(category !== undefined && { category }),
    ...(imageUrl !== undefined && { imageUrl }),
    ...(sku !== undefined && { sku }),
    ...(unit !== undefined && { unit }),
    ...(minStock !== undefined && { minStock: String(minStock) }),
    ...(costPrice !== undefined && { costPrice: String(costPrice) }),
    ...(salePrice !== undefined && { salePrice: String(salePrice) }),
    ...(active !== undefined && { active }),
    updatedAt: new Date(),
  }).where(eq(productsTable.id, String(req.params['id'])));
  const [updated] = await db.select().from(productsTable).where(eq(productsTable.id, String(req.params['id']))).limit(1);
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(productDto(updated));
});

// DELETE /api/inventory/:id
router.delete("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  await db.delete(productsTable).where(eq(productsTable.id, String(req.params['id'])));
  res.status(204).end();
});

// GET /api/inventory/:id/movements
router.get("/:id/movements", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const movements = await db
    .select()
    .from(productMovementsTable)
    .where(eq(productMovementsTable.productId, String(req.params['id'])))
    .orderBy(productMovementsTable.createdAt);
  res.json(movements.map((m) => ({
    id: m.id,
    productId: m.productId,
    type: m.type,
    quantity: Number(m.quantity),
    reason: m.reason,
    appointmentId: m.appointmentId ?? null,
    performedBy: m.performedBy ?? null,
    createdAt: m.createdAt,
  })));
});

// POST /api/inventory/:id/movements
router.post("/:id/movements", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { type, quantity, reason } = req.body;
  if (!type || quantity === undefined || !reason) {
    res.status(400).json({ error: "type, quantity, and reason are required" });
    return;
  }

  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, String(req.params['id']))).limit(1);
  if (!product) { res.status(404).json({ error: "Not found" }); return; }

  // Validate stock won't go negative on out movements
  const newQty = type === "in"
    ? Number(product.stockQuantity) + quantity
    : type === "out"
    ? Number(product.stockQuantity) - quantity
    : quantity; // adjustment = set to value

  if (type === "out" && newQty < 0) {
    res.status(400).json({ error: "Insufficient stock" });
    return;
  }

  const [movement] = await db.insert(productMovementsTable).values({
    productId: product.id,
    type,
    quantity: String(quantity),
    reason,
    performedBy: req.user!.id,
  }).returning();

  await db.update(productsTable).set({ stockQuantity: String(newQty), updatedAt: new Date() })
    .where(eq(productsTable.id, product.id));

  res.status(201).json({
    id: movement!.id,
    productId: movement!.productId,
    type: movement!.type,
    quantity: Number(movement!.quantity),
    reason: movement!.reason,
    appointmentId: movement!.appointmentId ?? null,
    performedBy: movement!.performedBy ?? null,
    createdAt: movement!.createdAt,
  });
});

export default router;
