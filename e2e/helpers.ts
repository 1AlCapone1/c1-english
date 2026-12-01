import { expect, type Page } from "@playwright/test";

/** No login any more: every Playwright context is a fresh browser with empty local data. */
export async function login(page: Page) {
  await page.goto("/#/dashboard");
  await expect(page.locator("main")).toBeVisible({ timeout: 20_000 });
}

/** Read a local table (the app stores each table in localStorage under c1:t:<table>). */
export async function table<T = Record<string, unknown>>(page: Page, name: string): Promise<T[]> {
  return page.evaluate((n) => JSON.parse(localStorage.getItem("c1:t:" + n) || "[]"), name);
}
/** Overwrite a local table and reload so the app re-reads it. */
export async function setTable(page: Page, name: string, rows: unknown[]) {
  await page.evaluate(([n, r]) => localStorage.setItem("c1:t:" + n, JSON.stringify(r)), [name, rows] as const);
}
