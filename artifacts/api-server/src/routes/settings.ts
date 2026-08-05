import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router = Router();

async function getOrCreateSettings() {
  const rows = await db.select().from(settingsTable).limit(1);
  if (rows.length > 0) return rows[0]!;
  const [created] = await db.insert(settingsTable).values({}).returning();
  return created!;
}

// GET /api/settings
router.get("/", async (_req, res: Response) => {
  const s = await getOrCreateSettings();
  res.json({
    id: s.id,
    shopName: s.shopName,
    address: s.address ?? null,
    phone: s.phone ?? null,
    email: s.email ?? null,
    logoUrl: s.logoUrl ?? null,
    slotIntervalMinutes: s.slotIntervalMinutes,
    cancellationWindowHours: s.cancellationWindowHours,
    whatsappEnabled: s.whatsappEnabled,
    whatsappApiUrl: s.whatsappApiUrl ?? null,
    instagramUrl: s.instagramUrl ?? null,
    facebookUrl: s.facebookUrl ?? null,
  });
});

// PUT /api/settings
router.put("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const s = await getOrCreateSettings();
  const { shopName, address, phone, email, logoUrl, slotIntervalMinutes, cancellationWindowHours, whatsappEnabled, whatsappApiUrl, instagramUrl, facebookUrl } = req.body;

  await db.update(settingsTable).set({
    ...(shopName !== undefined && { shopName }),
    ...(address !== undefined && { address }),
    ...(phone !== undefined && { phone }),
    ...(email !== undefined && { email }),
    ...(logoUrl !== undefined && { logoUrl }),
    ...(slotIntervalMinutes !== undefined && { slotIntervalMinutes }),
    ...(cancellationWindowHours !== undefined && { cancellationWindowHours }),
    ...(whatsappEnabled !== undefined && { whatsappEnabled }),
    ...(whatsappApiUrl !== undefined && { whatsappApiUrl }),
    ...(instagramUrl !== undefined && { instagramUrl }),
    ...(facebookUrl !== undefined && { facebookUrl }),
    updatedAt: new Date(),
  }).where(eq(settingsTable.id, s.id));

  const [updated] = await db.select().from(settingsTable).where(eq(settingsTable.id, s.id)).limit(1);
  res.json({ id: updated!.id, shopName: updated!.shopName, address: updated!.address ?? null, phone: updated!.phone ?? null, email: updated!.email ?? null, logoUrl: updated!.logoUrl ?? null, slotIntervalMinutes: updated!.slotIntervalMinutes, cancellationWindowHours: updated!.cancellationWindowHours, whatsappEnabled: updated!.whatsappEnabled, whatsappApiUrl: updated!.whatsappApiUrl ?? null, instagramUrl: updated!.instagramUrl ?? null, facebookUrl: updated!.facebookUrl ?? null });
});

export default router;
