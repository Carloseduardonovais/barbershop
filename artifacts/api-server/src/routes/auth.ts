import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { usersTable, clientsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  hashPassword,
  comparePassword,
  signAccessToken,
  signRefreshToken,
  saveRefreshToken,
  validateRefreshToken,
  revokeRefreshToken,
  verifyRefreshToken,
} from "../services/auth";
import { requireAuth } from "../middlewares/auth";

const router = Router();

function userToDto(u: typeof usersTable.$inferSelect) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    active: u.active,
    avatarUrl: u.avatarUrl ?? null,
    mustChangePassword: (u as any).mustChangePassword ?? false,
    createdAt: u.createdAt,
  };
}

// POST /api/auth/register
router.post("/register", async (req: Request, res: Response) => {
  const { name, email, password, phone } = req.body;
  if (!name || !email || !password || !phone) {
    res.status(400).json({ error: "All fields are required" });
    return;
  }

  const existing = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
  if (existing.length > 0) {
    res.status(409).json({ error: "Email already in use" });
    return;
  }

  const passwordHash = await hashPassword(password);
  const [user] = await db
    .insert(usersTable)
    .values({ name, email, passwordHash, phone, role: "client" })
    .returning();

  if (!user) { res.status(500).json({ error: "Failed to create user" }); return; }

  // Auto-create client profile
  await db.insert(clientsTable).values({ userId: user.id }).onConflictDoNothing();

  const accessToken = signAccessToken(user.id, user.role);
  const refreshToken = signRefreshToken(user.id, user.role);
  await saveRefreshToken(user.id, refreshToken);

  res.status(201).json({ accessToken, refreshToken, user: userToDto(user) });
});

// POST /api/auth/login
router.post("/login", async (req: Request, res: Response) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "Email and password required" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
  if (!user || !user.active) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const valid = await comparePassword(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const accessToken = signAccessToken(user.id, user.role);
  const refreshToken = signRefreshToken(user.id, user.role);
  await saveRefreshToken(user.id, refreshToken);

  res.json({ accessToken, refreshToken, user: userToDto(user) });
});

// POST /api/auth/change-password — authenticated; clears mustChangePassword flag
router.post("/change-password", requireAuth, async (req: Request, res: Response) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    res.status(400).json({ error: "currentPassword and newPassword are required" });
    return;
  }
  if (newPassword.length < 6) {
    res.status(400).json({ error: "New password must be at least 6 characters" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id)).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  const valid = await comparePassword(currentPassword, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Senha atual incorreta" });
    return;
  }

  const passwordHash = await hashPassword(newPassword);
  const [updated] = await db
    .update(usersTable)
    .set({ passwordHash, mustChangePassword: false, updatedAt: new Date() } as any)
    .where(eq(usersTable.id, user.id))
    .returning();

  res.json({ success: true, user: userToDto(updated!) });
});

// POST /api/auth/refresh
router.post("/refresh", async (req: Request, res: Response) => {
  const { refreshToken } = req.body;
  if (!refreshToken) { res.status(400).json({ error: "refreshToken required" }); return; }

  const isValid = await validateRefreshToken(refreshToken);
  if (!isValid) { res.status(401).json({ error: "Invalid or expired refresh token" }); return; }

  let payload;
  try { payload = verifyRefreshToken(refreshToken); }
  catch { res.status(401).json({ error: "Invalid token" }); return; }

  await revokeRefreshToken(refreshToken);
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, payload.sub)).limit(1);
  if (!user || !user.active) { res.status(401).json({ error: "User not found" }); return; }

  const newAccess = signAccessToken(user.id, user.role);
  const newRefresh = signRefreshToken(user.id, user.role);
  await saveRefreshToken(user.id, newRefresh);

  res.json({ accessToken: newAccess, refreshToken: newRefresh, user: userToDto(user) });
});

// POST /api/auth/logout
router.post("/logout", async (req: Request, res: Response) => {
  const { refreshToken } = req.body;
  if (refreshToken) await revokeRefreshToken(refreshToken);
  res.status(204).end();
});

// GET /api/auth/me
router.get("/me", requireAuth, async (req: Request, res: Response) => {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id)).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  res.json(userToDto(user));
});

export default router;
