import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { servicesTable, professionalServicesTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import { getAvailableSlots } from "../services/scheduling";

const router = Router();

// GET /api/availability?professionalId=&date=&serviceIds=
router.get("/", async (req: Request, res: Response) => {
  const { professionalId, date, serviceIds } = req.query;

  if (!professionalId || !date || !serviceIds) {
    res.status(400).json({ error: "professionalId, date, and serviceIds are required" });
    return;
  }

  const ids = (serviceIds as string).split(",").filter(Boolean);
  if (ids.length === 0) {
    res.status(400).json({ error: "At least one serviceId is required" });
    return;
  }

  // Compute total duration from selected services
  // Check if professional has custom durations, otherwise use service default
  const profServices = await db
    .select()
    .from(professionalServicesTable)
    .where(
      eq(professionalServicesTable.professionalId, professionalId as string),
    );

  const services = await db
    .select()
    .from(servicesTable)
    .where(inArray(servicesTable.id, ids));

  const totalDurationMinutes = ids.reduce((acc, sid) => {
    const profOverride = profServices.find((ps) => ps.serviceId === sid);
    const svc = services.find((s) => s.id === sid);
    if (!svc) return acc;
    return acc + (profOverride?.durationOverride ?? svc.durationMinutes);
  }, 0);

  const slots = await getAvailableSlots({
    professionalId: professionalId as string,
    date: date as string,
    durationMinutes: totalDurationMinutes,
  });

  res.json({
    date,
    professionalId,
    totalDurationMinutes,
    slots,
  });
});

export default router;
