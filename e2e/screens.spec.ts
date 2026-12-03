import { test } from "@playwright/test";
import { login } from "./helpers";

/** Phone screenshots for design review (only in the "screens" project / manual workflow). */
const shot = (name: string) => `screens/${test.info().project.name}-${name}.png`;
test("phone screenshots", async ({ page }) => {
  test.setTimeout(120_000);
  await login(page);
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot("01-dashboard"), fullPage: true });
  const menu = page.getByRole("button", { name: "Menu" });
  if (await menu.isVisible()) { await menu.click(); await page.waitForTimeout(300); await page.screenshot({ path: shot("02-menu") }); await menu.click().catch(() => {}); }
  for (const [n, path] of [["03-daily", "/#/daily"], ["05-review", "/#/review"], ["07-vocabulary", "/#/vocabulary"], ["08-grammar", "/#/grammar"], ["09-tests", "/#/tests"], ["10-settings", "/#/settings"], ["11-progress", "/#/progress"], ["12-mistakes", "/#/mistakes"]] as const) {
    await page.goto(path); await page.waitForTimeout(1200);
    await page.screenshot({ path: shot(n), fullPage: true });
  }
  await page.goto("/#/flashcards"); await page.getByTestId("start-flashcards").click();
  await page.getByTestId("word-preview").waitFor(); await page.screenshot({ path: shot("06a-preview"), fullPage: true });
  await page.getByTestId("preview-start").click(); await page.waitForTimeout(500);
  await page.screenshot({ path: shot("06b-flashcard") });
  await page.getByTestId("answer-input").fill("zzz"); await page.keyboard.press("Enter"); await page.waitForTimeout(400);
  await page.screenshot({ path: shot("06c-flashcard-wrong"), fullPage: true });
  await page.goto("/#/daily"); await page.waitForTimeout(1000);
  await page.keyboard.press("Enter"); await page.waitForTimeout(800);
  await page.screenshot({ path: shot("04-daily-grammar"), fullPage: true });
});
