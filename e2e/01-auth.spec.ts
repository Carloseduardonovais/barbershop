/**
 * Auth tests:
 *   - First login with admin
 *   - Forced password change on first login
 *   - Login with wrong password
 *   - Normal client login
 */
import { test, expect } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_PASS_INITIAL, CLIENT_EMAIL, CLIENT_PASS, loginAs, waitReady } from './helpers';

test.describe('Auth — Login', () => {
  test('home page loads without errors', async ({ page }) => {
    await page.goto('/');
    await waitReady(page);
    // At minimum a heading or the shop name must be visible
    await expect(page.locator('h1, [data-testid="hero-title"]').first()).toBeVisible({ timeout: 10_000 });
  });

  test('login page renders', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByPlaceholder('nome@exemplo.com')).toBeVisible();
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
  });

  test('wrong credentials shows error', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder('nome@exemplo.com').fill('nao@existe.com');
    await page.locator('input[type="password"]').fill('senhaerrada');
    await page.getByRole('button', { name: /entrar/i }).click();
    // Either a toast or an inline error message
    await expect(page.locator('body')).toContainText(
      /inválid|incorret|erro|not found|401/i,
      { timeout: 8_000 },
    );
  });

  test('client login succeeds and redirects', async ({ page }) => {
    await loginAs(page, CLIENT_EMAIL, CLIENT_PASS);
    // Should NOT be on login page anymore
    await expect(page).not.toHaveURL(/\/login/);
  });

  test('admin first-login triggers must-change-password redirect', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder('nome@exemplo.com').fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(ADMIN_PASS_INITIAL);
    await page.getByRole('button', { name: /entrar/i }).click();
    // Should redirect to /change-password (mustChangePassword flag)
    await page.waitForURL(/change-password/, { timeout: 10_000 });
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
  });
});
