import { Router, type Request, type Response } from "express";
import { db, settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";

/**
 * Public-site content edited in Admin → Editor do Site.
 * Stored as JSON in settings.site_content; the front-end merges it over its defaults.
 */
const router = Router();
const MAX_BYTES = 200_000;

async function getSettingsRow() {
  const rows = await db.select().from(settingsTable).limit(1);
  if (rows.length > 0) return rows[0]!;
  const [created] = await db.insert(settingsTable).values({}).returning();
  return created!;
}

// GET /api/site-content — public
router.get("/", async (_req: Request, res: Response) => {
  const s = await getSettingsRow();
  res.json(s.siteContent ?? {});
});

// PUT /api/site-content — admin only (replaces the whole document)
router.put("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    res.status(400).json({ error: "Conteúdo inválido" });
    return;
  }
  if (JSON.stringify(body).length > MAX_BYTES) {
    res.status(413).json({ error: "Conteúdo muito grande" });
    return;
  }
  const s = await getSettingsRow();
  await db
    .update(settingsTable)
    .set({ siteContent: body, updatedAt: new Date() })
    .where(eq(settingsTable.id, s.id));
  res.json(body);
});

export default router;
