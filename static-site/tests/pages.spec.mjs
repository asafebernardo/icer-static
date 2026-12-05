import { test, expect } from "@playwright/test";

test("navegação funciona em subdiretório sem API", async ({ page }) => {
  const failed = [];
  const apiRequests = [];
  page.on("pageerror", (error) => failed.push(error.message));
  page.on("response", (response) => {
    if (response.url().startsWith("http://127.0.0.1:4179/") && !response.ok()) {
      failed.push(`${response.status()} ${response.url()}`);
    }
  });
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/")) apiRequests.push(request.url());
  });
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Igreja Cristã Evangélica Reformada" })).toBeVisible();
  for (const [label, heading] of [
    ["Cultos", "Horários"],
    ["Galeria", "Galeria"],
    ["História", "Movimento dos Irmãos"],
    ["Fale conosco", "Fale conosco"],
  ]) {
    await page.getByRole("link", { name: label, exact: true }).first().click();
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  }
  await page.getByRole("link", { name: "História", exact: true }).click();
  await expect(page.locator(".history-card")).toHaveCount(20);
  await expect(page.locator(".history-card").last().locator(".eyebrow")).toContainText("Hoje");
  await page.getByText("Ver mais", { exact: true }).first().click();
  await expect(page.locator(".history-content").first()).toBeVisible();
  const credits = await page.locator("#history-credits").getAttribute("href");
  expect((await page.request.get(credits)).ok()).toBeTruthy();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Movimento dos Irmãos" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Apps", exact: true })).toHaveCount(0);
  expect(apiRequests).toEqual([]);
  expect(failed).toEqual([]);
});

test("galeria direciona para a pasta de mídias", async ({ page }) => {
  await page.goto("./#galeria");
  await expect(page.getByRole("heading", { name: "Galeria" })).toBeVisible();
  const link = page.getByRole("link", { name: "Acessar mídias da igreja (abre em nova aba)" });
  await expect(link).toHaveAttribute("href", "https://drive.google.com/drive/folders/1J5NtiEapbZmFpfbTDnBJloiY0xhyo0qe?usp=sharing");
  await expect(link).toHaveAttribute("target", "_blank");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Galeria" })).toBeVisible();
});

test("tema e navegação móvel permanecem utilizáveis", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("./");
  await page.getByRole("button", { name: "Ativar tema claro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.getByRole("button", { name: "Ativar tema escuro" })).toBeVisible();
  await page.getByRole("link", { name: "Cultos", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Horários" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});

for (const viewport of [{ width: 1280, height: 800 }, { width: 375, height: 812 }]) {
  test(`atalhos da página inicial rolam até as seções em ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("./");
    const home = page.locator('[data-page="inicio"]');
    await expect(home.locator("#cultos")).toBeVisible();
    await expect(home.locator("#contato")).toBeVisible();

    await page.getByRole("link", { name: "Cultos", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Horários" })).toBeInViewport();
    await expect(home).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Horários" })).toBeInViewport();

    await page.getByRole("link", { name: "História", exact: true }).click();
    await expect(home).toBeHidden();
    await page.getByRole("link", { name: "Fale conosco", exact: true }).click();
    await expect(home).toBeVisible();
    await expect(page.getByRole("heading", { name: "Fale conosco" })).toBeInViewport();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Fale conosco" })).toBeInViewport();

    await page.getByRole("link", { name: "História", exact: true }).click();
    await page.getByRole("link", { name: "Cultos", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Horários" })).toBeInViewport();
  });
}
