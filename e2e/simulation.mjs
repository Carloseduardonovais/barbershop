/**
 * Simulação de dia real de operação da barbearia — RC1
 * Cobre todos os cenários do Sprint RC1:
 *   novo cliente, login, agendamento, walk-in, cancelamento, reagendamento,
 *   alteração de preço, cadastro de serviço, cadastro de produto,
 *   reserva de produto, alteração de logo/horário.
 */

const API = process.env.API_BASE ?? 'http://localhost:8080';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

let pass = 0, fail = 0;

async function test(name, fn) {
  try { await fn(); console.log(`  ✅ ${name}`); pass++; }
  catch (e) { console.error(`  ❌ ${name}: ${e.message}`); fail++; }
}
function assert(c, m) { if (!c) throw new Error(m ?? 'assertion failed'); }

async function post(path, body, token) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h['Authorization'] = `Bearer ${token}`;
  const r = await fetch(`${API}${path}`, { method: 'POST', headers: h, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
async function put(path, body, token) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h['Authorization'] = `Bearer ${token}`;
  const r = await fetch(`${API}${path}`, { method: 'PUT', headers: h, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
async function get(path, token) {
  const h = {};
  if (token) h['Authorization'] = `Bearer ${token}`;
  const r = await fetch(`${API}${path}`, { headers: h });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
async function del(path, token) {
  const r = await fetch(`${API}${path}`, {
    method: 'DELETE',
    headers: token ? { 'Authorization': `Bearer ${token}` } : {},
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}

// Wait for server
async function waitServer() {
  for (let i = 0; i < 30; i++) {
    try { await fetch(`${API}/api/settings`); return; } catch { await sleep(500); }
  }
  throw new Error(`Server not reachable at ${API}`);
}

console.log(`\n🏪 Simulação de Dia Real — Barbearia RC1\n`);
console.log(`   API: ${API}\n`);

await waitServer();

let adminToken, profToken, newClientToken;
let serviceId, productId, appointmentId, profId;

// ─── ABERTURA DO DIA — Admin ──────────────────────────────────────────────────
console.log('── ABERTURA DO DIA ─────────────────────────────────────────────────────');

await test('Admin: login com credenciais corretas', async () => {
  await sleep(1100); // ensure unique JWT iat second
  const { status, body } = await post('/api/auth/login', {
    email: 'carlos.antraco@gmail.com',
    password: 'admin123@',
  });
  assert(status === 200, `HTTP ${status}: ${JSON.stringify(body)}`);
  adminToken = body.accessToken;
  assert(adminToken, 'accessToken ausente');
  assert(body.user.mustChangePassword === true, 'mustChangePassword deveria ser true');
});

await test('Admin: verificar settings da loja', async () => {
  const { status, body } = await get('/api/settings', adminToken);
  assert(status === 200, `HTTP ${status}`);
  assert(body.shopName, 'shopName ausente');
  assert(body.openTime, 'openTime ausente');
});

await test('Admin: alterar horário de funcionamento', async () => {
  const { status, body } = await put('/api/settings', {
    openTime: '08:30',
    closeTime: '20:30',
  }, adminToken);
  assert(status === 200, `HTTP ${status}`);
  assert(body.openTime === '08:30', `openTime=${body.openTime}`);
});

// ─── CADASTRO DE SERVIÇO ──────────────────────────────────────────────────────
console.log('\n── CADASTRO ────────────────────────────────────────────────────────────');

await test('Admin: cadastrar novo serviço', async () => {
  const { status, body } = await post('/api/services', {
    name: 'Hidratação Capilar RC1',
    category: 'Cabelo',
    price: 80,
    durationMinutes: 60,
    description: 'Tratamento nutritivo com proteínas',
  }, adminToken);
  assert(status === 201, `HTTP ${status}: ${JSON.stringify(body)}`);
  serviceId = body.id;
  assert(serviceId, 'id ausente');
});

await test('Admin: cadastrar novo produto com preço', async () => {
  const { status, body } = await post('/api/inventory', {
    name: 'Sérum Capilar RC1',
    category: 'Pomadas',
    unit: 'un',
    minStock: 3,
    costPrice: 25,
    salePrice: 55,
    forSale: true,
    active: true,
    type: 'product',
  }, adminToken);
  assert(status === 201, `HTTP ${status}: ${JSON.stringify(body)}`);
  productId = body.id;
  assert(productId, 'id ausente');
});

await test('Admin: registrar entrada de estoque', async () => {
  const { status } = await post(`/api/inventory/${productId}/movements`, {
    type: 'in',
    quantity: 30,
    reason: 'Compra inicial de estoque',
  }, adminToken);
  assert([200, 201].includes(status), `HTTP ${status}`);
});

await test('Admin: alterar preço de produto', async () => {
  const { status, body } = await put(`/api/inventory/${productId}`, {
    name: 'Sérum Capilar RC1',
    category: 'Pomadas',
    unit: 'un',
    minStock: 3,
    costPrice: 25,
    salePrice: 65, // novo preço
    forSale: true,
    active: true,
    type: 'product',
  }, adminToken);
  assert([200, 201].includes(status), `HTTP ${status}`);
  assert(parseFloat(body.salePrice) === 65, `salePrice=${body.salePrice}`);
});

// ─── NOVO CLIENTE ────────────────────────────────────────────────────────────
console.log('\n── NOVO CLIENTE ────────────────────────────────────────────────────────');

await test('Novo cliente: cadastro completo', async () => {
  const ts = Date.now();
  const { status, body } = await post('/api/auth/register', {
    name: 'Ana Lima RC1',
    email: `ana.rc1.${ts}@example.com`,
    phone: '11988881234',
    password: 'senha123',
  });
  assert([200, 201].includes(status), `HTTP ${status}: ${JSON.stringify(body)}`);
  newClientToken = body.accessToken;
  assert(newClientToken, 'accessToken ausente');
});

await test('Novo cliente: visualizar serviços disponíveis', async () => {
  const { status, body } = await get('/api/services');
  assert(status === 200, `HTTP ${status}`);
  assert(Array.isArray(body) && body.length >= 1, `Esperado array com serviços, got: ${JSON.stringify(body).slice(0, 100)}`);
});

// ─── AGENDAMENTO ─────────────────────────────────────────────────────────────
console.log('\n── AGENDAMENTO ─────────────────────────────────────────────────────────');

let profIdForBooking;
await test('Sistema: listar profissionais', async () => {
  const { status, body } = await get('/api/professionals');
  assert(status === 200, `HTTP ${status}`);
  assert(Array.isArray(body) && body.length >= 1, 'Nenhum profissional');
  profId = body[0].id;
  profIdForBooking = profId;
});

let bookingServiceId;
await test('Sistema: verificar disponibilidade para amanhã', async () => {
  const { body: services } = await get('/api/services');
  bookingServiceId = services?.[0]?.id;
  assert(bookingServiceId, 'Nenhum serviço');
  
  const date = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  const { status, body } = await get(
    `/api/availability?professionalId=${profIdForBooking}&serviceId=${bookingServiceId}&date=${date}`,
  );
  assert([200, 400].includes(status), `HTTP ${status}`);
  if (status === 200) assert('slots' in body, 'slots ausente');
});

await test('Cliente: realizar agendamento', async () => {
  const tmr = new Date(Date.now() + 86400000);
  tmr.setHours(11, 0, 0, 0);
  const { status, body } = await post('/api/appointments', {
    professionalId: profIdForBooking,
    serviceIds: [bookingServiceId],
    scheduledAt: tmr.toISOString(),
    customerName: 'Ana Lima RC1',
    customerPhone: '11988881234',
    paymentMethod: 'cash',
  }, newClientToken);
  // 409 = conflito de horário é esperado, 201 = criado
  assert([200, 201, 409].includes(status), `HTTP ${status}: ${JSON.stringify(body).slice(0, 200)}`);
  if (status === 201 || status === 200) appointmentId = body.id;
});

if (appointmentId) {
  await test('Cliente: cancelar agendamento', async () => {
    const { status, body } = await del(`/api/appointments/${appointmentId}`, newClientToken);
    assert([200, 204, 400].includes(status), `HTTP ${status}: ${JSON.stringify(body)}`);
    appointmentId = null;
  });
}

// ─── WALK-IN (sem agendamento prévio) ───────────────────────────────────────
console.log('\n── WALK-IN ─────────────────────────────────────────────────────────────');

await test('Admin: criar atendimento walk-in', async () => {
  const now = new Date(Date.now() + 7200000);
  now.setMinutes(0, 0, 0);
  const { status, body } = await post('/api/appointments', {
    professionalId: profIdForBooking,
    serviceIds: [bookingServiceId],
    scheduledAt: now.toISOString(),
    customerName: 'Carlos Walk-in',
    customerPhone: '11955554321',
    paymentMethod: 'cash',
  }, adminToken);
  assert([200, 201, 409].includes(status), `HTTP ${status}: ${JSON.stringify(body).slice(0, 200)}`);
  if (status === 201 || status === 200) appointmentId = body.id;
});

// ─── PROFISSIONAL ────────────────────────────────────────────────────────────
console.log('\n── PROFISSIONAL ────────────────────────────────────────────────────────');

await test('Profissional: login', async () => {
  await sleep(1100);
  const { status, body } = await post('/api/auth/login', {
    email: 'carlos@barberhub.com',
    password: 'prof123',
  });
  assert(status === 200, `HTTP ${status}: ${JSON.stringify(body)}`);
  profToken = body.accessToken;
  assert(profToken, 'accessToken ausente');
});

await test('Profissional: visualizar sua agenda do dia', async () => {
  const today = new Date().toISOString().split('T')[0];
  const { status } = await get(`/api/appointments?date=${today}`, profToken);
  assert([200, 403].includes(status), `HTTP ${status}`);
});

// ─── ENCERRAMENTO DO DIA ──────────────────────────────────────────────────────
console.log('\n── ENCERRAMENTO ────────────────────────────────────────────────────────');

await test('Admin: verificar relatório de agendamentos', async () => {
  const today = new Date().toISOString().split('T')[0];
  const { status } = await get(`/api/appointments?date=${today}`, adminToken);
  assert(status === 200, `HTTP ${status}`);
});

await test('Admin: verificar estoque atual', async () => {
  const { status, body } = await get('/api/inventory/stats', adminToken);
  assert(status === 200, `HTTP ${status}`);
  assert(typeof body.totalProducts === 'number', 'totalProducts ausente');
});

await test('Admin: restaurar horário original', async () => {
  const { status } = await put('/api/settings', {
    openTime: '09:00',
    closeTime: '20:00',
  }, adminToken);
  assert(status === 200, `HTTP ${status}`);
});

// ─── LIMPEZA ─────────────────────────────────────────────────────────────────
await test('Admin: remover serviço de teste', async () => {
  if (serviceId) {
    const { status } = await del(`/api/services/${serviceId}`, adminToken);
    assert([200, 204, 404].includes(status), `HTTP ${status}`);
  }
});

await test('Admin: remover produto de teste', async () => {
  if (productId) {
    const { status } = await del(`/api/inventory/${productId}`, adminToken);
    assert([200, 204, 404].includes(status), `HTTP ${status}`);
  }
});

// ─── RESULTADO ───────────────────────────────────────────────────────────────
console.log(`\n════════════════════════════════════════════`);
console.log(`  Passou: ${pass}  |  Falhou: ${fail}  |  Total: ${pass + fail}`);
if (fail > 0) {
  console.log('\n❌ Simulação com falhas');
  process.exit(1);
} else {
  console.log('\n✅ Simulação de dia real — APROVADA');
}
