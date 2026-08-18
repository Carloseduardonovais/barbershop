/**
 * Startup data migration — runs once on server boot.
 * Safe to run multiple times (idempotent).
 *
 * Purpose: ensure the admin user has username="admin" and the test password
 * set correctly, even in production where the seed script doesn't run.
 */
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq, isNull, and } from "drizzle-orm";
import { hashPassword } from "../services/auth";
import { logger } from "./logger";

const ADMIN_EMAIL = "carlos.antraco@gmail.com";
const ADMIN_USERNAME = "admin";
const ADMIN_PASSWORD = "1234";

export async function runStartupMigration(): Promise<void> {
  try {
    // Set username + password for the admin user if username is not yet set.
    // This is idempotent: once username is set the WHERE clause won't match again.
    const [existing] = await db
      .select({ id: usersTable.id, username: usersTable.username })
      .from(usersTable)
      .where(eq(usersTable.email, ADMIN_EMAIL))
      .limit(1);

    if (!existing) {
      logger.warn("Startup migration: admin user not found — skipping.");
      return;
    }

    if (existing.username === ADMIN_USERNAME) {
      // Already migrated — nothing to do.
      return;
    }

    const passwordHash = await hashPassword(ADMIN_PASSWORD);
    await db
      .update(usersTable)
      .set({
        username: ADMIN_USERNAME,
        passwordHash,
        mustChangePassword: false,
      } as any)
      .where(
        and(
          eq(usersTable.email, ADMIN_EMAIL),
          isNull(usersTable.username),
        ),
      );

    logger.info("Startup migration: admin username and password configured.");
  } catch (err) {
    // Non-fatal: log and continue. The app can still serve requests.
    logger.error({ err }, "Startup migration failed (non-fatal).");
  }
}
