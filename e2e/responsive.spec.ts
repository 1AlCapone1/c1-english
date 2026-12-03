import { test, expect } from "@playwright/test";
import { login } from "./helpers";

for (const path of ["/#/dashboard", "/#/vocabulary", "/#/grammar", "/#/tests", "/#/mistakes", "/#/progress"]) {
  test(`no horizontal scroll on ${path}`, async ({ page }) => {
    await login(page);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test("phone navigation: tab bar and the 'Więcej' sheet", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone only");
  await login(page);
  const bar = page.getByTestId("tabbar");
  await expect(bar).toBeVisible();
  await bar.getByRole("link", { name: "Fiszki" }).click();
  await expect(page).toHaveURL(/#\/flashcards/);
  await page.getByTestId("tab-more").click();
  await page.getByTestId("more-sheet").getByRole("link", { name: "Gramatyka" }).click();
  await expect(page).toHaveURL(/#\/grammar/);
  await expect(page.getByTestId("more-sheet")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
