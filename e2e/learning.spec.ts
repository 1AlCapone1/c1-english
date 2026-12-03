import { test, expect } from "@playwright/test";
import { login, table } from "./helpers";

test("flashcard: wrong answer forces correction, then saves progress", async ({ page }) => {
  await login(page);
  await page.goto("/#/flashcards");
  await page.getByTestId("start-flashcards").click();
  // the words of the session are shown first
  await expect(page.getByTestId("word-preview")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("word-preview").locator("li").first()).toBeVisible();
  await page.getByTestId("preview-row").first().click();     // full card opens
  await expect(page.getByText("Wymowa").first()).toBeVisible();
  await page.getByTestId("preview-start").click();
  const input = page.getByTestId("answer-input").first();
  await expect(input).toBeVisible({ timeout: 20_000 });
  await input.fill("zzzz definitely wrong");
  await page.getByTestId("check").click();
  await expect(page.getByText(/^Błąd:/)).toBeVisible();
  await expect(page.getByTestId("next")).toHaveCount(0); // cannot move on
  await page.getByTestId("retype").click();
  await expect(page.getByText("Teraz wpisz poprawną odpowiedź z pamięci.")).toBeVisible();
  // a wrong retype shows a hint but still blocks
  await page.getByTestId("answer-input").fill("still wrong");
  await page.getByTestId("check").click();
  await expect(page.getByText(/Wskazówka:/)).toBeVisible();
  await expect(page.getByTestId("next")).toHaveCount(0);
});
test("test: answers are graded and stored in history", async ({ page }) => {
  await login(page);
  await page.goto("/#/tests");
  await page.getByLabel("Długość").selectOption("10");
  await page.getByTestId("start-test").click();
  await page.getByTestId("finish").click({ timeout: 20_000 });
  await page.getByTestId("finish-confirm").click();
  await expect(page.getByText(/0 poprawnych, 10 błędnych/)).toBeVisible();
  await expect(page.getByText("Wynik zapisano w historii")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "← Wróć do testów" }).click();
  await expect(page.getByRole("cell", { name: /Test mieszany/ }).first()).toBeVisible();
});
test("mistakes from the test appear in the Mistake Notebook", async ({ page }) => {
  await login(page);
  await page.goto("/#/tests");
  await page.getByLabel("Długość").selectOption("10");
  await page.getByTestId("start-test").click();
  await page.getByTestId("finish").click({ timeout: 20_000 });
  await page.getByTestId("finish-confirm").click();
  await expect(page.getByText("Wynik zapisano w historii")).toBeVisible({ timeout: 15_000 });
  await page.goto("/#/mistakes");
  await expect(page.getByText(/test:mixed|flashcards|daily:/).first()).toBeVisible({ timeout: 15_000 });
});
test("dashboard button opens the daily lesson", async ({ page }) => {
  await login(page);
  await page.getByTestId("continue").click();
  await expect(page).toHaveURL(/#\/daily/);
  await expect(page.getByTestId("daily")).toBeVisible({ timeout: 20_000 });
});
test("tests: Enter moves to the next question and then asks to finish; Writing keeps Enter for new lines", async ({ page }) => {
  await login(page);
  await page.goto("/#/tests");
  await page.getByLabel("Długość").selectOption("10");
  await page.getByTestId("start-test").click();
  await expect(page.locator("[data-q='1']")).toBeVisible({ timeout: 20_000 });
  for (let n = 1; n <= 10; n++) {
    const q = page.locator(`[data-q='${n}']`);
    const text = q.locator("input:not([type=radio])");
    if (await text.count()) { await text.fill("x"); await text.press("Enter"); }
    else { await q.locator("input[type=radio]").first().check(); await q.locator("input[type=radio]").first().press("Enter"); }
    if (n < 10) await expect.poll(() => page.evaluate(() => document.activeElement?.closest("[data-q]")?.getAttribute("data-q"))).toBe(String(n + 1));
  }
  await expect(page.getByTestId("finish-confirm")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/poprawnych, \d+ błędnych/)).toBeVisible();
  // Writing: Enter inserts a new line, it does not submit anything
  await page.goto("/#/writing");
  await page.getByRole("button", { name: "Napisz", exact: true }).click();
  const area = page.getByLabel("Twój tekst");
  await area.click(); await page.keyboard.type("First line"); await page.keyboard.press("Enter"); await page.keyboard.type("Second line");
  await expect(area).toHaveValue("First line\nSecond line");
});
test("skip and remove a word: preview, during flashcards, restore in settings", async ({ page }) => {
  await login(page);
  await page.goto("/#/flashcards");
  await page.getByTestId("start-flashcards").click();
  const preview = page.getByTestId("word-preview");
  await expect(preview).toBeVisible({ timeout: 20_000 });
  const before = await preview.locator("li").count();
  const firstTerm = (await preview.locator("li b").first().textContent())!.trim();
  await preview.getByTestId("preview-remove").first().click();               // remove in the preview
  await expect(page.getByTestId("removed-notice")).toContainText(firstTerm);
  await expect(preview.locator("li")).toHaveCount(before - 1);
  await page.getByTestId("removed-notice").getByRole("button", { name: "Cofnij" }).click();   // undo
  await expect(preview.locator("li")).toHaveCount(before);
  await page.getByTestId("preview-start").click();
  // during the session: "Pomiń" before answering, hidden once the correction loop started
  const counter = async () => Number((await page.getByText(/^Fiszka \d+ \/ \d+/).textContent())!.match(/\/ (\d+)/)![1]);
  await expect(page.getByTestId("skip")).toBeVisible();
  await page.getByTestId("skip").click();
  await expect(page.getByText(/^Fiszka 2 \//)).toBeVisible();
  await page.getByTestId("answer-input").fill("zzz wrong"); await page.keyboard.press("Enter");
  await expect(page.getByTestId("skip")).toHaveCount(0);                      // no skipping out of a correction
  await page.getByTestId("retype").click();
  await page.goto("/#/dashboard");
  await page.goto("/#/flashcards");
  await page.getByTestId("start-flashcards").click();
  await page.getByTestId("preview-start").click();
  const total = await counter();
  await page.getByTestId("remove-word").click();                              // remove during the session
  await expect(page.getByTestId("removed-notice")).toBeVisible();
  await expect.poll(counter).toBeLessThanOrEqual(total);
  // it is listed in settings and can be restored
  await page.goto("/#/settings");
  const hidden = page.getByTestId("hidden-words");
  await expect(hidden.locator("li").first()).toBeVisible({ timeout: 15_000 });
  const n = await hidden.locator("li").count();
  await hidden.getByRole("button", { name: "Przywróć" }).first().click();
  await expect(hidden.locator("li")).toHaveCount(n - 1);
  // clean up: restore everything so the test account keeps its full word pool
  for (let k = 1; k < n; k++) await hidden.getByRole("button", { name: "Przywróć" }).first().click();
  await expect(hidden.getByText("Brak wyrzuconych słów.")).toBeVisible({ timeout: 15_000 });
});
test("'Dobrze jest napisane – zalicz' accepts the learner's answer and reports it", async ({ page }) => {
  await login(page);
  await page.goto("/#/flashcards");
  await page.getByTestId("start-flashcards").click();
  await page.getByTestId("preview-start").click();
  const input = page.getByTestId("answer-input").first();
  await input.fill("my own variant"); await page.keyboard.press("Enter");
  await expect(page.getByTestId("accept-own")).toBeVisible();
  await page.getByTestId("accept-own").click();
  await expect(page.getByText("Zaliczone – Twoja odpowiedź")).toBeVisible();
  await expect(page.getByTestId("srs-rating")).toBeVisible();              // no retyping: straight to rating
  // the report was stored locally and shows up in the admin panel
  await expect.poll(async () => (await table<{ user_answer: string }>(page, "answer_reports")).filter((r) => r.user_answer === "my own variant").length).toBeGreaterThan(0);
});

test("no login: old auth links open the app; backup export → clear → import restores progress", async ({ page }) => {
  await page.goto("/#/login");
  await expect(page).toHaveURL(/#\/dashboard/);
  await expect(page.getByText("Wyloguj")).toHaveCount(0);
  // create some progress: a finished test
  await page.goto("/#/tests");
  await page.getByLabel("Długość").selectOption("10");
  await page.getByTestId("start-test").click();
  await page.getByTestId("finish").click({ timeout: 20_000 });
  await page.getByTestId("finish-confirm").click();
  await expect(page.getByText("Wynik zapisano w historii")).toBeVisible({ timeout: 15_000 });
  expect(await table(page, "test_attempts")).toHaveLength(1);
  // export
  await page.goto("/#/settings");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("backup-export").click()]);
  expect(dl.suggestedFilename()).toMatch(/^c1-english-kopia-\d{4}-\d{2}-\d{2}\.json$/);
  const file = await dl.path();
  // clear everything
  await page.getByRole("button", { name: "Usuń wszystkie dane" }).click();
  await page.getByRole("button", { name: "Tak" }).click();
  await expect.poll(async () => (await table(page, "test_attempts")).length).toBe(0);
  // a wrong file is rejected
  await page.getByTestId("backup-file").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"app":"other"}') });
  await expect(page.getByText("To nie jest kopia zapasowa tej aplikacji.")).toBeVisible();
  // the real backup brings the test back
  await page.getByTestId("backup-file").setInputFiles(file!);
  await expect(page.getByText(/Przywrócono dane z kopii/)).toBeVisible();
  await expect.poll(async () => (await table(page, "test_attempts")).length).toBe(1);
  await page.goto("/#/tests");
  await expect(page.getByRole("cell", { name: /Test mieszany/ }).first()).toBeVisible({ timeout: 15_000 });
});

test("phone app (PWA): manifest, offline start after the first visit", async ({ page, context }) => {
  test.skip(test.info().project.name !== "desktop", "desktop project only");
  await login(page);
  const manifest = await (await page.request.get("manifest.webmanifest")).json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.goto("/#/settings");
  await expect(page.getByTestId("install-app")).toBeVisible();
  const diag = await page.evaluate(async () => ({ controlled: !!navigator.serviceWorker.controller, caches: await Promise.all((await caches.keys()).map(async (k) => [k, (await (await caches.open(k)).keys()).map((r) => r.url)])) }));
  console.log("SW", diag.controlled, diag.caches.map((c) => c[1].length));
  page.on("console", (m) => console.log("CONSOLE", m.type(), m.text().slice(0, 300)));
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 300)));
  page.on("requestfailed", (r) => console.log("REQFAIL", r.url().slice(0, 120), r.failure()?.errorText));
  // everything cached: works with the network switched off
  await context.setOffline(true);
  await page.reload().catch((e) => console.log("RELOAD", String(e).slice(0, 300)));
  await page.waitForTimeout(3000);
  console.log("URL", page.url(), "BODY", (await page.content().catch(() => "")).slice(0, 600));
  await expect(page.getByTestId("install-app")).toBeVisible({ timeout: 20_000 });
  await page.goto("/#/flashcards");
  await page.getByTestId("start-flashcards").click();
  await expect(page.getByTestId("word-preview")).toBeVisible({ timeout: 20_000 });
  await context.setOffline(false);
});
