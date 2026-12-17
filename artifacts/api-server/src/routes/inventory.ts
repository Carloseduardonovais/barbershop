import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import {
  productsTable,
  productMovementsTable,
  productCategoriesTable,
  productReservationsTable,
  appointmentsTable,
  usersTable,
} from "@workspace/db";
import { eq, lte, sql, and, or, isNull, inArray, sum, ne } from "drizzle-orm";
import { requireAuth, requireAdmin, requireProfessional, optionalAuth } from "../middlewares/auth";
import { ObjectStorageService } from "../lib/objectStorage";

const objectStorageService = new ObjectStorageService();
const router = Router();

// ── DTOs ───────────────────────────────────────────────────────────────────────

async function productDto(p: any) {
  // compute reserved qty from pending reservations
  const [reserved] = await db
    .select({ total: sql<string>`COALESCE(SUM(${productReservationsTable.quantity}), 0)` })
    .from(productReservationsTable)
    .where(
      and(
        eq(productReservationsTable.productId, p.id),
        eq(productReservationsTable.status, "pending"),
      ),
    );
  const reservedQty = Number(reserved?.total ?? 0);
  return {
    id: p.id,
    name: p.name,
    description: p.description ?? null,
    category: p.category,
    imageUrl: p.imageUrl ?? null,
    sku: p.sku ?? null,
    unit: p.unit,
    stockQuantity: Number(p.stockQuantity),
    reservedQuantity: reservedQty,
    availableQuantity: Math.max(0, Number(p.stockQuantity) - reservedQty),
    minStock: Number(p.minStock),
    costPrice: Number(p.costPrice),
    salePrice: p.salePrice ? Number(p.salePrice) : null,
    type: (p as any).type ?? "product",
    forSale: p.forSale ?? false,
    active: p.active,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

/** Public/non-admin responses never include the purchase (cost) price. */
function withoutCost<T extends { costPrice?: unknown }>(dto: T): Omit<T, "costPrice"> {
  const { costPrice: _cost, ...rest } = dto;
  return rest;
}

// ── Upload image ───────────────────────────────────────────────────────────────
router.post("/upload-image", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, size, contentType } = req.body ?? {};
  if (!name || !size || !contentType) {
    res.status(400).json({ error: "name, size, contentType required" });
    return;
  }
  if (size > 5 * 1024 * 1024) { res.status(400).json({ error: "Arquivo muito grande (máx. 5 MB)" }); return; }
  if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) {
    res.status(400).json({ error: "Formato inválido (JPEG, PNG ou WebP)" }); return;
  }
  try {
    const uploadURL = await objectStorageService.getObjectEntityUploadURL();
    const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
    res.json({ uploadURL, objectPath, metadata: { name, size, contentType } });
  } catch {
    res.status(500).json({ error: "Falha ao gerar URL de upload" });
  }
});

// ── Categories ────────────────────────────────────────────────────────────────
router.get("/categories", async (req: Request, res: Response) => {
  const { scope } = req.query;
  let query = db.select().from(productCategoriesTable) as any;
  if (scope) {
    query = query.where(
      sql`(${(productCategoriesTable as any).scope} = ${String(scope)} OR ${(productCategoriesTable as any).scope} = 'all')`
    );
  }
  const cats = await query.orderBy(
    sql`${(productCategoriesTable as any).sortOrder} ASC, ${productCategoriesTable.name} ASC`
  );
  res.json(cats);
});

router.post("/categories", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, description, color, scope, active, sortOrder } = req.body ?? {};
  if (!name?.trim()) { res.status(400).json({ error: "name is required" }); return; }
  try {
    const [cat] = await db.insert(productCategoriesTable)
      .values({
        name: name.trim(),
        description: description ?? null,
        color: color ?? "#6366f1",
        scope: scope ?? "product",
        active: active !== undefined ? active : true,
        sortOrder: sortOrder ?? 0,
      } as any)
      .returning();
    res.status(201).json(cat);
  } catch {
    res.status(409).json({ error: "Categoria já existe" });
  }
});

router.put("/categories/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, description, color, scope, active, sortOrder } = req.body ?? {};
  const [cat] = await db.update(productCategoriesTable)
    .set({
      ...(name !== undefined && { name: name.trim() }),
      ...(description !== undefined && { description }),
      ...(color !== undefined && { color }),
      ...(scope !== undefined && { scope }),
      ...(active !== undefined && { active }),
      ...(sortOrder !== undefined && { sortOrder }),
    } as any)
    .where(eq(productCategoriesTable.id, String(req.params['id'])))
    .returning();
  if (!cat) { res.status(404).json({ error: "Not found" }); return; }
  res.json(cat);
});

router.delete("/categories/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  await db.delete(productCategoriesTable).where(eq(productCategoriesTable.id, String(req.params['id'])));
  res.status(204).end();
});

// ── Stats (dashboard) ─────────────────────────────────────────────────────────
router.get("/stats", requireAuth, requireAdmin, async (_req: Request, res: Response) => {
  const products = await db.select().from(productsTable).where(eq(productsTable.active, true));

  const totalProducts = products.length;
  const totalStockValue = products.reduce((s, p) => s + Number(p.stockQuantity) * Number(p.costPrice), 0);
  const lowStockCount = products.filter(p => Number(p.stockQuantity) <= Number(p.minStock) && Number(p.minStock) > 0).length;
  const noStockCount = products.filter(p => Number(p.stockQuantity) === 0).length;

  // Most sold (by out/sale movements in last 30 days)
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const movements = await db
    .select()
    .from(productMovementsTable)
    .where(
      and(
        inArray(productMovementsTable.type, ["out", "sale", "consumption"]),
        sql`${productMovementsTable.createdAt} >= ${thirtyDaysAgo}`,
      ) as any,
    );

  const soldMap: Record<string, number> = {};
  for (const m of movements) {
    soldMap[m.productId] = (soldMap[m.productId] ?? 0) + Number(m.quantity);
  }
  const topSold = Object.entries(soldMap)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([productId, quantity]) => {
      const p = products.find(p => p.id === productId);
      return { productId, name: p?.name ?? "—", quantity };
    });

  // Pending reservations count
  const [pendingRes] = await db
    .select({ count: sql<string>`COUNT(*)` })
    .from(productReservationsTable)
    .where(eq(productReservationsTable.status, "pending"));
  const pendingReservations = Number(pendingRes?.count ?? 0);

  res.json({ totalProducts, totalStockValue, lowStockCount, noStockCount, topSold, pendingReservations });
});

// ── Products list ─────────────────────────────────────────────────────────────
router.get("/", optionalAuth, async (req: Request, res: Response) => {
  const { lowStock, noStock, active, category, forSale, type } = req.query;

  let query = db.select().from(productsTable) as any;
  const conditions: any[] = [];

  if (lowStock === "true") conditions.push(sql`${productsTable.stockQuantity} <= ${productsTable.minStock} AND ${productsTable.minStock} > 0`);
  if (noStock === "true") conditions.push(sql`${productsTable.stockQuantity} = 0`);
  if (active === "true") conditions.push(eq(productsTable.active, true));
  if (active === "false") conditions.push(eq(productsTable.active, false));
  if (category) conditions.push(eq(productsTable.category, String(category)));
  if (forSale === "true") conditions.push(eq(productsTable.forSale, true));
  if (type) conditions.push(eq((productsTable as any).type, String(type)));

  if (conditions.length > 0) query = query.where(and(...conditions));

  const products = await query.orderBy(productsTable.name);
  const dtos = await Promise.all(products.map(productDto));
  res.json(req.user?.role === "admin" ? dtos : dtos.map(withoutCost));
});

// ── Create product ─────────────────────────────────────────────────────────────
router.post("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, description, category, type: pType, imageUrl, sku, unit, minStock, costPrice, salePrice, forSale } = req.body;
  if (!name || !category || !unit || minStock === undefined || costPrice === undefined) {
    res.status(400).json({ error: "Missing required fields" }); return;
  }
  const [p] = await db.insert(productsTable).values({
    name, description: description ?? null, category,
    type: pType ?? "product",
    imageUrl: imageUrl || null,
    sku: sku || null, unit,
    minStock: String(minStock),
    costPrice: String(costPrice),
    salePrice: salePrice ? String(salePrice) : null,
    forSale: forSale ?? false,
  } as any).returning();
  res.status(201).json(await productDto(p!));
});

// ── Get product ────────────────────────────────────────────────────────────────
router.get("/:id", optionalAuth, async (req: Request, res: Response) => {
  const [p] = await db.select().from(productsTable).where(eq(productsTable.id, String(req.params['id']))).limit(1);
  if (!p) { res.status(404).json({ error: "Not found" }); return; }
  const dto = await productDto(p);
  res.json(req.user?.role === "admin" ? dto : withoutCost(dto));
});

// ── Update product ─────────────────────────────────────────────────────────────
router.put("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, description, category, type: pType, imageUrl, sku, unit, minStock, costPrice, salePrice, active, forSale } = req.body;
  await db.update(productsTable).set({
    ...(name !== undefined && { name }),
    ...(description !== undefined && { description }),
    ...(category !== undefined && { category }),
    ...(pType !== undefined && { type: pType }),
    ...(imageUrl !== undefined && { imageUrl: imageUrl || null }),
    ...(sku !== undefined && { sku: sku || null }),
    ...(unit !== undefined && { unit }),
    ...(minStock !== undefined && { minStock: String(minStock) }),
    ...(costPrice !== undefined && { costPrice: String(costPrice) }),
    ...(salePrice !== undefined && { salePrice: salePrice ? String(salePrice) : null }),
    ...(active !== undefined && { active }),
    ...(forSale !== undefined && { forSale }),
    updatedAt: new Date(),
  }).where(eq(productsTable.id, String(req.params['id'])));
  const [updated] = await db.select().from(productsTable).where(eq(productsTable.id, String(req.params['id']))).limit(1);
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await productDto(updated));
});

// ── Delete product (soft) ──────────────────────────────────────────────────────
router.delete("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  await db.update(productsTable).set({ active: false, updatedAt: new Date() }).where(eq(productsTable.id, String(req.params['id'])));
  res.status(204).end();
});

// ── Get product movements (with performer name) ────────────────────────────────
router.get("/:id/movements", requireAuth, requireProfessional, async (req: Request, res: Response) => {
  const { limit: limitParam } = req.query;
  const limit = Math.min(Number(limitParam ?? 50), 200);
  const movements = await db
    .select()
    .from(productMovementsTable)
    .where(eq(productMovementsTable.productId, String(req.params['id'])))
    .orderBy(sql`${productMovementsTable.createdAt} DESC`)
    .limit(limit);

  // Resolve performer names
  const performerIds = [...new Set(movements.filter(m => m.performedBy).map(m => m.performedBy!))];
  const performers = performerIds.length > 0
    ? await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable).where(inArray(usersTable.id, performerIds))
    : [];

  res.json(movements.map(m => ({
    id: m.id,
    productId: m.productId,
    type: m.type,
    quantity: Number(m.quantity),
    reason: m.reason,
    appointmentId: m.appointmentId ?? null,
    performedBy: m.performedBy ?? null,
    performedByName: performers.find(p => p.id === m.performedBy)?.name ?? null,
    createdAt: m.createdAt,
  })));
});

// ── Create movement (manual adjustment) ────────────────────────────────────────
// Types: in | out | adjustment | sale | consumption
router.post("/:id/movements", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { type, quantity, reason } = req.body;
  if (!type || quantity === undefined || !reason) {
    res.status(400).json({ error: "type, quantity, and reason are required" }); return;
  }

  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, String(req.params['id']))).limit(1);
  if (!product) { res.status(404).json({ error: "Not found" }); return; }

  const curr = Number(product.stockQuantity);
  let newQty: number;
  if (type === "adjustment") {
    newQty = Number(quantity); // adjustment sets absolute value
  } else if (["in"].includes(type)) {
    newQty = curr + Number(quantity);
  } else {
    newQty = curr - Number(quantity); // out, sale, consumption
  }

  if (newQty < 0) {
    res.status(400).json({ error: "Estoque insuficiente" }); return;
  }

  const [movement] = await db.insert(productMovementsTable).values({
    productId: product.id,
    type,
    quantity: type === "adjustment" ? String(Math.abs(newQty - curr)) : String(quantity),
    reason,
    performedBy: req.user!.id,
  }).returning();

  await db.update(productsTable).set({ stockQuantity: String(newQty), updatedAt: new Date() })
    .where(eq(productsTable.id, product.id));

  res.status(201).json({
    ...movement,
    quantity: Number(movement!.quantity),
    performedByName: req.user?.name ?? null,
  });
});

// ── Create reservations for appointment ────────────────────────────────────────
// Called after booking creation: POST /api/inventory/reserve
// Body: { appointmentId, items: [{productId, quantity}] }
router.post("/reserve", optionalAuth, async (req: Request, res: Response) => {
  const { appointmentId, items } = req.body ?? {};
  if (!appointmentId || !Array.isArray(items) || items.length === 0 || items.length > 30) {
    res.status(400).json({ error: "appointmentId and items[] required" }); return;
  }

  // Guests can reserve too, but only for an appointment created moments ago and not yet reserved
  const [appt] = await db.select().from(appointmentsTable).where(eq(appointmentsTable.id, String(appointmentId))).limit(1);
  if (!appt) { res.status(404).json({ error: "Appointment not found" }); return; }
  const isStaff = req.user?.role === "admin" || req.user?.role === "professional";
  if (!isStaff) {
    const ageMin = (Date.now() - appt.createdAt.getTime()) / 60000;
    const [already] = await db.select({ id: productReservationsTable.id }).from(productReservationsTable)
      .where(eq(productReservationsTable.appointmentId, appt.id)).limit(1);
    if (ageMin > 15 || already) { res.status(403).json({ error: "Reservations can only be created right after booking" }); return; }
  }

  const created = [];
  for (const item of items) {
    const { productId, quantity } = item;
    if (!productId || !quantity || !(Number(quantity) > 0) || Number(quantity) > 99) continue;

    const [product] = await db.select().from(productsTable).where(eq(productsTable.id, String(productId))).limit(1);
    if (!product || !product.active || !product.forSale) continue;

    // Check available (stock - pending reservations)
    const [res2] = await db
      .select({ total: sql<string>`COALESCE(SUM(${productReservationsTable.quantity}), 0)` })
      .from(productReservationsTable)
      .where(and(eq(productReservationsTable.productId, productId), eq(productReservationsTable.status, "pending")));
    const reserved = Number(res2?.total ?? 0);
    const available = Number(product.stockQuantity) - reserved;

    if (available < quantity) continue; // Skip if not enough stock

    const [reservation] = await db.insert(productReservationsTable).values({
      appointmentId,
      productId,
      quantity: String(quantity),
      priceAtTime: product.salePrice ?? null,
      status: "pending",
    }).returning();

    // Log movement (reservation — stock not yet consumed)
    await db.insert(productMovementsTable).values({
      productId,
      type: "reservation",
      quantity: String(quantity),
      reason: `Reserva para agendamento ${appointmentId}`,
      appointmentId,
    });

    created.push(reservation);
  }

  res.status(201).json({ created: created.length, reservations: created });
});

// ── Fulfill reservations (on appointment completed) ────────────────────────────
// Called by the appointment completion flow
router.post("/fulfill/:appointmentId", requireAuth, requireProfessional, async (req: Request, res: Response) => {
  const appointmentId = String(req.params['appointmentId']);

  const pending = await db
    .select()
    .from(productReservationsTable)
    .where(and(eq(productReservationsTable.appointmentId, appointmentId), eq(productReservationsTable.status, "pending")));

  for (const reservation of pending) {
    const [product] = await db.select().from(productsTable).where(eq(productsTable.id, reservation.productId)).limit(1);
    if (!product) continue;

    const newQty = Math.max(0, Number(product.stockQuantity) - Number(reservation.quantity));

    await db.update(productsTable).set({ stockQuantity: String(newQty), updatedAt: new Date() }).where(eq(productsTable.id, product.id));
    await db.update(productReservationsTable).set({ status: "fulfilled", updatedAt: new Date() }).where(eq(productReservationsTable.id, reservation.id));
    await db.insert(productMovementsTable).values({
      productId: product.id,
      type: "reservation_fulfilled",
      quantity: String(reservation.quantity),
      reason: `Retirada — agendamento ${appointmentId}`,
      appointmentId,
      performedBy: req.user!.id,
    });
  }

  res.json({ fulfilled: pending.length });
});

// ── Cancel reservations (on appointment cancelled) ─────────────────────────────
router.post("/cancel-reservations/:appointmentId", requireAuth, requireProfessional, async (req: Request, res: Response) => {
  const appointmentId = String(req.params['appointmentId']);

  const pending = await db
    .select()
    .from(productReservationsTable)
    .where(and(eq(productReservationsTable.appointmentId, appointmentId), eq(productReservationsTable.status, "pending")));

  for (const reservation of pending) {
    await db.update(productReservationsTable).set({ status: "cancelled", updatedAt: new Date() }).where(eq(productReservationsTable.id, reservation.id));
    await db.insert(productMovementsTable).values({
      productId: reservation.productId,
      type: "reservation_cancelled",
      quantity: String(reservation.quantity),
      reason: `Reserva cancelada — agendamento ${appointmentId}`,
      appointmentId,
    });
  }

  res.json({ cancelled: pending.length });
});

// ── List reservations for appointment ─────────────────────────────────────────
router.get("/reservations/:appointmentId", requireAuth, requireProfessional, async (req: Request, res: Response) => {
  const reservations = await db
    .select()
    .from(productReservationsTable)
    .where(eq(productReservationsTable.appointmentId, String(req.params['appointmentId'])));

  const enriched = await Promise.all(reservations.map(async r => {
    const [p] = await db.select().from(productsTable).where(eq(productsTable.id, r.productId)).limit(1);
    return {
      ...r,
      quantity: Number(r.quantity),
      priceAtTime: r.priceAtTime ? Number(r.priceAtTime) : null,
      product: p ? { id: p.id, name: p.name, imageUrl: p.imageUrl, unit: p.unit } : null,
    };
  }));

  res.json(enriched);
});

export default router;
