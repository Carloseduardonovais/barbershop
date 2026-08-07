import { type Page, expect } from '@playwright/test';

export const ADMIN_EMAIL = 'carlos.antraco@gmail.com';
export const ADMIN_PASS_INITIAL = 'admin123@';
export const ADMIN_PASS_NEW = 'Admin#Barber2026!';

export const PROF_EMAIL = 'carlos@barberhub.com';
export const PROF_PASS = 'prof123';

export const CLIENT_EMAIL = 'joao@email.com';
export const CLIENT_PASS = 'client123';

/** API base used by tests when calling the backend directly */
export const API_BASE = process.env.API_BASE ?? 'http://localhost:8080';

/** Wait for the page to be fully hydrated (Vite HMR) */
export async function waitReady(page: Page) {
  await page.waitForLoadState('networkidle');
}

/** Log into the app via the login form and return to home */
export async function loginAs(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByPlaceholder('nome@exemplo.com').fill(email);
  // password field — use label-based selector for robustness
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole('button', { name: /entrar/i }).click();
  // Wait for redirect away from /login
  await page.waitForURL(url => !url.pathname.includes('/login'), { timeout: 10_000 });
}

/** Fill the change-password form (for admin first-login flow) */
export async function changePassword(page: Page, current: string, next: string) {
  await page.goto('/change-password');
  const fields = page.locator('input[type="password"]');
  await fields.nth(0).fill(current);
  await fields.nth(1).fill(next);
  await fields.nth(2).fill(next);
  await page.getByRole('button', { name: /confirmar|salvar|trocar/i }).click();
  await page.waitForURL(url => !url.pathname.includes('/change-password'), { timeout: 8_000 });
}

/** Expect a toast with given text to appear */
export async function expectToast(page: Page, text: string | RegExp) {
  await expect(page.locator('[data-radix-toast-viewport]')).toContainText(
    typeof text === 'string' ? text : text,
    { timeout: 8_000 },
  );
}
