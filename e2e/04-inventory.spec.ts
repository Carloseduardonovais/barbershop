/**
 * Inventory tests:
 *   - Products API returns items with type field
 *   - Product type filter works
 *   - Categories API returns scope field
 *   - Gallery API returns active items
 */
import { test, expect } from '@playwright/test';

test.describe('Inventory & Products API', () => {
  test('products list includes type field', async ({ page }) => {
    const resp = await page.request.get('http://localhost:8080/api/inventory');
    expect(resp.ok()).toBeTruthy();
    const products = await resp.json();
    expect(Array.isArray(products)).toBe(true);
    if (products.length > 0) {
      expect(products[0]).toHaveProperty('type');
      expect(['product', 'food', 'beverage', 'service_material', 'accessory'])
        .toContain(products[0].type);
    }
  });

  test('type filter returns only matching products', async ({ page }) => {
    const resp = await page.request.get('http://localhost:8080/api/inventory?type=food');
    expect(resp.ok()).toBeTruthy();
    const products = await resp.json();
    expect(Array.isArray(products)).toBe(true);
    for (const p of products) {
      expect(p.type).toBe('food');
    }
  });

  test('categories API returns scope field', async ({ page }) => {
    const resp = await page.request.get('http://localhost:8080/api/inventory/categories');
    expect(resp.ok()).toBeTruthy();
    const cats = await resp.json();
    expect(Array.isArray(cats)).toBe(true);
    if (cats.length > 0) {
      expect(cats[0]).toHaveProperty('scope');
      expect(cats[0]).toHaveProperty('active');
      expect(cats[0]).toHaveProperty('sortOrder');
    }
  });

  test('inventory stats endpoint works', async ({ page }) => {
    const resp = await page.request.get('http://localhost:8080/api/inventory/stats');
    expect(resp.ok()).toBeTruthy();
    const stats = await resp.json();
    expect(stats).toHaveProperty('totalProducts');
    expect(stats).toHaveProperty('totalStockValue');
  });
});

test.describe('Gallery API', () => {
  test('public gallery endpoint returns active items', async ({ page }) => {
    const resp = await page.request.get('http://localhost:8080/api/gallery');
    expect(resp.ok()).toBeTruthy();
    const items = await resp.json();
    expect(Array.isArray(items)).toBe(true);
    for (const item of items) {
      expect(item.active).toBe(true);
      expect(item).toHaveProperty('url');
      expect(item).toHaveProperty('sortOrder');
    }
  });

  test('gallery upload requires auth', async ({ page }) => {
    const resp = await page.request.post('http://localhost:8080/api/gallery/upload', {
      data: { name: 'test.jpg', size: 1000, contentType: 'image/jpeg' },
    });
    expect(resp.status()).toBe(401);
  });
});
