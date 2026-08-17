import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { db } from "@workspace/db";
import { usersTable, clientsTable } from "@workspace/db";
import { eq, or } from "drizzle-orm";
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

// ── Zod schemas ───────────────────────────────────────────────────────────────

const RegisterSchema = z.object({
  name:     z.string().min(2, "Nome muito curto").max(100),
  email:    z.string().email("Email inválido"),
  phone:    z.string().min(8, "Telefone inválido").max(20),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres").max(128),
});

const LoginSchema = z.object({
  // accepts username OR e-mail
  login:    z.string().min(1, "Usuário ou e-mail obrigatório"),
  password: z.string().min(1, "Senha obrigatória"),
});

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Senha atual obrigatória"),
  newPassword:     z.string().min(6, "Nova senha deve ter pelo menos 6 caracteres").max(128),
});

const RefreshSchema = z.object({
  refreshToken: z.string().min(1, "refreshToken obrigatório"),
});

// ── DTO ───────────────────────────────────────────────────────────────────────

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

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Validate body against a Zod schema; sends 400 and returns null on failure. */
function validateBody<T>(
  schema: z.ZodType<T>,
  body: unknown,
  res: Response,
): T | null {
  const result = schema.safeParse(body);
  if (!result.success) {
    const messages = result.error.issues.map((i) => i.message).join("; ");
    res.status(400).json({ error: messages });
    return null;
  }
  return result.data;
}

// ── Routes ────────────────────────────────────────────────────────────────────

// POST /api/auth/register
router.post("/register", async (req: Request, res: Response) => {
  const data = validateBody(RegisterSchema, req.body, res);
  if (!data) return;

  const existing = await db.select().from(usersTable).where(eq(usersTable.email, data.email)).limit(1);
  if (existing.length > 0) {
    res.status(409).json({ error: "Email already in use" });
    return;
  }

  const passwordHash = await hashPassword(data.password);
  const [user] = await db
    .insert(usersTable)
    .values({ name: data.name, email: data.email, passwordHash, phone: data.phone, role: "client" })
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
  const data = validateBody(LoginSchema, req.body, res);
  if (!data) return;

  // Accept username OR e-mail
  const isEmail = data.login.includes("@");
  const [user] = await db
    .select()
    .from(usersTable)
    .where(
      isEmail
        ? eq(usersTable.email, data.login)
        : eq(usersTable.username, data.login),
    )
    .limit(1);
  if (!user || !user.active) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const valid = await comparePassword(data.password, user.passwordHash);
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
  const data = validateBody(ChangePasswordSchema, req.body, res);
  if (!data) return;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id)).limit(1);
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  const valid = await comparePassword(data.currentPassword, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Senha atual incorreta" });
    return;
  }

  const passwordHash = await hashPassword(data.newPassword);
  const [updated] = await db
    .update(usersTable)
    .set({ passwordHash, mustChangePassword: false, updatedAt: new Date() } as any)
    .where(eq(usersTable.id, user.id))
    .returning();

  res.json({ success: true, user: userToDto(updated!) });
});

// POST /api/auth/refresh
router.post("/refresh", async (req: Request, res: Response) => {
  const data = validateBody(RefreshSchema, req.body, res);
  if (!data) return;

  const isValid = await validateRefreshToken(data.refreshToken);
  if (!isValid) { res.status(401).json({ error: "Invalid or expired refresh token" }); return; }

  let payload;
  try { payload = verifyRefreshToken(data.refreshToken); }
  catch { res.status(401).json({ error: "Invalid token" }); return; }

  await revokeRefreshToken(data.refreshToken);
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
