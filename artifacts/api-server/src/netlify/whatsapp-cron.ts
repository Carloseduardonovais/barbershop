/**
 * Netlify Scheduled Function — runs every 5 min (schedule set in netlify.toml).
 * Replaces node-cron from the long-running server:
 *  - appointment reminders: every run
 *  - birthdays: daily 09:00 (America/Sao_Paulo)
 *  - return reminders: Mondays 10:00 (America/Sao_Paulo)
 */
import { logger } from "../lib/logger";
import {
  runReminderJob,
  runBirthdayJob,
  runReturnReminderJob,
} from "../services/scheduler";

function saoPauloNow() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "numeric",
    minute: "numeric",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { hour: Number(get("hour")), minute: Number(get("minute")), weekday: get("weekday") };
}

export const handler = async () => {
  const { hour, minute, weekday } = saoPauloNow();
  const firstSlotOfHour = minute < 5;

  const jobs: Array<[string, () => Promise<void>]> = [["reminders", runReminderJob]];
  if (hour === 9 && firstSlotOfHour) jobs.push(["birthdays", runBirthdayJob]);
  if (weekday === "Mon" && hour === 10 && firstSlotOfHour) jobs.push(["return", runReturnReminderJob]);

  for (const [name, job] of jobs) {
    try {
      await job();
    } catch (err) {
      logger.error({ err, job: name }, "Scheduled job failed");
    }
  }
  return { statusCode: 200, body: "ok" };
};
