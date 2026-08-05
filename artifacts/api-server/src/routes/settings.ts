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

function settingsDto(s: typeof settingsTable.$inferSelect) {
  return {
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
    whatsappNumber: s.whatsappNumber ?? null,
    instagramUrl: s.instagramUrl ?? null,
    facebookUrl: s.facebookUrl ?? null,
    openTime: s.openTime ?? "09:00",
    closeTime: s.closeTime ?? "20:00",
    businessDays: s.businessDays ?? "seg,ter,qua,qui,sex,sab",
  };
}

// GET /api/settings — public
router.get("/", async (_req, res: Response) => {
  const s = await getOrCreateSettings();
  res.json(settingsDto(s));
});

// PUT /api/settings — admin only
router.put("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const s = await getOrCreateSettings();
  const {
    shopName, address, phone, email, logoUrl,
    slotIntervalMinutes, cancellationWindowHours,
    whatsappEnabled, whatsappApiUrl, whatsappNumber,
    instagramUrl, facebookUrl,
    openTime, closeTime, businessDays,
  } = req.body;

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
    ...(whatsappNumber !== undefined && { whatsappNumber }),
    ...(instagramUrl !== undefined && { instagramUrl }),
    ...(facebookUrl !== undefined && { facebookUrl }),
    ...(openTime !== undefined && { openTime }),
    ...(closeTime !== undefined && { closeTime }),
    ...(businessDays !== undefined && { businessDays }),
    updatedAt: new Date(),
  }).where(eq(settingsTable.id, s.id));

  const [updated] = await db.select().from(settingsTable).where(eq(settingsTable.id, s.id)).limit(1);
  res.json(settingsDto(updated!));
});

export default router;
