/**
 * Seed script — run with:
 *   pnpm --filter @workspace/api-server run seed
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
  productMovementsTable,
  settingsTable,
  appointmentsTable,
  appointmentServicesTable,
  paymentsTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";

async function hash(p: string) {
  return bcrypt.hash(p, 12);
}

async function seed() {
  console.log("🌱 Seeding database…");

  // ── Settings ──────────────────────────────────────────────────────────────
  const existing = await db.select().from(settingsTable).limit(1);
  if (existing.length === 0) {
    await db.insert(settingsTable).values({
      shopName: "BarberHub Premium",
      address: "Rua das Navalhas, 123 — Pinheiros, São Paulo - SP",
      phone: "(11) 9 8888-0000",
      email: "contato@barberhub.com",
      instagramUrl: "https://instagram.com/barberhub",
    });
  } else {
    await db.update(settingsTable).set({
      shopName: "BarberHub Premium",
      address: "Rua das Navalhas, 123 — Pinheiros, São Paulo - SP",
      phone: "(11) 9 8888-0000",
      email: "contato@barberhub.com",
      instagramUrl: "https://instagram.com/barberhub",
    });
  }

  // ── Services ──────────────────────────────────────────────────────────────
  const serviceRows = await db.insert(servicesTable).values([
    { name: "Corte de Cabelo",  category: "hair",     description: "Corte moderno com acabamento caprichado",   price: "45", durationMinutes: 30 },
    { name: "Barba",            category: "beard",    description: "Modelagem e hidratação da barba",           price: "35", durationMinutes: 30 },
    { name: "Corte + Barba",    category: "combo",    description: "Combo completo corte e barba",              price: "75", durationMinutes: 60 },
    { name: "Pigmentação",      category: "hair",     description: "Pigmentação para cabelos grisalhos",        price: "55", durationMinutes: 30 },
    { name: "Manicure",         category: "manicure", description: "Esmaltação e cuidado das cutículas",        price: "40", durationMinutes: 45 },
    { name: "Pedicure",         category: "pedicure", description: "Tratamento completo dos pés",              price: "50", durationMinutes: 60 },
    { name: "Sobrancelha",      category: "hair",     description: "Design de sobrancelha masculina",           price: "25", durationMinutes: 20 },
  ]).returning();
  console.log(`  ✓ ${serviceRows.length} services`);

  const corte    = serviceRows.find(s => s.name === "Corte de Cabelo")!;
  const barba    = serviceRows.find(s => s.name === "Barba")!;
  const combo    = serviceRows.find(s => s.name === "Corte + Barba")!;
  const pig      = serviceRows.find(s => s.name === "Pigmentação")!;
  const manicure = serviceRows.find(s => s.name === "Manicure")!;
  const pedicure = serviceRows.find(s => s.name === "Pedicure")!;
  const sobrancelha = serviceRows.find(s => s.name === "Sobrancelha")!;

  // ── Admin ─────────────────────────────────────────────────────────────────
  const [admin] = await db.insert(usersTable).values({
    name: "Admin BarberHub",
    email: "admin@barberhub.com",
    passwordHash: await hash("admin123"),
    phone: "5511999990000",
    role: "admin",
  }).returning();
  console.log("  ✓ admin user");

  // ── Professionals ─────────────────────────────────────────────────────────
  const [userCarlos] = await db.insert(usersTable).values({
    name: "Carlos Silva", email: "carlos@barberhub.com",
    passwordHash: await hash("prof123"), phone: "5511988881111", role: "professional",
  }).returning();
  const [userBruno] = await db.insert(usersTable).values({
    name: "Bruno Mendes", email: "bruno@barberhub.com",
    passwordHash: await hash("prof123"), phone: "5511988882222", role: "professional",
  }).returning();
  const [userFernanda] = await db.insert(usersTable).values({
    name: "Fernanda Costa", email: "fernanda@barberhub.com",
    passwordHash: await hash("prof123"), phone: "5511988883333", role: "professional",
  }).returning();

  const [profCarlos] = await db.insert(professionalsTable).values({ userId: userCarlos!.id, specialty: "barber", bio: "10 anos de experiência em cortes clássicos e modernos." }).returning();
  const [profBruno]  = await db.insert(professionalsTable).values({ userId: userBruno!.id,  specialty: "barber", bio: "Especialista em barba e degradê artístico." }).returning();
  const [profFernanda] = await db.insert(professionalsTable).values({ userId: userFernanda!.id, specialty: "manicurist", bio: "Especialista em nail art e esmaltação em gel." }).returning();
  console.log("  ✓ 3 professionals");

  // Professional services
  const barberSvcs = [corte, barba, combo, pig, sobrancelha];
  for (const svc of barberSvcs) {
    await db.insert(professionalServicesTable).values({ professionalId: profCarlos!.id, serviceId: svc.id });
    await db.insert(professionalServicesTable).values({ professionalId: profBruno!.id,  serviceId: svc.id });
  }
  await db.insert(professionalServicesTable).values({ professionalId: profFernanda!.id, serviceId: manicure.id });
  await db.insert(professionalServicesTable).values({ professionalId: profFernanda!.id, serviceId: pedicure.id });

  // Schedules — Mon–Sat 09:00–19:00, break 12:00–13:00
  const weekDays = [1, 2, 3, 4, 5, 6];
  for (const prof of [profCarlos!, profBruno!, profFernanda!]) {
    await db.insert(professionalSchedulesTable).values(
      weekDays.map(d => ({ professionalId: prof.id, dayOfWeek: d, startTime: "09:00", endTime: "19:00", breakStart: "12:00", breakEnd: "13:00", active: true }))
    );
  }
  console.log("  ✓ schedules set");

  // ── Clients ───────────────────────────────────────────────────────────────
  const [userJoao] = await db.insert(usersTable).values({ name: "João Pedro Santos", email: "joao@email.com", passwordHash: await hash("client123"), phone: "5511977771111", role: "client" }).returning();
  const [userRafael] = await db.insert(usersTable).values({ name: "Rafael Oliveira", email: "rafael@email.com", passwordHash: await hash("client123"), phone: "5511977772222", role: "client" }).returning();
  const [userMarina] = await db.insert(usersTable).values({ name: "Marina Lima", email: "marina@email.com", passwordHash: await hash("client123"), phone: "5511977773333", role: "client" }).returning();

  const [clientJoao] = await db.insert(clientsTable).values({ userId: userJoao!.id }).returning();
  const [clientRafael] = await db.insert(clientsTable).values({ userId: userRafael!.id }).returning();
  const [clientMarina] = await db.insert(clientsTable).values({ userId: userMarina!.id }).returning();
  console.log("  ✓ 3 clients");

  // ── Appointments ──────────────────────────────────────────────────────────
  function futureDt(daysAhead: number, hour: number) {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    d.setHours(hour, 0, 0, 0);
    return d;
  }

  // Upcoming appointments
  const upcoming = [
    { prof: profCarlos!, client: clientJoao!, date: futureDt(1, 10), svc: corte, method: "pix" as const },
    { prof: profBruno!,  client: clientRafael!, date: futureDt(2, 14), svc: barba, method: "cash" as const },
    { prof: profFernanda!, client: clientMarina!, date: futureDt(3, 11), svc: manicure, method: "card" as const },
    { prof: profCarlos!, client: clientJoao!, date: futureDt(5, 15), svc: combo, method: "pix" as const },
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

  // Completed past appointment (with payment)
  const pastDate = futureDt(-2, 10);
  const pastEnd  = new Date(pastDate.getTime() + corte.durationMinutes * 60_000);
  const [pastAppt] = await db.insert(appointmentsTable).values({
    clientId: clientJoao!.id, professionalId: profCarlos!.id,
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
  // Update client visits
  await db.update(clientsTable).set({ totalVisits: 1, lastVisitAt: pastDate }).where(eq(clientsTable.id, clientJoao!.id));
  console.log("  ✓ appointments");

  // ── Inventory ─────────────────────────────────────────────────────────────
  const productRows = await db.insert(productsTable).values([
    { name: "Pomada Modeladora Black", category: "Finalizadores", sku: "POM001", unit: "unidade", minStock: "5",  costPrice: "18", salePrice: "35", stockQuantity: "20" },
    { name: "Shampoo para Barba",      category: "Shampoo",       sku: "SHA001", unit: "unidade", minStock: "3",  costPrice: "22", salePrice: "45", stockQuantity: "20" },
    { name: "Óleo de Barba Premium",   category: "Finalizadores", sku: "OLE001", unit: "unidade", minStock: "5",  costPrice: "25", salePrice: "55", stockQuantity: "20" },
    { name: "Esmalte Base Coat",       category: "Esmaltes",      sku: "ESM001", unit: "unidade", minStock: "10", costPrice: "8",  salePrice: "15", stockQuantity: "20" },
    { name: "Removedor de Esmalte",    category: "Manicure",      sku: "REM001", unit: "frasco",  minStock: "5",  costPrice: "5",  salePrice: "12", stockQuantity: "20" },
    { name: "Cera de Acabamento",      category: "Finalizadores", sku: "CER001", unit: "unidade", minStock: "4",  costPrice: "30", salePrice: "60", stockQuantity: "3"  }, // intentionally low stock
  ]).returning();
  console.log(`  ✓ ${productRows.length} products`);

  console.log("\n✅ Seed complete!");
  console.log("  Admin:      admin@barberhub.com / admin123");
  console.log("  Barbeiros:  carlos@barberhub.com, bruno@barberhub.com / prof123");
  console.log("  Manicure:   fernanda@barberhub.com / prof123");
  console.log("  Clientes:   joao@email.com, rafael@email.com, marina@email.com / client123");

  process.exit(0);
}

seed().catch((err) => { console.error(err); process.exit(1); });
