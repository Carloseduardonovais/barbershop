/**
 * API-only integration tests (no browser required).
 * Run with: node e2e/api-tests.mjs
 *
 * Tests:
 *   1. Settings — GET returns all required fields
 *   2. Services — free-text category, price, durationMinutes
 *   3. Products — type field present
 *   4. Product type filter (food only)
 *   5. Categories — scope/active/sortOrder fields
 *   6. Inventory stats
 *   7. Gallery public — active flag respected
 *   8. Auth — 401 on protected endpoints without token
 *   9. Auth — login with correct credentials returns token + mustChangePassword
 *  10. Auth — wrong credentials returns non-200
 *  11. Booking — availability endpoint accepts date param
 *  12. Professionals — list endpoint returns professionals
 */

const API = process.env.API_BASE ?? 'http://localhost:8080';

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✅ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ ${name}`);
    console.error(`     ${err.message}`);
    failed++;
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg ?? 'Assertion failed');
}

async function get(path) {
  const r = await fetch(`${API}${path}`);
  return { status: r.status, body: await r.json().catch(() => null) };
}

async function post(path, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const r = await fetch(`${API}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
}

// ── Wait for server ──────────────────────────────────────────────────────────
async function waitForServer(retries = 20) {
  for (let i = 0; i < retries; i++) {
    try {
      await fetch(`${API}/api/settings`);
      return;
    } catch {
      await new Promise(r => setTimeout(r, 500));
    }
  }
  throw new Error(`API server not reachable at ${API} after ${retries} retries`);
}

// ── Main ─────────────────────────────────────────────────────────────────────
console.log(`\n🧪 API Integration Tests — ${API}\n`);

await waitForServer();

await test('Settings — GET returns required fields', async () => {
  const { status, body } = await get('/api/settings');
  assert(status === 200, `Expected 200, got ${status}`);
  assert(body && typeof body === 'object', 'Body must be an object');
  for (const field of ['shopName', 'slogan', 'brandTagline', 'heroImageUrl', 'logoUrl', 'openTime', 'closeTime']) {
    assert(field in body, `Missing field: ${field}`);
  }
});

await test('Services — free-text category, not enum', async () => {
  const { status, body } = await get('/api/services');
  assert(status === 200, `Expected 200, got ${status}`);
  assert(Array.isArray(body), 'Expected array');
  if (body.length > 0) {
    const s = body[0];
    assert('category' in s, 'Missing category field');
    assert('price' in s, 'Missing price field');
    assert('durationMinutes' in s, 'Missing durationMinutes field');
    // Category should be a plain string, not an enum value like "hair"
    assert(typeof s.category === 'string', `category must be string, got ${typeof s.category}`);
    // It should NOT be old enum values
    const oldEnums = ['hair', 'beard', 'nails', 'combo'];
    const isOldEnum = oldEnums.includes(s.category?.toLowerCase());
    assert(!isOldEnum, `category looks like old enum: "${s.category}" — expected free text like "Cabelo"`);
  }
});

await test('Products — type field present and valid', async () => {
  const { status, body } = await get('/api/inventory');
  assert(status === 200, `Expected 200, got ${status}`);
  assert(Array.isArray(body), 'Expected array');
  const validTypes = ['product', 'food', 'beverage', 'service_material', 'accessory'];
  for (const p of body) {
    assert('type' in p, `Product "${p.name}" missing type field`);
    assert(validTypes.includes(p.type), `Product "${p.name}" has invalid type: "${p.type}"`);
  }
});

await test('Products — type=food filter returns only food', async () => {
  const { status, body } = await get('/api/inventory?type=food');
  assert(status === 200, `Expected 200, got ${status}`);
  assert(Array.isArray(body), 'Expected array');
  for (const p of body) {
    assert(p.type === 'food', `Expected type=food, got "${p.type}" for "${p.name}"`);
  }
});

await test('Categories — scope/active/sortOrder fields present', async () => {
  const { status, body } = await get('/api/inventory/categories');
  assert(status === 200, `Expected 200, got ${status}`);
  assert(Array.isArray(body), 'Expected array');
  if (body.length > 0) {
    const c = body[0];
    assert('scope' in c, 'Missing scope field');
    assert('active' in c, 'Missing active field');
    assert('sortOrder' in c, 'Missing sortOrder field');
  }
});

await test('Inventory stats — requires auth (401 without token)', async () => {
  const { status } = await get('/api/inventory/stats');
  assert(status === 401, `Expected 401 (auth required), got ${status}`);
});

await test('Inventory stats — returns data when authenticated', async () => {
  const { body: loginBody } = await post('/api/auth/login', {
    email: 'carlos.antraco@gmail.com', password: 'admin123@',
  });
  const token = loginBody?.accessToken;
  assert(token, 'Could not get admin token');
  const r = await fetch(`${API}/api/inventory/stats`, {
    headers: { 'Authorization': `Bearer ${token}` },
  });
  const body = await r.json().catch(() => null);
  assert(r.status === 200, `Expected 200, got ${r.status}`);
  assert('totalProducts' in body, 'Missing totalProducts');
  assert('totalStockValue' in body, 'Missing totalStockValue');
  assert(typeof body.totalProducts === 'number', 'totalProducts must be number');
});

await test('Gallery — public endpoint returns only active items', async () => {
  const { status, body } = await get('/api/gallery');
  assert(status === 200, `Expected 200, got ${status}`);
  assert(Array.isArray(body), 'Expected array');
  for (const item of body) {
    assert(item.active === true, `Gallery item ${item.id} has active=${item.active}`);
    assert('url' in item, 'Missing url field');
    assert('sortOrder' in item, 'Missing sortOrder field');
  }
});

await test('Auth — /api/auth/me without token → 401', async () => {
  const { status } = await get('/api/auth/me');
  assert(status === 401, `Expected 401, got ${status}`);
});

await test('Auth — PUT /api/settings without token → 401', async () => {
  const r = await fetch(`${API}/api/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ shopName: 'Hack' }),
  });
  assert(r.status === 401, `Expected 401, got ${r.status}`);
});

await test('Auth — POST /api/services without token → 401', async () => {
  const r = await fetch(`${API}/api/services`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'X', category: 'Cabelo', price: 10, durationMinutes: 30 }),
  });
  assert(r.status === 401, `Expected 401, got ${r.status}`);
});

await test('Auth — POST /api/inventory without token → 401', async () => {
  const r = await fetch(`${API}/api/inventory`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'X', category: 'Hack', unit: 'un', minStock: 0, costPrice: 1 }),
  });
  assert(r.status === 401, `Expected 401, got ${r.status}`);
});

await test('Auth — login with wrong credentials → non-200', async () => {
  const { status } = await post('/api/auth/login', { email: 'nao@existe.com', password: 'senhaerrada' });
  assert(status !== 200, `Expected error status, got 200`);
});

await test('Auth — admin login returns accessToken + mustChangePassword=true', async () => {
  const { status, body } = await post('/api/auth/login', {
    email: 'carlos.antraco@gmail.com',
    password: 'admin123@',
  });
  assert(status === 200, `Expected 200, got ${status}`);
  assert(body && typeof body.accessToken === 'string', `Missing accessToken in response. Got keys: ${Object.keys(body ?? {}).join(', ')}`);
  assert(body.user && body.user.mustChangePassword === true, 'mustChangePassword should be true for admin');
  assert(body.user.role === 'admin', `Expected role=admin, got "${body.user?.role}"`);
});

await test('Professionals — list returns professionals', async () => {
  const { status, body } = await get('/api/professionals');
  assert(status === 200, `Expected 200, got ${status}`);
  assert(Array.isArray(body), 'Expected array');
  assert(body.length >= 1, `Expected at least 1 professional, got ${body.length}`);
  if (body.length > 0) {
    assert('name' in body[0], 'Missing name field');
    assert('specialty' in body[0], 'Missing specialty field');
  }
});

await test('Booking — availability endpoint responds', async () => {
  // Get first professional
  const { body: profs } = await get('/api/professionals');
  if (!profs || profs.length === 0) {
    console.log('     (skipped — no professionals in DB)');
    return;
  }
  const { body: services } = await get('/api/services');
  if (!services || services.length === 0) {
    console.log('     (skipped — no services in DB)');
    return;
  }
  const profId = profs[0].id;
  const serviceId = services[0].id;
  const date = new Date().toISOString().split('T')[0];
  const { status, body } = await get(`/api/availability?professionalId=${profId}&serviceId=${serviceId}&date=${date}`);
  assert([200, 400].includes(status), `Expected 200 or 400, got ${status}`);
  if (status === 200) {
    assert('slots' in body, 'Missing slots in availability response');
    assert(Array.isArray(body.slots), 'slots must be array');
  }
});

// ── Summary ─────────────────────────────────────────────────────────────────
console.log(`\n────────────────────────────────────────`);
console.log(`  Passed: ${passed}  |  Failed: ${failed}  |  Total: ${passed + failed}`);
if (failed > 0) {
  console.log(`\n❌ ${failed} test(s) failed`);
  process.exit(1);
} else {
  console.log(`\n✅ All tests passed!`);
}
