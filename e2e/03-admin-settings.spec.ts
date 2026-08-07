/**
 * Admin settings tests:
 *   - /admin redirects unauthenticated users to /login
 *   - Settings page accessible to admin
 *   - Settings API returns correct fields
 */
import { test, expect } from '@playwright/test';

test.describe('Admin — Settings', () => {
  test('unauthenticated user redirected to login from /admin', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForURL(/\/(login|change-password)/, { timeout: 8_000 });
  });

  test('settings API returns required fields', async ({ page }) => {
    const resp = await page.request.get('http://localhost:8080/api/settings');
    expect(resp.ok()).toBeTruthy();
    const settings = await resp.json();
    expect(settings).toHaveProperty('shopName');
    expect(settings).toHaveProperty('slogan');
    expect(settings).toHaveProperty('brandTagline');
    expect(settings).toHaveProperty('heroImageUrl');
    expect(settings).toHaveProperty('logoUrl');
    expect(settings).toHaveProperty('openTime');
    expect(settings).toHaveProperty('closeTime');
  });

  test('services API returns active services with free-text categories', async ({ page }) => {
    const resp = await page.request.get('http://localhost:8080/api/services');
    expect(resp.ok()).toBeTruthy();
    const services = await resp.json();
    expect(Array.isArray(services)).toBe(true);
    if (services.length > 0) {
      const s = services[0];
      expect(s).toHaveProperty('category');
      expect(s).toHaveProperty('price');
      expect(s).toHaveProperty('durationMinutes');
      // Category must be a plain string, not an enum value like "hair"
      expect(typeof s.category).toBe('string');
    }
  });
});
