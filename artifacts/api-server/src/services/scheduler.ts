/**
 * WhatsApp Reminder Scheduler
 * ────────────────────────────
 * Runs a cron job every 5 minutes to check for upcoming appointments
 * and send WhatsApp reminders at 24h and 1h before the scheduled time.
 *
 * Uses notificationsLogTable to avoid double-sending — each (appointmentId, type)
 * pair is logged once. Checks whatsappEnabled before any send.
 */

import cron from "node-cron";
import { db } from "@workspace/db";
import {
  appointmentsTable,
  appointmentServicesTable,
  clientsTable,
  professionalsTable,
  usersTable,
  settingsTable,
  notificationsLogTable,
} from "@workspace/db";
import { eq, and, sql, inArray } from "drizzle-orm";
import { logger } from "../lib/logger";
import {
  sendWhatsApp,
  buildReminderMessage,
} from "./whatsapp";

// ── Helpers ───────────────────────────────────────────────────────────────────

async function getSettings() {
  const rows = await db.select().from(settingsTable).limit(1);
  return rows[0] ?? null;
}

/** Returns true if a notification of this type was already sent for the appointment */
async function alreadySent(
  appointmentId: string,
  type: "reminder_24h" | "reminder_1h",
): Promise<boolean> {
  const rows = await db
    .select()
    .from(notificationsLogTable)
    .where(
      and(
        eq(notificationsLogTable.appointmentId, appointmentId),
        eq(notificationsLogTable.type, type),
        eq(notificationsLogTable.channel, "whatsapp"),
        inArray(notificationsLogTable.status, ["sent", "queued"]),
      ) as any,
    )
    .limit(1);
  return rows.length > 0;
}

async function logNotification(params: {
  appointmentId: string;
  type: "confirmation" | "reminder_24h" | "reminder_1h" | "cancellation";
  toPhone: string;
  status: "sent" | "failed";
  errorMessage?: string;
}) {
  await db.insert(notificationsLogTable).values({
    appointmentId: params.appointmentId,
    type: params.type,
    channel: "whatsapp",
    toPhone: params.toPhone,
    status: params.status,
    sentAt: params.status === "sent" ? new Date() : null,
    errorMessage: params.errorMessage ?? null,
  });
}

// ── Core reminder logic ───────────────────────────────────────────────────────

type ReminderType = "reminder_24h" | "reminder_1h";

/**
 * Finds appointments whose scheduledAt falls within [now + hoursAhead - windowMin,
 * now + hoursAhead + windowMin] and sends WhatsApp reminders for those that
 * haven't received one yet.
 */
async function processReminders(
  settings: { shopName: string },
  hoursAhead: number,
  type: ReminderType,
  windowMinutes = 5,
) {
  const now = new Date();
  const targetMs = now.getTime() + hoursAhead * 60 * 60 * 1000;
  const windowMs = windowMinutes * 60 * 1000;
  const from = new Date(targetMs - windowMs);
  const to = new Date(targetMs + windowMs);

  const appts = await db
    .select()
    .from(appointmentsTable)
    .where(
      and(
        sql`${appointmentsTable.scheduledAt} >= ${from}`,
        sql`${appointmentsTable.scheduledAt} <= ${to}`,
        sql`${appointmentsTable.status} NOT IN ('cancelled', 'no_show', 'completed')`,
      ) as any,
    );

  if (appts.length === 0) return;

  logger.info({ count: appts.length, type }, "Processing reminders");

  for (const appt of appts) {
    // Skip if reminder already sent
    if (await alreadySent(appt.id, type)) continue;

    // Resolve client phone
    if (!appt.clientId) continue;
    const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, appt.clientId)).limit(1);
    if (!client) continue;
    const [clientUser] = await db.select().from(usersTable).where(eq(usersTable.id, client.userId)).limit(1);
    const phone = clientUser?.phone;
    if (!phone) continue;

    // Resolve professional name
    const [prof] = await db.select().from(professionalsTable).where(eq(professionalsTable.id, appt.professionalId)).limit(1);
    const [profUser] = prof ? await db.select().from(usersTable).where(eq(usersTable.id, prof.userId)).limit(1) : [undefined];

    const scheduledDate = new Date(appt.scheduledAt);
    const dateStr = scheduledDate.toLocaleDateString("pt-BR");
    const timeStr = scheduledDate.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

    const text = buildReminderMessage({
      clientName: clientUser?.name ?? "Cliente",
      professionalName: profUser?.name ?? "Profissional",
      date: dateStr,
      time: timeStr,
      shopName: settings.shopName,
      hoursAhead,
    });

    const ok = await sendWhatsApp({ to: phone, text });
    await logNotification({
      appointmentId: appt.id,
      type,
      toPhone: phone,
      status: ok ? "sent" : "failed",
      ...(!ok && { errorMessage: "WhatsApp provider returned failure" }),
    });

    logger.info({ appointmentId: appt.id, type, ok }, "Reminder dispatched");
  }
}

// ── Public: start scheduler ───────────────────────────────────────────────────

export function startScheduler() {
  // Runs every 5 minutes
  cron.schedule("*/5 * * * *", async () => {
    try {
      const settings = await getSettings();
      if (!settings?.whatsappEnabled) return;

      await processReminders(settings, 24, "reminder_24h", 5);
      await processReminders(settings, 1, "reminder_1h", 5);
    } catch (err) {
      logger.error({ err }, "Reminder scheduler error");
    }
  });

  logger.info("WhatsApp reminder scheduler started (every 5 minutes)");
}
