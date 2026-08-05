/**
 * Scheduling Service
 * ──────────────────
 * Computes available time slots for a professional on a given date,
 * enforcing business hours, break times, vacations, and existing appointments.
 */

import { db } from "@workspace/db";
import {
  professionalSchedulesTable,
  professionalVacationsTable,
  appointmentsTable,
} from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";

const SLOT_INTERVAL = 30; // minutes — can later be driven by settings table

export interface TimeSlot {
  time: string;      // "HH:MM"
  available: boolean;
}

function parseTime(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60).toString().padStart(2, "0");
  const m = (minutes % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
}

/**
 * Build a list of slot start times for a work window,
 * excluding the break period.
 */
function buildSlots(
  startMin: number,
  endMin: number,
  breakStartMin: number | null,
  breakEndMin: number | null,
): string[] {
  const slots: string[] = [];
  for (let t = startMin; t < endMin; t += SLOT_INTERVAL) {
    if (breakStartMin !== null && breakEndMin !== null) {
      if (t >= breakStartMin && t < breakEndMin) continue;
    }
    slots.push(formatTime(t));
  }
  return slots;
}

/**
 * Returns the slots that would be blocked if a booking of `durationMinutes`
 * started at `slotTimeMin`.
 */
function occupiedSlots(slotTimeMin: number, durationMinutes: number): Set<string> {
  const set = new Set<string>();
  const end = slotTimeMin + durationMinutes;
  for (let t = slotTimeMin; t < end; t += SLOT_INTERVAL) {
    set.add(formatTime(t));
  }
  return set;
}

export async function getAvailableSlots(params: {
  professionalId: string;
  date: string;          // "YYYY-MM-DD"
  durationMinutes: number;
}): Promise<TimeSlot[]> {
  const { professionalId, date, durationMinutes } = params;

  // 1. Check if professional has a vacation on this date
  const vacations = await db
    .select()
    .from(professionalVacationsTable)
    .where(
      and(
        eq(professionalVacationsTable.professionalId, professionalId),
        eq(professionalVacationsTable.date, date),
      ),
    );
  if (vacations.length > 0) return [];

  // 2. Get schedule for the day of week
  const dayOfWeek = new Date(date + "T12:00:00Z").getUTCDay(); // 0=Sun
  const schedules = await db
    .select()
    .from(professionalSchedulesTable)
    .where(
      and(
        eq(professionalSchedulesTable.professionalId, professionalId),
        eq(professionalSchedulesTable.dayOfWeek, dayOfWeek),
        eq(professionalSchedulesTable.active, true),
      ),
    );
  if (schedules.length === 0) return [];

  const sched = schedules[0]!;
  const workStart = parseTime(sched.startTime);
  const workEnd = parseTime(sched.endTime);
  const breakStart = sched.breakStart ? parseTime(sched.breakStart) : null;
  const breakEnd = sched.breakEnd ? parseTime(sched.breakEnd) : null;

  const allSlots = buildSlots(workStart, workEnd, breakStart, breakEnd);

  // 3. Get existing appointments for this professional on this date
  const dayStart = new Date(`${date}T00:00:00.000Z`);
  const dayEnd = new Date(`${date}T23:59:59.999Z`);

  const existing = await db
    .select({
      scheduledAt: appointmentsTable.scheduledAt,
      endsAt: appointmentsTable.endsAt,
    })
    .from(appointmentsTable)
    .where(
      and(
        eq(appointmentsTable.professionalId, professionalId),
        sql`${appointmentsTable.scheduledAt} >= ${dayStart}`,
        sql`${appointmentsTable.scheduledAt} <= ${dayEnd}`,
        sql`${appointmentsTable.status} NOT IN ('cancelled', 'no_show')`,
      ),
    );

  // Build set of all blocked slots
  const blocked = new Set<string>();
  for (const appt of existing) {
    const startMin = appt.scheduledAt.getHours() * 60 + appt.scheduledAt.getMinutes();
    const endMin = appt.endsAt.getHours() * 60 + appt.endsAt.getMinutes();
    for (let t = startMin; t < endMin; t += SLOT_INTERVAL) {
      blocked.add(formatTime(t));
    }
  }

  // 4. Mark each slot as available or not
  // A slot is available if ALL slots it would occupy (for the service duration) are free
  return allSlots.map((slotTime) => {
    const slotMin = parseTime(slotTime);
    const needed = occupiedSlots(slotMin, durationMinutes);
    // Also must not exceed work end
    const slotEndMin = slotMin + durationMinutes;
    if (slotEndMin > workEnd) return { time: slotTime, available: false };
    // Check break collision
    if (breakStart !== null && breakEnd !== null) {
      for (const t of needed) {
        const tMin = parseTime(t);
        if (tMin >= breakStart && tMin < breakEnd) return { time: slotTime, available: false };
      }
    }
    const isAvailable = [...needed].every((t) => !blocked.has(t));
    return { time: slotTime, available: isAvailable };
  });
}
