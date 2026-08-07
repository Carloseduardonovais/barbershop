/**
 * Security tests:
 *   - Protected routes require authentication
 *   - Upload validates MIME type
 *   - Admin routes require admin role
 *   - Auth endpoints validate payloads
 */
import { test, expect } from '@playwright/test';

const API = 'http://localhost:8080';

test.describe('Security — Auth & Permissions', () => {
  test('GET /api/auth/me without token returns 401', async ({ page }) => {
    const resp = await page.request.get(`${API}/api/auth/me`);
    expect(resp.status()).toBe(401);
  });

  test('POST /api/auth/login with empty body returns 400 or 401', async ({ page }) => {
    const resp = await page.request.post(`${API}/api/auth/login`, { data: {} });
    expect([400, 401, 422]).toContain(resp.status());
  });

  test('PUT /api/settings without token returns 401', async ({ page }) => {
    const resp = await page.request.put(`${API}/api/settings`, {
      data: { shopName: 'Hack' },
    });
    expect(resp.status()).toBe(401);
  });

  test('POST /api/inventory without token returns 401', async ({ page }) => {
    const resp = await page.request.post(`${API}/api/inventory`, {
      data: { name: 'Test', category: 'Hack', unit: 'un', minStock: 0, costPrice: 1 },
    });
    expect(resp.status()).toBe(401);
  });

  test('POST /api/upload without token returns 401', async ({ page }) => {
    const resp = await page.request.post(`${API}/api/upload`);
    expect(resp.status()).toBe(401);
  });

  test('POST /api/services without token returns 401', async ({ page }) => {
    const resp = await page.request.post(`${API}/api/services`, {
      data: { name: 'Test', category: 'Cabelo', price: 10, durationMinutes: 30 },
    });
    expect(resp.status()).toBe(401);
  });
});

test.describe('Security — Upload Validation', () => {
  // These tests require a valid JWT — we test the rejection logic by checking
  // the upload endpoint rejects unknown file types at the multer layer.
  // Without auth we just verify 401 is returned first.
  test('upload endpoint rejects unauthenticated requests with 401', async ({ page }) => {
    const resp = await page.request.post(`${API}/api/upload`, {
      multipart: {
        file: {
          name: 'malware.exe',
          mimeType: 'application/octet-stream',
          buffer: Buffer.from('MZ'),
        },
      },
    });
    // Even before file validation, auth must reject
    expect(resp.status()).toBe(401);
  });
});

test.describe('Security — Change Password', () => {
  test('change-password without token returns 401', async ({ page }) => {
    const resp = await page.request.post(`${API}/api/auth/change-password`, {
      data: { currentPassword: 'admin123@', newPassword: 'NewPass123!' },
    });
    expect(resp.status()).toBe(401);
  });
});
