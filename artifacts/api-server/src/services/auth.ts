import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { db } from "@workspace/db";
import { usersTable, refreshTokensTable } from "@workspace/db";
import { eq, and, gt, sql } from "drizzle-orm";
import { logger } from "../lib/logger";

const DEFAULT_ACCESS_SECRET = "barberhub-access-secret-change-in-prod";
const DEFAULT_REFRESH_SECRET = "barberhub-refresh-secret-change-in-prod";

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET ?? DEFAULT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET ?? DEFAULT_REFRESH_SECRET;

if (process.env.NODE_ENV === "production") {
  if (ACCESS_SECRET === DEFAULT_ACCESS_SECRET || REFRESH_SECRET === DEFAULT_REFRESH_SECRET) {
    // Log but do not throw — let the app start, but make the misconfiguration visible
    console.error(
      "[SECURITY] JWT_ACCESS_SECRET / JWT_REFRESH_SECRET are using default values in production. " +
      "Set strong secrets via environment variables immediately.",
    );
  }
}
const ACCESS_EXPIRES = "15m";
const REFRESH_EXPIRES = "7d";

export interface TokenPayload {
  sub: string;
  role: string;
  iat?: number;
  exp?: number;
}

export function signAccessToken(userId: string, role: string): string {
  return jwt.sign({ sub: userId, role } as TokenPayload, ACCESS_SECRET, {
    expiresIn: ACCESS_EXPIRES,
  });
}

export function signRefreshToken(userId: string, role: string): string {
  // jti (JWT ID) ensures uniqueness even when two tokens are issued in the same second
  return jwt.sign({ sub: userId, role, jti: crypto.randomUUID() } as TokenPayload, REFRESH_SECRET, {
    expiresIn: REFRESH_EXPIRES,
  });
}

export function verifyAccessToken(token: string): TokenPayload {
  return jwt.verify(token, ACCESS_SECRET) as TokenPayload;
}

export function verifyRefreshToken(token: string): TokenPayload {
  return jwt.verify(token, REFRESH_SECRET) as TokenPayload;
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function comparePassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function saveRefreshToken(userId: string, token: string): Promise<void> {
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db.insert(refreshTokensTable).values({ userId, token, expiresAt });
}

export async function revokeRefreshToken(token: string): Promise<void> {
  await db.delete(refreshTokensTable).where(eq(refreshTokensTable.token, token));
}

export async function validateRefreshToken(token: string): Promise<boolean> {
  const records = await db
    .select()
    .from(refreshTokensTable)
    .where(
      and(
        eq(refreshTokensTable.token, token),
        gt(refreshTokensTable.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return records.length > 0;
}

export async function cleanExpiredTokens(): Promise<void> {
  await db.delete(refreshTokensTable).where(
    sql`${refreshTokensTable.expiresAt} < now()`,
  );
}
