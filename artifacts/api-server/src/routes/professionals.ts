import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import {
  usersTable,
  professionalsTable,
  professionalSchedulesTable,
  professionalServicesTable,
  servicesTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { hashPassword } from "../services/auth";

const router = Router();

async function buildProfessionalDto(prof: typeof professionalsTable.$inferSelect) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, prof.userId)).limit(1);
  const profServices = await db
    .select({ service: servicesTable })
    .from(professionalServicesTable)
    .innerJoin(servicesTable, eq(professionalServicesTable.serviceId, servicesTable.id))
    .where(eq(professionalServicesTable.professionalId, prof.id));

  return {
    id: prof.id,
    userId: prof.userId,
    name: user?.name ?? "",
    email: user?.email ?? "",
    phone: user?.phone ?? "",
    specialty: prof.specialty,
    bio: prof.bio ?? null,
    avatarUrl: prof.avatarUrl ?? null,
    active: prof.active,
    services: profServices.map((ps) => ({
      id: ps.service.id,
      name: ps.service.name,
      category: ps.service.category,
      description: ps.service.description ?? null,
      price: Number(ps.service.price),
      durationMinutes: ps.service.durationMinutes,
      active: ps.service.active,
    })),
  };
}

// GET /api/professionals
router.get("/", async (req: Request, res: Response) => {
  const { specialty, active } = req.query;
  let query = db.select().from(professionalsTable);
  const conditions = [];
  if (active !== undefined) conditions.push(eq(professionalsTable.active, active === "true"));
  if (specialty) conditions.push(eq(professionalsTable.specialty, specialty as any));
  if (conditions.length > 0) query = query.where(and(...conditions) as any) as any;

  const profs = await query;
  const dtos = await Promise.all(profs.map(buildProfessionalDto));
  res.json(dtos);
});

// POST /api/professionals
router.post("/", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, email, password, phone, specialty, bio, avatarUrl, serviceIds } = req.body;
  if (!name || !email || !password || !phone || !specialty) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  const existing = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
  if (existing.length > 0) { res.status(409).json({ error: "Email already in use" }); return; }

  const passwordHash = await hashPassword(password);
  const [user] = await db.insert(usersTable).values({ name, email, passwordHash, phone, role: "professional" }).returning();
  if (!user) { res.status(500).json({ error: "Failed to create user" }); return; }

  const [prof] = await db.insert(professionalsTable).values({ userId: user.id, specialty, bio, avatarUrl }).returning();
  if (!prof) { res.status(500).json({ error: "Failed to create professional" }); return; }

  if (serviceIds?.length) {
    await db.insert(professionalServicesTable).values(
      serviceIds.map((sid: string) => ({ professionalId: prof.id, serviceId: sid })),
    );
  }

  res.status(201).json(await buildProfessionalDto(prof));
});

// GET /api/professionals/me  — return professional record for the authenticated user
router.get("/me", requireAuth, async (req: Request, res: Response) => {
  const [prof] = await db.select().from(professionalsTable).where(eq(professionalsTable.userId, req.user!.id)).limit(1);
  if (!prof) { res.status(404).json({ error: "Professional profile not found for this user" }); return; }
  res.json(await buildProfessionalDto(prof));
});

// GET /api/professionals/:id
router.get("/:id", async (req: Request, res: Response) => {
  const [prof] = await db.select().from(professionalsTable).where(eq(professionalsTable.id, String(req.params['id']))).limit(1);
  if (!prof) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await buildProfessionalDto(prof));
});

// PUT /api/professionals/:id
router.put("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { name, phone, specialty, bio, avatarUrl, active, serviceIds } = req.body;
  const [prof] = await db.select().from(professionalsTable).where(eq(professionalsTable.id, String(req.params['id']))).limit(1);
  if (!prof) { res.status(404).json({ error: "Not found" }); return; }

  await db.update(professionalsTable).set({
    ...(specialty !== undefined && { specialty }),
    ...(bio !== undefined && { bio }),
    ...(avatarUrl !== undefined && { avatarUrl }),
    ...(active !== undefined && { active }),
    updatedAt: new Date(),
  }).where(eq(professionalsTable.id, prof.id));

  if (name !== undefined || phone !== undefined) {
    await db.update(usersTable).set({
      ...(name !== undefined && { name }),
      ...(phone !== undefined && { phone }),
      updatedAt: new Date(),
    }).where(eq(usersTable.id, prof.userId));
  }

  if (serviceIds !== undefined) {
    await db.delete(professionalServicesTable).where(eq(professionalServicesTable.professionalId, prof.id));
    if (serviceIds.length > 0) {
      await db.insert(professionalServicesTable).values(
        serviceIds.map((sid: string) => ({ professionalId: prof.id, serviceId: sid })),
      );
    }
  }

  const [updated] = await db.select().from(professionalsTable).where(eq(professionalsTable.id, prof.id)).limit(1);
  res.json(await buildProfessionalDto(updated!));
});

// DELETE /api/professionals/:id
router.delete("/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  await db.update(professionalsTable).set({ active: false }).where(eq(professionalsTable.id, String(req.params['id'])));
  res.status(204).end();
});

// GET /api/professionals/:id/schedule
router.get("/:id/schedule", async (req: Request, res: Response) => {
  const schedules = await db.select().from(professionalSchedulesTable)
    .where(eq(professionalSchedulesTable.professionalId, String(req.params['id'])));
  res.json(schedules.map((s) => ({
    id: s.id,
    professionalId: s.professionalId,
    dayOfWeek: s.dayOfWeek,
    startTime: s.startTime,
    endTime: s.endTime,
    breakStart: s.breakStart ?? null,
    breakEnd: s.breakEnd ?? null,
    active: s.active,
  })));
});

// PUT /api/professionals/:id/schedule
router.put("/:id/schedule", requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { slots } = req.body;
  const profId = String(req.params['id']);

  await db.delete(professionalSchedulesTable).where(eq(professionalSchedulesTable.professionalId, profId));

  if (slots?.length) {
    await db.insert(professionalSchedulesTable).values(
      slots.map((s: any) => ({
        professionalId: profId,
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
        breakStart: s.breakStart ?? null,
        breakEnd: s.breakEnd ?? null,
        active: s.active ?? true,
      })),
    );
  }

  const updated = await db.select().from(professionalSchedulesTable)
    .where(eq(professionalSchedulesTable.professionalId, profId));
  res.json(updated);
});

export default router;
