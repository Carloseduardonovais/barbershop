/**
 * WhatsApp Scheduler
 * ──────────────────
 * - Appointment reminders at 24h and 1h before
 * - Birthday greetings (daily at 09:00)
 * - Return reminders for inactive clients (weekly on Mondays)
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
import { eq, and, sql, inArray, lt, isNotNull, gte } from "drizzle-orm";
import { logger } from "../lib/logger";
import {
  sendWhatsApp,
  buildReminderMessage,
  buildBirthdayMessage,
  buildReturnReminderMessage,
} from "./whatsapp";

// ── Helpers ───────────────────────────────────────────────────────────────────

async function getSettings() {
  const rows = await db.select().from(settingsTable).limit(1);
  return rows[0] ?? null;
}

async function alreadySentForAppointment(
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

async function alreadySentToPhone(
  toPhone: string,
  type: "birthday" | "return_reminder",
): Promise<boolean> {
  // Only dedupe within the current calendar day
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const rows = await db
    .select()
    .from(notificationsLogTable)
    .where(
      and(
        eq(notificationsLogTable.toPhone, toPhone),
        eq(notificationsLogTable.type, type),
        eq(notificationsLogTable.channel, "whatsapp"),
        inArray(notificationsLogTable.status, ["sent"]),
        gte(notificationsLogTable.sentAt, dayStart),
      ) as any,
    )
    .limit(1);
  return rows.length > 0;
}

async function logNotification(params: {
  appointmentId?: string;
  type: "confirmation" | "reminder_24h" | "reminder_1h" | "cancellation" | "birthday" | "return_reminder";
  toPhone: string;
  status: "sent" | "failed";
  errorMessage?: string;
}) {
  await db.insert(notificationsLogTable).values({
    appointmentId: params.appointmentId ?? null,
    type: params.type,
    channel: "whatsapp",
    toPhone: params.toPhone,
    status: params.status,
    sentAt: params.status === "sent" ? new Date() : null,
    errorMessage: params.errorMessage ?? null,
  });
}

// ── Appointment Reminders ─────────────────────────────────────────────────────

type ReminderType = "reminder_24h" | "reminder_1h";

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
  logger.info({ count: appts.length, type }, "Processing appointment reminders");

  for (const appt of appts) {
    if (await alreadySentForAppointment(appt.id, type)) continue;
    if (!appt.clientId) continue;

    const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, appt.clientId)).limit(1);
    if (!client) continue;
    const [clientUser] = await db.select().from(usersTable).where(eq(usersTable.id, client.userId)).limit(1);
    const phone = clientUser?.phone;
    if (!phone) continue;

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
    await logNotification({ appointmentId: appt.id, type, toPhone: phone, status: ok ? "sent" : "failed", ...(!ok && { errorMessage: "Provider failure" }) });
    logger.info({ appointmentId: appt.id, type, ok }, "Reminder dispatched");
  }
}

// ── Birthday Greetings ────────────────────────────────────────────────────────

async function processBirthdayGreetings(settings: { shopName: string }) {
  const today = new Date();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  // birthDate stored as text "YYYY-MM-DD" — match on month+day suffix
  const monthDay = `${mm}-${dd}`;

  const clients = await db
    .select()
    .from(clientsTable)
    .where(
      and(
        isNotNull(clientsTable.birthDate),
        sql`RIGHT(${clientsTable.birthDate}, 5) = ${monthDay}`,
        eq(clientsTable.isActive, true),
      ) as any,
    );

  if (clients.length === 0) return;
  logger.info({ count: clients.length }, "Processing birthday greetings");

  for (const client of clients) {
    const [cUser] = await db.select().from(usersTable).where(eq(usersTable.id, client.userId)).limit(1);
    const phone = client.whatsapp ?? cUser?.phone;
    if (!phone) continue;

    if (await alreadySentToPhone(phone, "birthday")) continue;

    const text = buildBirthdayMessage({
      clientName: cUser?.name ?? "Cliente",
      shopName: settings.shopName,
    });

    const ok = await sendWhatsApp({ to: phone, text });
    await logNotification({ type: "birthday", toPhone: phone, status: ok ? "sent" : "failed" });
    logger.info({ clientId: client.id, ok }, "Birthday greeting dispatched");
  }
}

// ── Return Reminders ──────────────────────────────────────────────────────────

async function processReturnReminders(settings: { shopName: string }) {
  // Target clients inactive for 30-90 days (don't spam very long-lost ones)
  const now = new Date();
  const inactiveFrom = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000); // 90 days ago
  const inactiveTo   = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); // 30 days ago

  const clients = await db
    .select()
    .from(clientsTable)
    .where(
      and(
        isNotNull(clientsTable.lastVisitAt),
        gte(clientsTable.lastVisitAt, inactiveFrom),
        lt(clientsTable.lastVisitAt, inactiveTo),
        eq(clientsTable.isActive, true),
      ) as any,
    );

  if (clients.length === 0) return;
  logger.info({ count: clients.length }, "Processing return reminders");

  for (const client of clients) {
    const [cUser] = await db.select().from(usersTable).where(eq(usersTable.id, client.userId)).limit(1);
    const phone = client.whatsapp ?? cUser?.phone;
    if (!phone) continue;

    // Only send once per week — check last 6 days
    const sixDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
    const recentSend = await db
      .select()
      .from(notificationsLogTable)
      .where(
        and(
          eq(notificationsLogTable.toPhone, phone),
          eq(notificationsLogTable.type, "return_reminder"),
          inArray(notificationsLogTable.status, ["sent"]),
          gte(notificationsLogTable.sentAt, sixDaysAgo),
        ) as any,
      )
      .limit(1);
    if (recentSend.length > 0) continue;

    const daysSince = Math.floor((now.getTime() - new Date(client.lastVisitAt!).getTime()) / (1000 * 60 * 60 * 24));

    const text = buildReturnReminderMessage({
      clientName: cUser?.name ?? "Cliente",
      shopName: settings.shopName,
      daysSince,
    });

    const ok = await sendWhatsApp({ to: phone, text });
    await logNotification({ type: "return_reminder", toPhone: phone, status: ok ? "sent" : "failed" });
    logger.info({ clientId: client.id, daysSince, ok }, "Return reminder dispatched");
  }
}

// ── Public: job runners (used by node-cron locally and Netlify scheduled fn) ──

export async function runReminderJob() {
  const settings = await getSettings();
  if (!settings?.whatsappEnabled) return;
  await processReminders(settings, 24, "reminder_24h", 5);
  await processReminders(settings, 1, "reminder_1h", 5);
}

export async function runBirthdayJob() {
  const settings = await getSettings();
  if (!settings?.whatsappEnabled) return;
  await processBirthdayGreetings(settings);
}

export async function runReturnReminderJob() {
  const settings = await getSettings();
  if (!settings?.whatsappEnabled) return;
  await processReturnReminders(settings);
}

// ── Public: start scheduler (long-running server only) ────────────────────────

export function startScheduler() {
  // Appointment reminders — every 5 minutes
  cron.schedule("*/5 * * * *", () =>
    runReminderJob().catch((err) => logger.error({ err }, "Reminder scheduler error")),
  );
  // Birthday greetings — every day at 09:00
  cron.schedule("0 9 * * *", () =>
    runBirthdayJob().catch((err) => logger.error({ err }, "Birthday scheduler error")),
  );
  // Return reminders — every Monday at 10:00
  cron.schedule("0 10 * * 1", () =>
    runReturnReminderJob().catch((err) => logger.error({ err }, "Return reminder scheduler error")),
  );
  logger.info("WhatsApp reminder scheduler started (every 5 minutes)");
}
