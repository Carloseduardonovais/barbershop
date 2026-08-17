/**
 * Seed script — Idempotent. Safe to run multiple times.
 * Usage: pnpm --filter @workspace/api-server run seed
 *
 * Admin user: username=admin / 1234  (também acessível por carlos.antraco@gmail.com)
 * Professionals: carlos@barberhub.com, bruno@barberhub.com, fernanda@barberhub.com / prof123
 * Clients: joao@email.com, rafael@email.com, marina@email.com / client123
 */
import { db } from "@workspace/db";
import {
  usersTable,
  clientsTable,
  professionalsTable,
  professionalSchedulesTable,
  professionalServicesTable,
  servicesTable,
  productsTable,
  productCategoriesTable,
  settingsTable,
  appointmentsTable,
  appointmentServicesTable,
  paymentsTable,
} from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";

async function hash(p: string) {
  return bcrypt.hash(p, 12);
}

// ── Helpers ──────────────────────────────────────────────────────────────────
async function upsertUser(values: {
  name: string; email: string; username?: string; passwordHash: string; phone: string;
  role: "admin" | "professional" | "client"; mustChangePassword?: boolean;
}) {
  const existing = await db.select().from(usersTable).where(eq(usersTable.email, values.email)).limit(1);
  if (existing.length > 0) {
    const [updated] = await db.update(usersTable).set({
      name: values.name, passwordHash: values.passwordHash,
      phone: values.phone, role: values.role,
      username: values.username ?? null,
      mustChangePassword: values.mustChangePassword ?? false,
    }).where(eq(usersTable.email, values.email)).returning();
    return updated!;
  }
  const [created] = await db.insert(usersTable).values({
    ...values, mustChangePassword: values.mustChangePassword ?? false,
  } as any).returning();
  return created!;
}

function futureDt(daysAhead: number, hour: number) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, 0, 0, 0);
  return d;
}

// ─────────────────────────────────────────────────────────────────────────────
async function seed() {
  console.log("🌱 Iniciando seed do banco de dados…");

  // ── 1. SETTINGS ─────────────────────────────────────────────────────────────
  const existingSettings = await db.select().from(settingsTable).limit(1);
  if (existingSettings.length === 0) {
    await db.insert(settingsTable).values({
      shopName: "Mk Barbershop Unissex",
      address: "Rua das Flores, 123 — Centro, São Paulo - SP",
      phone: "(11) 9 8888-0000",
      email: "contato@mkbarbershop.com.br",
      instagramUrl: "https://instagram.com/mkbarbershop",
      slogan: "Estilo e personalidade em cada corte.",
      brandTagline: "Barbearia & Beleza Unissex",
    } as any);
    console.log("  ✓ configurações criadas");
  } else {
    console.log("  ↩ configurações já existem — mantendo valores atuais");
  }

  // ── 2. ADMIN USER ────────────────────────────────────────────────────────────
  const adminUser = await upsertUser({
    name: "Carlos Antraco",
    email: "carlos.antraco@gmail.com",
    username: "admin",
    passwordHash: await hash("1234"),
    phone: "5511999999999",
    role: "admin",
    mustChangePassword: false,
  });
  console.log("  ✓ admin: usuario=admin / 1234  (ou carlos.antraco@gmail.com)");

  // ── 3. PROFESSIONAL USERS ───────────────────────────────────────────────────
  const userCarlos = await upsertUser({ name: "Carlos Silva", email: "carlos@barberhub.com", passwordHash: await hash("prof123"), phone: "5511988881111", role: "professional" });
  const userBruno  = await upsertUser({ name: "Bruno Mendes",  email: "bruno@barberhub.com",  passwordHash: await hash("prof123"), phone: "5511988882222", role: "professional" });
  const userFernanda = await upsertUser({ name: "Fernanda Costa", email: "fernanda@barberhub.com", passwordHash: await hash("prof123"), phone: "5511988883333", role: "professional" });
  console.log("  ✓ usuários profissionais");

  // ── 4. PROFESSIONALS ────────────────────────────────────────────────────────
  async function upsertProfessional(userId: string, specialty: string, bio: string) {
    const existing = await db.select().from(professionalsTable).where(eq(professionalsTable.userId, userId)).limit(1);
    if (existing.length > 0) return existing[0]!;
    const [created] = await db.insert(professionalsTable).values({ userId, specialty, bio } as any).returning();
    return created!;
  }
  const profCarlos   = await upsertProfessional(userCarlos.id,   "barber",     "10 anos de experiência em cortes clássicos e modernos.");
  const profBruno    = await upsertProfessional(userBruno.id,    "barber",     "Especialista em barba e degradê artístico.");
  const profFernanda = await upsertProfessional(userFernanda.id, "manicurist", "Especialista em nail art e esmaltação em gel.");
  console.log("  ✓ profissionais");

  // ── 5. SERVICES (free-text categories) ─────────────────────────────────────
  // Clear existing data in dependency order before re-seeding
  await db.execute(sql`DELETE FROM payments`);
  await db.execute(sql`DELETE FROM appointment_services`);
  await db.execute(sql`DELETE FROM appointments`);
  await db.delete(professionalServicesTable);
  await db.delete(servicesTable);

  const serviceRows = await db.insert(servicesTable).values([
    { name: "Corte de Cabelo",  category: "Cabelo",  description: "Corte moderno com acabamento caprichado",    price: "45", durationMinutes: 30, sortOrder: 1 },
    { name: "Barba",            category: "Barba",   description: "Modelagem e hidratação da barba",            price: "35", durationMinutes: 30, sortOrder: 2 },
    { name: "Corte + Barba",    category: "Combo",   description: "Combo completo corte e barba",               price: "75", durationMinutes: 60, sortOrder: 3 },
    { name: "Pigmentação",      category: "Cabelo",  description: "Pigmentação para cabelos grisalhos",         price: "55", durationMinutes: 30, sortOrder: 4 },
    { name: "Manicure",         category: "Unhas",   description: "Esmaltação e cuidado das cutículas",         price: "40", durationMinutes: 45, sortOrder: 5 },
    { name: "Pedicure",         category: "Unhas",   description: "Tratamento completo dos pés",                price: "50", durationMinutes: 60, sortOrder: 6 },
    { name: "Sobrancelha",      category: "Cabelo",  description: "Design de sobrancelha masculina e feminina", price: "25", durationMinutes: 20, sortOrder: 7 },
  ] as any).returning();
  console.log(`  ✓ ${serviceRows.length} serviços (categorias livres)`);

  const corte       = serviceRows.find(s => s.name === "Corte de Cabelo")!;
  const barba       = serviceRows.find(s => s.name === "Barba")!;
  const combo       = serviceRows.find(s => s.name === "Corte + Barba")!;
  const pig         = serviceRows.find(s => s.name === "Pigmentação")!;
  const manicure    = serviceRows.find(s => s.name === "Manicure")!;
  const pedicure    = serviceRows.find(s => s.name === "Pedicure")!;
  const sobrancelha = serviceRows.find(s => s.name === "Sobrancelha")!;

  // Professional ↔ Service links
  const barberSvcs = [corte, barba, combo, pig, sobrancelha];
  for (const svc of barberSvcs) {
    await db.insert(professionalServicesTable).values({ professionalId: profCarlos.id,  serviceId: svc.id });
    await db.insert(professionalServicesTable).values({ professionalId: profBruno.id,   serviceId: svc.id });
  }
  await db.insert(professionalServicesTable).values({ professionalId: profFernanda.id, serviceId: manicure.id });
  await db.insert(professionalServicesTable).values({ professionalId: profFernanda.id, serviceId: pedicure.id });

  // ── 6. SCHEDULES ────────────────────────────────────────────────────────────
  await db.delete(professionalSchedulesTable);
  const weekDays = [1, 2, 3, 4, 5, 6];
  for (const prof of [profCarlos, profBruno, profFernanda]) {
    await db.insert(professionalSchedulesTable).values(
      weekDays.map(d => ({ professionalId: prof.id, dayOfWeek: d, startTime: "09:00", endTime: "19:00", breakStart: "12:00", breakEnd: "13:00", active: true }))
    );
  }
  console.log("  ✓ horários configurados");

  // ── 7. CLIENT USERS ─────────────────────────────────────────────────────────
  const userJoao    = await upsertUser({ name: "João Pedro Santos", email: "joao@email.com",    passwordHash: await hash("client123"), phone: "5511977771111", role: "client" });
  const userRafael  = await upsertUser({ name: "Rafael Oliveira",   email: "rafael@email.com",  passwordHash: await hash("client123"), phone: "5511977772222", role: "client" });
  const userMarina  = await upsertUser({ name: "Marina Lima",       email: "marina@email.com",  passwordHash: await hash("client123"), phone: "5511977773333", role: "client" });

  async function upsertClient(userId: string) {
    const existing = await db.select().from(clientsTable).where(eq(clientsTable.userId, userId)).limit(1);
    if (existing.length > 0) return existing[0]!;
    const [created] = await db.insert(clientsTable).values({ userId }).returning();
    return created!;
  }
  const clientJoao   = await upsertClient(userJoao.id);
  const clientRafael = await upsertClient(userRafael.id);
  const clientMarina = await upsertClient(userMarina.id);
  console.log("  ✓ 3 clientes");

  // ── 8. APPOINTMENTS ─────────────────────────────────────────────────────────
  // (already cleared in step 5 — no need to delete again)

  const upcoming = [
    { prof: profCarlos,   client: clientJoao,   date: futureDt(1, 10), svc: corte,    method: "pix"  as const },
    { prof: profBruno,    client: clientRafael, date: futureDt(2, 14), svc: barba,    method: "cash" as const },
    { prof: profFernanda, client: clientMarina, date: futureDt(3, 11), svc: manicure, method: "card" as const },
    { prof: profCarlos,   client: clientJoao,   date: futureDt(5, 15), svc: combo,    method: "pix"  as const },
  ];

  for (const a of upcoming) {
    const endsAt = new Date(a.date.getTime() + a.svc.durationMinutes * 60_000);
    const [appt] = await db.insert(appointmentsTable).values({
      clientId: a.client.id, professionalId: a.prof.id,
      status: "confirmed", scheduledAt: a.date, endsAt,
      paymentMethod: a.method, totalPrice: a.svc.price, createdByRole: "client",
    }).returning();
    await db.insert(appointmentServicesTable).values({
      appointmentId: appt!.id, serviceId: a.svc.id,
      serviceName: a.svc.name, priceAtTime: a.svc.price, durationMinutes: a.svc.durationMinutes,
    });
  }

  // Completed past appointment
  const pastDate = futureDt(-2, 10);
  const pastEnd  = new Date(pastDate.getTime() + corte.durationMinutes * 60_000);
  const [pastAppt] = await db.insert(appointmentsTable).values({
    clientId: clientJoao.id, professionalId: profCarlos.id,
    status: "completed", scheduledAt: pastDate, endsAt: pastEnd,
    paymentMethod: "pix", totalPrice: corte.price, createdByRole: "client",
  }).returning();
  await db.insert(appointmentServicesTable).values({
    appointmentId: pastAppt!.id, serviceId: corte.id,
    serviceName: corte.name, priceAtTime: corte.price, durationMinutes: corte.durationMinutes,
  });
  await db.insert(paymentsTable).values({
    appointmentId: pastAppt!.id, method: "pix", amount: corte.price, status: "paid", paidAt: new Date(),
  });
  await db.update(clientsTable).set({ totalVisits: 1, lastVisitAt: pastDate }).where(eq(clientsTable.id, clientJoao.id));
  console.log("  ✓ agendamentos");

  // ── 9. PRODUCT CATEGORIES ───────────────────────────────────────────────────
  // Upsert categories — delete and re-insert dev data
  await db.delete(productCategoriesTable);
  await db.insert(productCategoriesTable).values([
    { name: "Finalizadores",         scope: "product", active: true, sortOrder: 1, color: "#6366f1", description: "Pomadas, ceras e géis" },
    { name: "Shampoo & Condicionador", scope: "product", active: true, sortOrder: 2, color: "#0ea5e9", description: "Produtos de lavagem" },
    { name: "Esmaltes",              scope: "product", active: true, sortOrder: 3, color: "#ec4899", description: "Esmaltes e tratamentos" },
    { name: "Manicure",              scope: "product", active: true, sortOrder: 4, color: "#f43f5e", description: "Acessórios de manicure" },
    { name: "Doces Venezuelanos",    scope: "food",    active: true, sortOrder: 1, color: "#f59e0b", description: "Doces tradicionais da Venezuela" },
    { name: "Bebidas",               scope: "food",    active: true, sortOrder: 2, color: "#10b981", description: "Refrigerantes e sucos" },
  ] as any).returning();
  console.log("  ✓ categorias de produtos");

  // ── 10. PRODUCTS ─────────────────────────────────────────────────────────────
  await db.delete(productsTable);
  const productRows = await db.insert(productsTable).values([
    // Produtos (type: 'product')
    { name: "Pomada Modeladora Black",   type: "product", category: "Finalizadores",           sku: "POM001", unit: "unidade", minStock: "5",  costPrice: "18", salePrice: "35", stockQuantity: "20", forSale: true,  active: true },
    { name: "Shampoo para Barba",        type: "product", category: "Shampoo & Condicionador", sku: "SHA001", unit: "unidade", minStock: "3",  costPrice: "22", salePrice: "45", stockQuantity: "20", forSale: true,  active: true },
    { name: "Óleo de Barba Premium",     type: "product", category: "Finalizadores",           sku: "OLE001", unit: "unidade", minStock: "5",  costPrice: "25", salePrice: "55", stockQuantity: "20", forSale: true,  active: true },
    { name: "Esmalte Base Coat",         type: "product", category: "Esmaltes",                sku: "ESM001", unit: "unidade", minStock: "10", costPrice: "8",  salePrice: "15", stockQuantity: "20", forSale: false, active: true },
    { name: "Removedor de Esmalte",      type: "product", category: "Manicure",                sku: "REM001", unit: "frasco",  minStock: "5",  costPrice: "5",  salePrice: "12", stockQuantity: "20", forSale: false, active: true },
    { name: "Cera de Acabamento",        type: "product", category: "Finalizadores",           sku: "CER001", unit: "unidade", minStock: "4",  costPrice: "30", salePrice: "60", stockQuantity: "3",  forSale: true,  active: true }, // low stock
    // Alimentos (type: 'food')
    { name: "Tequeño Venezolano",        type: "food",    category: "Doces Venezuelanos",      sku: "TEQ001", unit: "unidade", minStock: "5",  costPrice: "4",  salePrice: "8",  stockQuantity: "30", forSale: true,  active: true },
    { name: "Cachapa",                   type: "food",    category: "Doces Venezuelanos",      sku: "CAC001", unit: "unidade", minStock: "3",  costPrice: "6",  salePrice: "12", stockQuantity: "15", forSale: true,  active: true },
    { name: "Papelon con Limon",         type: "food",    category: "Doces Venezuelanos",      sku: "PAP001", unit: "unidade", minStock: "5",  costPrice: "3",  salePrice: "6",  stockQuantity: "20", forSale: true,  active: true },
    // Bebidas (type: 'beverage')
    { name: "Malta Polar",               type: "beverage", category: "Bebidas",                sku: "MAL001", unit: "lata",    minStock: "6",  costPrice: "5",  salePrice: "10", stockQuantity: "24", forSale: true,  active: true },
    { name: "Papelón con Limón - Litro", type: "beverage", category: "Bebidas",                sku: "PAL001", unit: "litro",   minStock: "3",  costPrice: "8",  salePrice: "15", stockQuantity: "10", forSale: true,  active: true },
  ] as any).returning();
  console.log(`  ✓ ${productRows.length} produtos (com campo type)`);

  // ── FIM ──────────────────────────────────────────────────────────────────────
  console.log("\n✅ Seed concluído com sucesso!");
  console.log("─────────────────────────────────────────────────");
  console.log("  Admin:        usuario=admin / 1234  (ou carlos.antraco@gmail.com)");
  console.log("  Barbeiros:    carlos@barberhub.com, bruno@barberhub.com / prof123");
  console.log("  Manicure:     fernanda@barberhub.com / prof123");
  console.log("  Clientes:     joao@email.com, rafael@email.com, marina@email.com / client123");
  console.log("─────────────────────────────────────────────────");

  process.exit(0);
}

seed().catch((err) => { console.error("❌ Erro no seed:", err); process.exit(1); });
