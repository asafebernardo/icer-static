import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("imagens públicas são locais e a apresentação avança", async ({ page }) => {
  const media = JSON.parse(await readFile(new URL("../site-media.json", import.meta.url), "utf8"));
  for (const names of Object.values(media.groups)) {
    for (const name of names) {
      const buffer = await readFile(new URL(`../../public/images/igreja/${name}`, import.meta.url));
      if (name.endsWith(".webp")) {
        expect(buffer.toString("ascii", 0, 4)).toBe("RIFF");
        expect(buffer.toString("ascii", 8, 12)).toBe("WEBP");
      } else {
        expect(buffer.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
      }
    }
  }

  await page.clock.install();
  await page.goto("./#cultos");
  const slideshows = page.locator('[data-page="cultos"] [data-slideshow]');
  await expect(slideshows).toHaveCount(8);
  for (const slideshow of await slideshows.all()) {
    const image = slideshow.locator(".slideshow-image.is-visible");
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
    expect(new URL(await image.getAttribute("src"), page.url()).pathname).toMatch(/^\/icer\//);
  }
  const featured = page.locator('[data-slideshow="dominical"]');
  const initial = await featured.locator(".slideshow-image.is-visible").getAttribute("src");
  await page.clock.fastForward(media.intervalMs);
  await expect.poll(() => featured.locator(".slideshow-image.is-visible").getAttribute("src")).not.toBe(initial);
  await expect.poll(() => featured.locator(".slideshow-image.is-visible").evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
});

test("movimento reduzido mantém a primeira imagem", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("./#cultos");
  const featured = page.locator('[data-slideshow="dominical"]');
  const initial = await featured.locator(".slideshow-image.is-visible").getAttribute("src");
  await featured.click();
  const viewerImage = page.getByRole("dialog", { name: "Foto ampliada: Culto Dominical" }).locator("img");
  const expanded = await viewerImage.getAttribute("src");
  await page.clock.fastForward(10_000);
  await expect(featured.locator(".slideshow-image.is-visible")).toHaveAttribute("src", initial);
  await expect(viewerImage).toHaveAttribute("src", expanded);
});

test("conteúdo aparece ao rolar, sem trocar de página", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 600 });
  await page.goto("./#historia");
  const card = page.locator(".history-card").last();
  await expect(card).toHaveClass(/reveal-pending/);
  await expect(card).toHaveCSS("opacity", "0");
  await card.scrollIntoViewIfNeeded();
  await expect(card).not.toHaveClass(/reveal-pending/);
  await expect(card).toHaveCSS("opacity", "1");
  await expect(page.locator('[data-page="historia"]')).toBeVisible();
  await expect(page.locator('[data-page="inicio"]')).toBeHidden();
});

test("conteúdo permanece visível com movimento reduzido ou sem IntersectionObserver", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 600 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./#historia");
  await expect(page.locator(".history-card").last()).toHaveCSS("opacity", "1");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => { delete window.IntersectionObserver; });
  await page.reload();
  await expect(page.locator(".history-card").last()).not.toHaveClass(/reveal-pending/);
  await expect(page.locator(".history-card").last()).toHaveCSS("opacity", "1");
});

test("menu História mantém Nossa História indisponível e abre a linha do tempo", async ({ page }) => {
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("./#historia");
    const toggle = page.getByRole("button", { name: "História", exact: true });
    const menu = page.locator("#history-options");
    await expect(page.locator(".history-card")).toHaveCount(20);
    await expect(page.locator('[data-page="historia"] [role="tablist"]')).toHaveCount(0);
    await expect(menu).toBeHidden();
    await toggle.press("Enter");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(menu).toBeInViewport({ ratio: 1 });
    const unavailable = menu.getByRole("button", { name: "Nossa História Em breve" });
    await expect(unavailable).toBeDisabled();
    await expect(unavailable.locator(".history-menu-badge")).toHaveText("Em breve");
    const bounds = await unavailable.boundingBox();
    await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    await expect(page).toHaveURL(/#historia$/);
    await expect(menu).toBeVisible();
    await page.goto("./#nossa-historia");
    await expect(page.getByRole("heading", { name: "Nossa História", exact: true })).toBeVisible();
    await expect(page.locator("#painel-nossa-historia")).toContainText("Em breve");
    await expect(page.locator("#painel-movimento")).toBeHidden();
    await expect(menu).toBeHidden();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Nossa História", exact: true })).toBeVisible();
    await toggle.getByText("História", { exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(toggle).toBeFocused();
    await toggle.click();
    await menu.getByRole("link", { name: "Movimento dos Irmãos" }).click();
    await expect(page).toHaveURL(/#movimento-dos-irmaos$/);
    await expect(page.locator(".history-card").first()).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Movimento dos Irmãos" })).toBeVisible();
    await toggle.click();
    await page.getByRole("heading", { name: "História", exact: true }).click();
    await expect(menu).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("menu História funciona por toque", async ({ browser }) => {
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:4179/icer/",
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto("./#historia");
  await page.getByRole("button", { name: "História", exact: true }).getByText("História", { exact: true }).tap();
  await expect(page.getByRole("button", { name: "Nossa História Em breve" })).toBeDisabled();
  await page.getByRole("link", { name: "Movimento dos Irmãos" }).tap();
  await expect(page.locator(".history-card").first()).toBeVisible();
  await context.close();
});

test("linha do tempo mantém imagens, locais e leitura expansível em diferentes telas", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("./#historia");
    const card = page.locator(".history-card").first();
    const image = card.locator(".history-media img");
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
    await expect(card.locator(".history-year")).toHaveText("1795");
    await expect(card.locator(".history-location")).toHaveText("Inglaterra");
    await expect(card.locator("figcaption")).toHaveText("Retrato de Antony Norris Groves");
    const imageHeight = (await image.boundingBox()).height;
    const summary = card.getByText("Ver mais", { exact: true });
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(card.locator(".history-content")).toBeVisible();
    expect((await image.boundingBox()).height).toBe(imageHeight);
    expect(await card.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.keyboard.press("Enter");
    await expect(card.locator(".history-content")).toBeHidden();
  }
});

test("movimento reduzido desativa a transição lateral", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await page.getByRole("link", { name: "Galeria e Apps", exact: true }).click();
  await expect(page.locator('[data-page="galeria-apps"]')).toHaveCSS("animation-name", "none");
});

test("página longa pode ser rolada sem trocar de seção", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("./#cultos");
  const last = page.getByRole("heading", { name: "Batismos" });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
  await expect(page.locator('[data-page="cultos"]')).toBeVisible();
  await expect(page.locator('[data-page="galeria-apps"]')).toBeHidden();
  await expect(page.getByRole("link", { name: "Cultos", exact: true })).toHaveAttribute("aria-current", "page");
});

test("foto da capa mantém a proporção original", async ({ page }) => {
  for (const width of [320, 375, 900, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("./");
    const image = page.locator(".hero-photo .slideshow-image.is-visible");
    await expect.poll(() => image.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
    const ratios = await image.evaluate((img) => ({
      image: img.naturalWidth / img.naturalHeight,
      box: img.clientWidth / img.clientHeight,
    }));
    expect(Math.abs(ratios.image - ratios.box)).toBeLessThan(0.01);
  }
});

test("foto da capa abre em tela cheia e fecha pelo teclado", async ({ page }) => {
  await page.goto("./");
  const photo = page.getByRole("button", { name: "Ampliar foto da comunidade" });
  await photo.focus();
  await page.keyboard.press("Enter");
  const viewer = page.getByRole("dialog", { name: "Foto ampliada da comunidade" });
  await expect(viewer).toBeVisible();
  const image = viewer.locator("img");
  await expect(image).toHaveCSS("object-fit", "contain");
  expect(await image.evaluate((img) => img.currentSrc)).toBe(
    await photo.locator(".slideshow-image.is-visible").evaluate((img) => img.currentSrc),
  );
  const bounds = await viewer.boundingBox();
  expect(bounds.width).toBe(page.viewportSize().width);
  expect(bounds.height).toBe(page.viewportSize().height);
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(photo).toBeFocused();
});

test("foto da capa abre ao tocar e fecha pelo botão no celular", async ({ browser }) => {
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:4179/icer/",
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto("./");
  const photo = page.getByRole("button", { name: "Ampliar foto da comunidade" });
  await photo.tap();
  const viewer = page.getByRole("dialog", { name: "Foto ampliada da comunidade" });
  await expect(viewer).toBeVisible();
  await expect(viewer.locator("img")).toHaveCSS("object-fit", "contain");
  await viewer.getByRole("button", { name: "Fechar foto ampliada" }).tap();
  await expect(viewer).toBeHidden();
  await expect(photo).toBeFocused();
  await context.close();
});

test("encontros principais são separados dos demais eventos", async ({ page }) => {
  await page.goto("./#cultos");
  await expect(page.locator(".service-card")).toHaveCount(8);
  const primary = page.getByRole("region", { name: "Principais encontros" });
  const others = page.getByRole("region", { name: "Demais eventos" });
  await expect(primary.locator(".service-card h3")).toHaveText(["Culto Dominical", "Reunião de oração"]);
  const sunday = primary.locator(".service-card").filter({ has: page.getByRole("heading", { name: "Culto Dominical" }) });
  await expect(sunday.getByText("Rua Hermes", { exact: false })).toHaveCount(0);
  await expect(sunday.getByRole("link", { name: /Como chegar/ })).toHaveCount(0);
  const prayer = primary.locator(".service-card").filter({ has: page.getByRole("heading", { name: "Reunião de oração" }) });
  await expect(prayer.getByText("Um momento para orar sem cessar e interceder uns pelos outros", { exact: false })).toBeVisible();
  await expect(others.locator(".service-card h3")).toHaveText([
    "Encontro feminino", "Reunião de homens", "Encontro de casais",
    "Estudos Evangelísticos", "Clube Bíblico", "Batismos",
  ]);
  for (const card of await others.locator(".service-card").all()) {
    await expect(card.locator(".service-body > p:not(.time)")).toHaveCount(1);
    await expect(card.locator(".service-body > p:not(.time)")).not.toBeEmpty();
  }
  const baptisms = others.locator(".service-card").filter({ has: page.getByRole("heading", { name: "Batismos" }) });
  await expect(baptisms.locator(".time")).toHaveText("Uma vez ao ano");
  await expect(page.locator(".service-photo")).toHaveCount(8);
  await expect(page.getByText("Quintas e sextas - 19h30")).toBeVisible();
});

test("foto atual do encontro abre ampliada e fecha pelo teclado", async ({ page }) => {
  await page.clock.install();
  await page.goto("./#cultos");
  const photo = page.getByRole("button", { name: "Ampliar foto: Culto Dominical" });
  const active = photo.locator(".slideshow-image.is-visible");
  const initial = await active.getAttribute("src");
  await page.clock.fastForward(4000);
  await expect.poll(() => active.getAttribute("src")).not.toBe(initial);
  await expect.poll(() => active.evaluate((image) => image.complete && image.naturalWidth > 0)).toBe(true);
  const currentSrc = await active.evaluate((image) => image.currentSrc);
  await photo.focus();
  await page.keyboard.press("Enter");
  const viewer = page.getByRole("dialog", { name: "Foto ampliada: Culto Dominical" });
  await expect(viewer).toBeVisible();
  await expect(viewer.locator("img")).toHaveCSS("object-fit", "contain");
  expect(await viewer.locator("img").evaluate((image) => image.currentSrc)).toBe(currentSrc);
  await page.clock.fastForward(4000);
  await expect.poll(() => active.evaluate((image) => image.currentSrc)).not.toBe(currentSrc);
  await expect.poll(() => viewer.locator("img").evaluate((image) => image.currentSrc)).toBe(
    await active.evaluate((image) => image.currentSrc),
  );
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(photo).toBeFocused();
});

test("foto dos demais eventos abre por toque", async ({ browser }) => {
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:4179/icer/",
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto("./#cultos");
  const photo = page.getByRole("button", { name: "Ampliar foto: Batismos" });
  await photo.tap();
  const viewer = page.getByRole("dialog", { name: "Foto ampliada: Batismos" });
  await expect(viewer).toBeVisible();
  expect(await viewer.locator("img").evaluate((image) => image.currentSrc)).toBe(
    await photo.locator(".slideshow-image.is-visible").evaluate((image) => image.currentSrc),
  );
  await viewer.getByRole("button", { name: "Fechar foto ampliada" }).tap();
  await expect(viewer).toBeHidden();
  await expect(photo).toBeFocused();
  await context.close();
});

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
  await expect(page).toHaveTitle("Casa de Oração - ICER");
  await expect(page.getByRole("heading", { name: "Sobre nós", exact: true })).toBeVisible();
  for (const [label, heading] of [
    ["Cultos", "Cultos"],
    ["Galeria e Apps", "Galeria"],
  ]) {
    await page.getByRole("link", { name: label, exact: true }).first().click();
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "História", exact: true }).click();
  await page.getByRole("link", { name: "Movimento dos Irmãos" }).click();
  await expect(page.getByRole("heading", { name: "Movimento dos Irmãos" })).toBeVisible();
  await expect(page.locator(".history-card")).toHaveCount(20);
  await expect(page.locator(".history-card").last().locator(".eyebrow")).toContainText("Hoje");
  await page.getByText("Ver mais", { exact: true }).first().click();
  await expect(page.locator(".history-content").first()).toBeVisible();
  const credits = await page.locator("#history-credits").getAttribute("href");
  expect((await page.request.get(credits)).ok()).toBeTruthy();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Movimento dos Irmãos" })).toBeVisible();
  expect(apiRequests).toEqual([]);
  expect(failed).toEqual([]);
});

test("Início reúne Sobre nós e Contato ao rolar", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("./#inicio");
  const home = page.locator('[data-page="inicio"]');
  await expect(home.locator(".about-copy p")).toHaveCount(2);
  await expect(home.locator("#sobre .hero-photo")).toBeVisible();
  for (const name of ["Sobre nós", "Contato"]) {
    const heading = home.getByRole("heading", { name, exact: true });
    await heading.scrollIntoViewIfNeeded();
    await expect(heading).toBeInViewport();
    await expect(page.getByRole("link", { name: "Início", exact: true })).toHaveAttribute("aria-current", "page");
  }
  await expect(home.locator(".contact-card")).toHaveCount(3);
  await expect(home.locator('a[href^="mailto:"]')).toHaveCount(0);
  await expect(home.getByText("Nossa comunidade", { exact: true })).toHaveCount(0);
  await expect(home.getByText("Estamos aqui", { exact: true })).toHaveCount(0);
  await expect(page.getByText("João 3:16")).toHaveCount(0);
  await page.getByRole("link", { name: "Início", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sobre nós", exact: true })).toBeInViewport();
});

test("ícones de contato acompanham os links sem alterar seus nomes acessíveis", async ({ page }) => {
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("./#contato");
    for (const [label, href] of [
      ["Endereço Rua Hermes da Fonseca, 1559 — Bela Vista, Chapecó - SC", /google\.com\/maps\/dir/],
      ["WhatsApp (49) 9952-7840", /^https:\/\/wa\.me\/554999527840$/],
      ["Instagram @icerchapeco", /^https:\/\/www\.instagram\.com\/icerchapeco$/],
    ]) {
      const link = page.getByRole("link", { name: label, exact: true });
      await expect(link).toHaveAttribute("href", href);
      const icon = link.locator(".contact-icon");
      await expect(icon).toBeVisible();
      await expect(icon).toHaveAttribute("aria-hidden", "true");
      const image = icon.locator("img");
      await expect(image).toBeVisible();
      await expect.poll(() => image.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
    }
  }
});

for (const width of [1280, 375]) {
  test(`ações ficam abaixo da foto em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    await page.goto("./#inicio");
    await expect(page.getByRole("navigation", { name: "Nesta página" })).toHaveCount(0);
    for (const text of ["Uma igreja em Chapecó", "Será uma alegria receber você.", "Uma comunidade reunida pela fé em Jesus Cristo."]) {
      await expect(page.getByText(text, { exact: true })).toHaveCount(0);
    }
    const photo = await page.locator("#sobre .hero-photo").boundingBox();
    const actions = await page.locator("#sobre .about-actions").boundingBox();
    expect(actions.y).toBeGreaterThanOrEqual(photo.y + photo.height);
    await expect(page.locator("#sobre .about-note")).toHaveText("Domingos · 9h e 19h");
    await expect(page.locator("#sobre").getByRole("link", { name: "Conheça nossa história" })).toHaveCount(0);
  });
}

test("endereços antigos abrem a seção correta na página combinada", async ({ page }) => {
  for (const [hash, heading, active] of [
    ["sobre", "Sobre nós", "Início"],
    ["contato", "Contato", "Início"],
    ["galeria", "Galeria", "Galeria e Apps"],
    ["apps", "Apps", "Galeria e Apps"],
  ]) {
    await page.goto(`./#${hash}`);
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeInViewport();
    await expect(page.getByRole("link", { name: active, exact: true })).toHaveAttribute("aria-current", "page");
    await page.reload();
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeInViewport();
  }
});

test("galeria apresenta mosaico desfocado e link central para a pasta de mídias", async ({ page }) => {
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 812 });
    await page.goto("./#galeria-apps");
    await expect(page.getByRole("heading", { name: "Galeria", exact: true })).toBeVisible();
    const link = page.getByRole("link", { name: "Acessar mídias da igreja (abre em nova aba)" });
    await expect(link).toHaveAttribute("href", "https://drive.google.com/drive/folders/1J5NtiEapbZmFpfbTDnBJloiY0xhyo0qe?usp=sharing");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    const mosaic = page.locator(".gallery-mosaic");
    await expect(mosaic).toHaveCSS("filter", "blur(3px)");
    await expect(mosaic.locator("img")).toHaveCount(6);
    for (const image of await mosaic.locator("img").all()) {
      await expect.poll(() => image.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
      expect(new URL(await image.getAttribute("src"), page.url()).pathname).toMatch(/^\/icer\//);
    }
    const panel = await page.locator(".gallery-panel").boundingBox();
    const button = await link.boundingBox();
    expect(Math.abs(button.x + button.width / 2 - panel.x - panel.width / 2)).toBeLessThan(2);
    expect(Math.abs(button.y + button.height / 2 - panel.y - panel.height / 2)).toBeLessThan(2);
  }
});

test("rodapé foi removido e menu móvel não cobre os últimos controles", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("./#galeria-apps");
  await expect(page.locator("footer")).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const lastLink = page.locator(".app-action").last();
  await expect(lastLink).toBeInViewport({ ratio: 1 });
  expect(await lastLink.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    return element.contains(document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2));
  })).toBe(true);
});

test("Apps apresenta somente os três links selecionados", async ({ page }) => {
  await page.goto("./#galeria-apps");
  await expect(page.getByRole("heading", { name: "Apps", exact: true })).toBeVisible();
  const links = [
    ["Coletânea de Louvor", "https://asafebernardo.github.io/coletaneaMusicas/", /coletanea-icon.*\.jpeg$/],
    ["Bíblia Aletos Strong", "https://play.google.com/store/apps/details?id=com.labmcs.freebibliastrong", /biblia-strong.*\.png$/],
    ["Hinos & Cânticos", "https://play.google.com/store/apps/details?id=br.com.ace.hc", /app-hinos-canticos.*\.png$/],
  ];
  await expect(page.locator(".app-card h3")).toHaveText(links.map(([title]) => title));
  for (const [title, url, imagePath] of links) {
    const link = page.getByRole("link", { name: `Acessar ${title} (abre em nova aba)` });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", url);
    await expect(link).toHaveAttribute("target", "_blank");
    const icon = page.locator(".app-card").filter({ has: page.getByRole("heading", { name: title, exact: true }) }).locator("img");
    await expect(icon).toHaveAttribute("src", imagePath);
    await expect.poll(() => icon.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
  }
  await page.reload();
  await expect(page.getByRole("heading", { name: "Apps", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Início", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sobre nós", exact: true })).toBeInViewport();
});

test("descrições dos apps são exibidas sem etiquetas e cabem nos cards", async ({ page }) => {
  for (const width of [320, 800, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("./#apps");
    const cards = page.locator(".app-card");
    await expect(cards.locator(".app-type")).toHaveCount(0);
    for (const card of await cards.all()) {
      await expect(card.locator(".app-info p")).not.toBeEmpty();
      expect(await card.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        return [...element.querySelectorAll("img, h3, p, a")].every((child) => {
          const rect = child.getBoundingClientRect();
          return rect.left >= bounds.left && rect.right <= bounds.right &&
            rect.top >= bounds.top && rect.bottom <= bounds.bottom;
        });
      })).toBe(true);
    }
  }
});

test("conteúdo mantém margens laterais em telas grandes e pequenas", async ({ page }) => {
  for (const width of [1920, 900, 375]) {
    await page.setViewportSize({ width, height: 800 });
    for (const route of ["inicio", "cultos", "galeria-apps", "historia"]) {
      await page.goto(`./#${route}`);
      const bounds = await page.locator("main").boundingBox();
      expect(bounds.x).toBeGreaterThanOrEqual(24);
      expect(width - bounds.x - bounds.width).toBeGreaterThanOrEqual(24);
      expect(bounds.width).toBeLessThanOrEqual(1280);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    const header = await page.locator(".site-header").boundingBox();
    expect(header.x).toBe(0);
    expect(header.width).toBe(width);
  }
});

test("itens do menu permanecem visíveis e acessíveis", async ({ page }) => {
  for (const width of [320, 375, 639, 640, 700, 720, 721, 800, 960, 961, 1024, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("./");
    const navigation = page.getByRole("navigation", { name: "Seções do site" });
    const wordmark = page.locator(".wordmark");
    await expect(wordmark).toHaveText("Casa de Oração - Igreja Cristã Evangélica Reformada");
    await expect(wordmark).toBeInViewport({ ratio: 1 });
    const logo = wordmark.locator("img");
    await expect(logo).toHaveAttribute("alt", "");
    await expect(logo).toBeInViewport({ ratio: 1 });
    await expect.poll(() => logo.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
    const logoBounds = await logo.boundingBox();
    const titleBounds = await wordmark.locator("span").boundingBox();
    expect(logoBounds.x + logoBounds.width).toBeLessThan(titleBounds.x);
    if (width > 960) {
      const brandBounds = await wordmark.boundingBox();
      const navBounds = await navigation.boundingBox();
      expect(brandBounds.x + brandBounds.width).toBeLessThan(navBounds.x);
    }
    for (const link of await navigation.locator(".nav-links [data-route]").all()) {
      await expect(link).toBeInViewport({ ratio: 1 });
      expect(await link.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2));
      })).toBe(true);
    }
  }
});

test("tema claro permanece ativo mesmo com preferência antiga pelo escuro", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => localStorage.setItem("church-theme", "dark"));
  await page.goto("./");
  await expect(page.getByRole("button", { name: "Tema escuro" })).toHaveCount(0);
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(234, 232, 226)");
  await page.getByRole("link", { name: "Galeria e Apps", exact: true }).click();
  await page.reload();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(234, 232, 226)");
});

test("paleta clara mantém contraste legível", async ({ page }) => {
  await page.goto("./");
  for (const [route, pairs] of [
    ["inicio", [["body", "body"], [".button-primary", ".button-primary"], [".button-secondary", "body"], [".nav-links a[aria-current]", ".site-header"], [".about-copy p", ".about-copy"]]],
    ["cultos", [[".service-card .time", ".service-card"], [".service-body > p:not(.time)", ".service-card"]]],
    ["apps", [[".app-info h3", ".app-card"], [".app-info p", ".app-card"], [".app-action", ".app-action"]]],
    ["galeria", [["#galeria .page-heading p", "body"], [".gallery-button", ".gallery-button"]]],
    ["contato", [[".contact-card small", ".contact-card"]]],
  ]) {
    await page.goto(`./#${route}`);
    for (const [selector, background] of pairs) {
      const ratio = await page.evaluate(({ selector, background }) => {
        const color = (element, property) => getComputedStyle(element)[property].match(/\d+/g).slice(0, 3).map(Number);
        const luminance = (rgb) => rgb.map((value) => {
          const c = value / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        }).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
        const foreground = luminance(color(document.querySelector(selector), "color"));
        const surface = luminance(color(document.querySelector(background), "backgroundColor"));
        return (Math.max(foreground, surface) + 0.05) / (Math.min(foreground, surface) + 0.05);
      }, { selector, background });
      expect(ratio, `${selector} sobre ${background}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test("atalhos da capa e navegação móvel permanecem utilizáveis", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("./");
  await expect(page.getByRole("link", { name: "Como chegar", exact: true }).first()).toHaveAttribute("href", /google\.com\/maps/);
  await page.getByRole("link", { name: "Horários dos cultos" }).click();
  await expect(page.getByRole("heading", { name: "Cultos" })).toBeInViewport();
  await page.getByRole("link", { name: "Início", exact: true }).click();
  await page.getByRole("link", { name: "Cultos", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Cultos" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});

for (const viewport of [{ width: 1280, height: 800 }, { width: 375, height: 812 }]) {
  test(`seções separadas e transições laterais em ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("./");
    expect(await page.locator("[data-page]:not([hidden])").evaluateAll((elements) =>
      elements.map((element) => element.dataset.page))).toEqual(["inicio"]);
    await page.getByRole("link", { name: "Galeria e Apps", exact: true }).click();
    await expect(page.locator('[data-page="inicio"]')).toBeHidden();
    await expect(page.locator('[data-page="galeria-apps"]')).toHaveCSS("animation-name", "enter-right");
    await expect(page.getByRole("heading", { name: "Galeria", exact: true })).toBeInViewport();
    await page.getByRole("heading", { name: "Apps", exact: true }).scrollIntoViewIfNeeded();
    await expect(page.getByRole("heading", { name: "Apps", exact: true })).toBeInViewport();
    await expect(page.getByRole("link", { name: "Galeria e Apps", exact: true })).toHaveAttribute("aria-current", "page");
    await page.getByRole("link", { name: "Início", exact: true }).click();
    await expect(page.locator('[data-page="inicio"]')).toHaveCSS("animation-name", "enter-left");

    await page.getByRole("button", { name: "História", exact: true }).click();
    await page.getByRole("link", { name: "Movimento dos Irmãos" }).click();
    await expect(page.getByRole("heading", { name: "Movimento dos Irmãos" })).toBeInViewport();
    await expect(page.locator('[data-page="inicio"]')).toBeHidden();
    await expect(page.locator("#contato")).toBeHidden();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Movimento dos Irmãos" })).toBeInViewport();
    await page.getByRole("link", { name: "Cultos", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Cultos" })).toBeInViewport();
    await expect(page.locator('[data-page="historia"]')).toBeHidden();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Cultos" })).toBeInViewport();
    await expect(page.locator(".services-grid")).toHaveCount(2);
    await expect(page.locator(".services-grid .service-card")).toHaveCount(8);
    await page.getByRole("link", { name: "Galeria e Apps", exact: true }).click();
    await expect(page.locator(".apps-grid")).toHaveCount(1);
    await expect(page.locator(".apps-grid .app-card")).toHaveCount(3);
    await page.getByRole("link", { name: "Início", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Sobre nós", exact: true })).toBeInViewport();
  });
}
