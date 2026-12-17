import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import {
  appointmentsTable,
  appointmentServicesTable,
  servicesTable,
  clientsTable,
  professionalsTable,
  usersTable,
  paymentsTable,
  professionalServicesTable,
  settingsTable,
  notificationsLogTable,
  productsTable,
  productMovementsTable,
} from "@workspace/db";
import { eq, and, sql, inArray, desc } from "drizzle-orm";
import { requireAuth, requireAdmin, requireProfessional, optionalAuth } from "../middlewares/auth";
import { sendWhatsApp, buildConfirmationMessage } from "../services/whatsapp";
import { logger } from "../lib/logger";

const router = Router();

async function buildApptDto(appt: typeof appointmentsTable.$inferSelect) {
  const services = await db
    .select()
    .from(appointmentServicesTable)
    .where(eq(appointmentServicesTable.appointmentId, appt.id));

  const payments = await db
    .select()
    .from(paymentsTable)
    .where(eq(paymentsTable.appointmentId, appt.id));

  const [prof] = await db.select().from(professionalsTable).where(eq(professionalsTable.id, appt.professionalId)).limit(1);
  const [profUser] = prof ? await db.select().from(usersTable).where(eq(usersTable.id, prof.userId)).limit(1) : [undefined];

  let client = null;
  if (appt.clientId) {
    const [c] = await db.select().from(clientsTable).where(eq(clientsTable.id, appt.clientId)).limit(1);
    if (c) {
      const [cUser] = await db.select().from(usersTable).where(eq(usersTable.id, c.userId)).limit(1);
      client = { id: c.id, userId: c.userId, name: cUser?.name ?? "", email: cUser?.email ?? "", phone: cUser?.phone ?? "", avatarUrl: cUser?.avatarUrl ?? null, birthDate: c.birthDate ?? null, notes: c.notes ?? null, privateNotes: c.privateNotes ?? null, whatsapp: c.whatsapp ?? null, totalVisits: c.totalVisits, lastVisitAt: c.lastVisitAt ?? null, createdAt: c.createdAt };
    }
  }

  return {
    id: appt.id,
    clientId: appt.clientId ?? null,
    professionalId: appt.professionalId,
    status: appt.status,
    scheduledAt: appt.scheduledAt,
    endsAt: appt.endsAt,
    notes: appt.notes ?? null,
    cancellationReason: appt.cancellationReason ?? null,
    cancelledBy: appt.cancelledBy ?? null,
    paymentMethod: appt.paymentMethod ?? null,
    totalPrice: Number(appt.totalPrice),
    services: services.map((s) => ({
      id: s.id,
      serviceId: s.serviceId,
      serviceName: s.serviceName,
      priceAtTime: Number(s.priceAtTime),
      durationMinutes: s.durationMinutes,
    })),
    client,
    professional: prof ? { id: prof.id, userId: prof.userId, name: profUser?.name ?? "", email: profUser?.email ?? "", phone: profUser?.phone ?? "", specialty: prof.specialty, bio: prof.bio ?? null, avatarUrl: prof.avatarUrl ?? null, active: prof.active, services: [] } : null,
    payments: payments.map((p) => ({ id: p.id, appointmentId: p.appointmentId, method: p.method, amount: Number(p.amount), status: p.status, paidAt: p.paidAt ?? null, createdAt: p.createdAt })),
    createdAt: appt.createdAt,
  };
}

/** Admin sees everything; professional only their own appointments; client only their own bookings. */
async function canAccessAppointment(req: Request, appt: typeof appointmentsTable.$inferSelect): Promise<boolean> {
  const user = req.user;
  if (!user) return false;
  if (user.role === "admin") return true;
  if (user.role === "professional") {
    const [prof] = await db.select().from(professionalsTable).where(eq(professionalsTable.userId, user.id)).limit(1);
    return !!prof && prof.id === appt.professionalId;
  }
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.userId, user.id)).limit(1);
  return !!client && !!appt.clientId && client.id === appt.clientId;
}

// GET /api/appointments
router.get("/", requireAuth, async (req: Request, res: Response) => {
  const { professionalId, clientId, date, status, from, to } = req.query;
  const role = req.user!.role;

  const conditions: any[] = [];

  // Scope by role
  if (role === "professional") {
    const [prof] = await db.select().from(professionalsTable).where(eq(professionalsTable.userId, req.user!.id)).limit(1);
    if (!prof) { res.json([]); return; }
    conditions.push(eq(appointmentsTable.professionalId, prof.id));
  } else if (role === "client") {
    const [client] = await db.select().from(clientsTable).where(eq(clientsTable.userId, req.user!.id)).limit(1);
    if (!client) { res.json([]); return; }
    conditions.push(eq(appointmentsTable.clientId, client.id));
  }

  if (professionalId && role === "admin") conditions.push(eq(appointmentsTable.professionalId, professionalId as string));
  if (clientId && role === "admin") conditions.push(eq(appointmentsTable.clientId, clientId as string));
  if (status) conditions.push(eq(appointmentsTable.status, status as any));
  if (date) {
    const d = date as string;
    conditions.push(sql`date(${appointmentsTable.scheduledAt}) = ${d}`);
  }
  if (from) conditions.push(sql`${appointmentsTable.scheduledAt} >= ${new Date(from as string)}`);
  if (to) conditions.push(sql`${appointmentsTable.scheduledAt} <= ${new Date(to as string)}`);

  const appts = conditions.length > 0
    ? await db.select().from(appointmentsTable).where(and(...conditions) as any).orderBy(appointmentsTable.scheduledAt)
    : await db.select().from(appointmentsTable).orderBy(appointmentsTable.scheduledAt);

  const dtos = await Promise.all(appts.map(buildApptDto));
  res.json(dtos);
});

// POST /api/appointments — works for authenticated users and unauthenticated guests
router.post("/", optionalAuth, async (req: Request, res: Response) => {
  const { professionalId, clientId, scheduledAt, serviceIds, notes, paymentMethod } = req.body;

  if (!professionalId || !scheduledAt || !serviceIds?.length || !paymentMethod) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  // Resolve clientId — only for authenticated clients
  const isStaffUser = req.user?.role === "admin" || req.user?.role === "professional";
  let resolvedClientId = isStaffUser ? clientId : undefined;
  if (!resolvedClientId && req.user?.role === "client") {
    const [client] = await db.select().from(clientsTable).where(eq(clientsTable.userId, req.user.id)).limit(1);
    if (client) resolvedClientId = client.id;
  }

  // Get services and compute totals
  const services = await db.select().from(servicesTable).where(inArray(servicesTable.id, serviceIds));
  if (services.length !== serviceIds.length) { res.status(400).json({ error: "Invalid service IDs" }); return; }

  const profServices = await db.select().from(professionalServicesTable).where(eq(professionalServicesTable.professionalId, professionalId));

  let totalDuration = 0;
  let totalPrice = 0;
  const apptServices = services.map((svc) => {
    const override = profServices.find((ps) => ps.serviceId === svc.id);
    const duration = override?.durationOverride ?? svc.durationMinutes;
    const price = override?.priceOverride ? Number(override.priceOverride) : Number(svc.price);
    totalDuration += duration;
    totalPrice += price;
    return { serviceId: svc.id, serviceName: svc.name, priceAtTime: String(price), durationMinutes: duration };
  });

  const startTime = new Date(scheduledAt);
  if (Number.isNaN(startTime.getTime())) { res.status(400).json({ error: "Invalid scheduledAt" }); return; }
  if (!isStaffUser && startTime.getTime() < Date.now() - 5 * 60 * 1000) { res.status(400).json({ error: "Cannot book in the past" }); return; }
  const endTime = new Date(startTime.getTime() + totalDuration * 60 * 1000);

  // Check for scheduling conflicts
  const conflicts = await db
    .select()
    .from(appointmentsTable)
    .where(
      and(
        eq(appointmentsTable.professionalId, professionalId),
        sql`${appointmentsTable.status} NOT IN ('cancelled', 'no_show')`,
        sql`${appointmentsTable.scheduledAt} < ${endTime}`,
        sql`${appointmentsTable.endsAt} > ${startTime}`,
      ) as any,
    );

  if (conflicts.length > 0) {
    res.status(409).json({ error: "Scheduling conflict — slot is not available" });
    return;
  }

  const [appt] = await db.insert(appointmentsTable).values({
    clientId: resolvedClientId ?? null,
    professionalId,
    status: "pending",
    scheduledAt: startTime,
    endsAt: endTime,
    notes,
    paymentMethod: paymentMethod as any,
    totalPrice: String(totalPrice),
    createdByRole: req.user?.role ?? "guest",
  }).returning();

  if (!appt) { res.status(500).json({ error: "Failed to create appointment" }); return; }

  await db.insert(appointmentServicesTable).values(
    apptServices.map((s) => ({ appointmentId: appt.id, ...s })),
  );

  // ── WhatsApp confirmation ─────────────────────────────────────────────────
  // Fire-and-forget: errors are logged but do NOT fail the response
  await (async () => {
    try {
      const [settingsRow] = await db.select().from(settingsTable).limit(1);
      if (!settingsRow?.whatsappEnabled) return;

      // Resolve client phone
      let clientPhone: string | null = null;
      let clientName = "Cliente";
      if (resolvedClientId) {
        const [cl] = await db.select().from(clientsTable).where(eq(clientsTable.id, resolvedClientId)).limit(1);
        if (cl) {
          const [cu] = await db.select().from(usersTable).where(eq(usersTable.id, cl.userId)).limit(1);
          clientPhone = cu?.phone ?? null;
          clientName = cu?.name ?? "Cliente";
        }
      }
      if (!clientPhone) return;

      // Resolve professional name
      const [prof] = await db.select().from(professionalsTable).where(eq(professionalsTable.id, professionalId)).limit(1);
      const [profUser] = prof ? await db.select().from(usersTable).where(eq(usersTable.id, prof.userId)).limit(1) : [undefined];

      const scheduledDate = new Date(scheduledAt);
      const dateStr = scheduledDate.toLocaleDateString("pt-BR");
      const timeStr = scheduledDate.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      const serviceNameStr = apptServices.map((s) => s.serviceName).join(", ");

      const text = buildConfirmationMessage({
        clientName,
        professionalName: profUser?.name ?? "Profissional",
        serviceName: serviceNameStr,
        date: dateStr,
        time: timeStr,
        shopName: settingsRow.shopName,
      });

      const ok = await sendWhatsApp({ to: clientPhone, text });
      await db.insert(notificationsLogTable).values({
        appointmentId: appt.id,
        type: "confirmation",
        channel: "whatsapp",
        toPhone: clientPhone,
        status: ok ? "sent" : "failed",
        sentAt: ok ? new Date() : null,
        errorMessage: ok ? null : "WhatsApp provider returned failure",
      });

      logger.info({ appointmentId: appt.id, ok }, "WhatsApp confirmation dispatched");
    } catch (err) {
      logger.error({ err }, "WhatsApp confirmation error");
    }
  })();
  // ─────────────────────────────────────────────────────────────────────────

  res.status(201).json(await buildApptDto(appt));
});

// GET /api/appointments/:id
router.get("/:id", requireAuth, async (req: Request, res: Response) => {
  const [appt] = await db.select().from(appointmentsTable).where(eq(appointmentsTable.id, String(req.params['id']))).limit(1);
  if (!appt || !(await canAccessAppointment(req, appt))) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await buildApptDto(appt));
});

// PATCH /api/appointments/:id — staff only (clients cancel through DELETE)
router.patch("/:id", requireAuth, requireProfessional, async (req: Request, res: Response) => {
  const { status, notes } = req.body;
  const [appt] = await db.select().from(appointmentsTable).where(eq(appointmentsTable.id, String(req.params['id']))).limit(1);
  if (!appt || !(await canAccessAppointment(req, appt))) { res.status(404).json({ error: "Not found" }); return; }

  const ALLOWED_STATUSES = ["pending", "confirmed", "arrived", "in_progress", "completed", "no_show"];
  if (status && !ALLOWED_STATUSES.includes(status)) {
    res.status(400).json({ error: "Invalid status" }); return;
  }

  // Optional rescheduling: accept scheduledAt + endsAt
  const { scheduledAt, endsAt } = req.body;

  await db.update(appointmentsTable).set({
    ...(status && { status }),
    ...(notes !== undefined && { notes }),
    ...(scheduledAt && { scheduledAt: new Date(scheduledAt) }),
    ...(endsAt && { endsAt: new Date(endsAt) }),
    updatedAt: new Date(),
  }).where(eq(appointmentsTable.id, appt.id));

  // Fulfill product reservations on completion
  if (status === "completed" && appt.status !== "completed") {
    await (async () => {
      try {
        const { productReservationsTable, productsTable, productMovementsTable } = await import("@workspace/db");
        const { and: andOp, eq: eqOp } = await import("drizzle-orm");
        const pending = await db.select().from(productReservationsTable)
          .where(andOp(eqOp(productReservationsTable.appointmentId, appt.id), eqOp(productReservationsTable.status, "pending")));
        for (const r of pending) {
          const [prod] = await db.select().from(productsTable).where(eqOp(productsTable.id, r.productId)).limit(1);
          if (!prod) continue;
          const newQty = Math.max(0, Number(prod.stockQuantity) - Number(r.quantity));
          await db.update(productsTable).set({ stockQuantity: String(newQty), updatedAt: new Date() }).where(eqOp(productsTable.id, prod.id));
          await db.update(productReservationsTable).set({ status: "fulfilled", updatedAt: new Date() }).where(eqOp(productReservationsTable.id, r.id));
          await db.insert(productMovementsTable).values({ productId: prod.id, type: "reservation_fulfilled", quantity: String(r.quantity), reason: `Retirada — agendamento ${appt.id}`, appointmentId: appt.id, performedBy: req.user?.id ?? null });
        }
      } catch (_) { /* best-effort */ }
    })();
  }

  // Update client stats on completion (only if transitioning TO completed)
  if (status === "completed" && appt.status !== "completed" && appt.clientId) {
    // Compute totalSpent from all payments for this client
    const allPayments = await db.select({ amount: paymentsTable.amount })
      .from(paymentsTable)
      .innerJoin(appointmentsTable, eq(paymentsTable.appointmentId, appointmentsTable.id))
      .where(eq(appointmentsTable.clientId, appt.clientId));
    const currentTotal = allPayments.reduce((s, p) => s + Number(p.amount), 0);
    const thisAmount = Number(appt.totalPrice);
    const newTotal = currentTotal + thisAmount;
    const [clientRec] = await db.select().from(clientsTable).where(eq(clientsTable.id, appt.clientId)).limit(1);
    const newVisits = (clientRec?.totalVisits ?? 0) + 1;
    await db.update(clientsTable).set({
      totalVisits: newVisits,
      lastVisitAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(clientsTable.id, appt.clientId));
  }

  const [updated] = await db.select().from(appointmentsTable).where(eq(appointmentsTable.id, appt.id)).limit(1);
  res.json(await buildApptDto(updated!));
});

// DELETE /api/appointments/:id (cancel)
router.delete("/:id", requireAuth, async (req: Request, res: Response) => {
  const { reason } = req.body ?? {};
  const [appt] = await db.select().from(appointmentsTable).where(eq(appointmentsTable.id, String(req.params['id']))).limit(1);
  if (!appt || !(await canAccessAppointment(req, appt))) { res.status(404).json({ error: "Not found" }); return; }

  const role = req.user!.role;

  // Enforce 2h cancellation window for clients
  if (role === "client") {
    const now = new Date();
    const hoursDiff = (appt.scheduledAt.getTime() - now.getTime()) / (1000 * 60 * 60);
    if (hoursDiff < 2) {
      res.status(403).json({ error: "Cancellation window has passed (minimum 2 hours before appointment)" });
      return;
    }
  }

  const cancelledBy = role === "admin" ? "admin" : role === "professional" ? "professional" : "client";

  await db.update(appointmentsTable).set({
    status: "cancelled",
    cancellationReason: reason ?? null,
    cancelledBy: cancelledBy as any,
    updatedAt: new Date(),
  }).where(eq(appointmentsTable.id, appt.id));

  const [updated] = await db.select().from(appointmentsTable).where(eq(appointmentsTable.id, appt.id)).limit(1);

  // Cancel product reservations
  await (async () => {
    try {
      const { productReservationsTable, productMovementsTable } = await import("@workspace/db");
      const { and: andOp, eq: eqOp } = await import("drizzle-orm");
      const pending = await db.select().from(productReservationsTable)
        .where(andOp(eqOp(productReservationsTable.appointmentId, appt.id), eqOp(productReservationsTable.status, "pending")));
      for (const r of pending) {
        await db.update(productReservationsTable).set({ status: "cancelled", updatedAt: new Date() }).where(eqOp(productReservationsTable.id, r.id));
        await db.insert(productMovementsTable).values({ productId: r.productId, type: "reservation_cancelled", quantity: String(r.quantity), reason: `Reserva cancelada — agendamento ${appt.id}`, appointmentId: appt.id });
      }
    } catch (_) { /* best-effort */ }
  })();

  // Fire-and-forget WhatsApp cancellation notification
  await (async () => {
    try {
      const [settings] = await db.select().from(settingsTable).limit(1);
      if (!settings?.whatsappEnabled || !appt.clientId) return;
      const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, appt.clientId)).limit(1);
      if (!client) return;
      const [cUser] = await db.select().from(usersTable).where(eq(usersTable.id, client.userId)).limit(1);
      const phone = cUser?.phone ?? (client as any).whatsapp;
      if (!phone) return;
      const { buildCancellationMessage, sendWhatsApp } = await import("../services/whatsapp");
      const { notificationsLogTable } = await import("@workspace/db");
      const scheduledDate = new Date(appt.scheduledAt);
      const text = buildCancellationMessage({
        clientName: cUser?.name ?? "Cliente",
        date: scheduledDate.toLocaleDateString("pt-BR"),
        time: scheduledDate.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
        shopName: settings.shopName,
        reason: reason,
      });
      const ok = await sendWhatsApp({ to: phone, text });
      await db.insert(notificationsLogTable).values({
        appointmentId: appt.id, type: "cancellation", channel: "whatsapp",
        toPhone: phone, status: ok ? "sent" : "failed",
        sentAt: ok ? new Date() : null,
      });
    } catch (_) { /* best-effort */ }
  })();

  res.json(await buildApptDto(updated!));
});

// POST /api/appointments/:id/products — record product consumption (barbeiro registers products used)
router.post("/:id/products", requireAuth, requireProfessional, async (req: Request, res: Response) => {
  const apptId = String(req.params['id']);
  const { products } = req.body; // [{ productId, quantity }]

  if (!products?.length) { res.status(400).json({ error: "products array required" }); return; }

  const [appt] = await db.select().from(appointmentsTable).where(eq(appointmentsTable.id, apptId)).limit(1);
  if (!appt || !(await canAccessAppointment(req, appt))) { res.status(404).json({ error: "Appointment not found" }); return; }

  const results = [];
  for (const { productId, quantity } of products) {
    if (!productId || !quantity || quantity <= 0) continue;

    const [product] = await db.select().from(productsTable).where(eq(productsTable.id, productId)).limit(1);
    if (!product) continue;

    // Deduct from stock
    await db.update(productsTable)
      .set({ stockQuantity: sql`${productsTable.stockQuantity} - ${quantity}`, updatedAt: new Date() })
      .where(eq(productsTable.id, productId));

    // Record movement
    const [movement] = await db.insert(productMovementsTable).values({
      productId,
      type: "out",
      quantity,
      reason: `Usado no atendimento #${apptId.slice(0, 8)}`,
      appointmentId: apptId,
      performedBy: req.user!.id,
    }).returning();

    results.push({ productId, productName: product.name, quantity, movementId: movement!.id });
  }

  res.status(201).json({ consumed: results });
});

// POST /api/appointments/:id/payment  — professionals can also record payment for their own appointments
router.post("/:id/payment", requireAuth, requireProfessional, async (req: Request, res: Response) => {
  const { method, amount } = req.body;
  if (!method || amount === undefined) { res.status(400).json({ error: "method and amount required" }); return; }

  const [appt] = await db.select().from(appointmentsTable).where(eq(appointmentsTable.id, String(req.params['id']))).limit(1);
  if (!appt || !(await canAccessAppointment(req, appt))) { res.status(404).json({ error: "Not found" }); return; }
  if (!["pix", "card", "cash"].includes(String(method))) { res.status(400).json({ error: "Invalid method" }); return; }
  if (!(Number(amount) >= 0)) { res.status(400).json({ error: "Invalid amount" }); return; }

  const [payment] = await db.insert(paymentsTable).values({
    appointmentId: appt.id,
    method,
    amount: String(amount),
    status: "paid",
    paidAt: new Date(),
  }).returning();

  res.status(201).json({
    id: payment!.id,
    appointmentId: payment!.appointmentId,
    method: payment!.method,
    amount: Number(payment!.amount),
    status: payment!.status,
    paidAt: payment!.paidAt ?? null,
    createdAt: payment!.createdAt,
  });
});

export default router;
