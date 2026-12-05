import { TIMELINE_EVENTS } from "../src/components/historia/history/timelineData.ts";
import { formatEventYear } from "../src/components/historia/history/types.ts";
import historyCredits from "../public/images/historia/CREDITS.md?url";
import siteMedia from "./site-media.json";

const historyImages = import.meta.glob("../public/images/historia/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const churchImages = import.meta.glob("../public/images/igreja/*.{webp,jpg,jpeg}", {
  eager: true,
  query: "?url",
  import: "default",
});

const pages = Array.from(document.querySelectorAll("[data-page]"));
const navItems = Array.from(document.querySelectorAll("[data-route]"));
const routeOrder = navItems.map((item) => item.dataset.route);
const sectionRoutes = new Map([
  ["sobre", "inicio"],
  ["contato", "inicio"],
  ["galeria", "galeria-apps"],
  ["apps", "galeria-apps"],
]);
const main = document.querySelector("#main-content");
const imageViewer = document.querySelector(".image-viewer");
const viewerImage = imageViewer.querySelector(".image-viewer-image");
const historyNav = document.querySelector(".history-nav");
const historyMenu = document.querySelector("#history-options");
const historyMenuToggle = document.querySelector(".history-menu-toggle");
const historyMenuLinks = Array.from(historyMenu.querySelectorAll("a"));
let currentPage;
let viewedPhoto;
const preparedReveals = new WeakSet();
const revealObserver = "IntersectionObserver" in window
  ? new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove("reveal-pending");
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -48px 0px" })
  : null;
document.querySelector("#history-credits").href = historyCredits;

for (const photo of document.querySelectorAll("[data-viewer-label]")) {
  photo.addEventListener("click", () => {
    const activeImage = photo.querySelector(".slideshow-image.is-visible");
    viewerImage.src = activeImage.currentSrc || activeImage.src;
    viewerImage.alt = photo.dataset.viewerLabel;
    imageViewer.setAttribute("aria-label", photo.dataset.viewerLabel);
    imageViewer.showModal();
    viewedPhoto = photo;
  });
}
imageViewer.querySelector(".image-viewer-close").addEventListener("click", () => imageViewer.close());

function prepareReveals(page) {
  if (!revealObserver || page.dataset.page !== "historia") return;
  for (const element of page.querySelectorAll(".history-card")) {
    if (element.closest("[hidden]")) continue;
    if (preparedReveals.has(element)) continue;
    preparedReveals.add(element);
    if (element.getBoundingClientRect().top < window.innerHeight) continue;
    element.classList.add("reveal-pending");
    revealObserver.observe(element);
  }
}

function setHistoryMenuOpen(open) {
  historyMenu.hidden = !open;
  historyMenuToggle.setAttribute("aria-expanded", String(open));
}

historyMenuToggle.addEventListener("click", () => setHistoryMenuOpen(historyMenu.hidden));
document.addEventListener("click", (event) => {
  if (!historyNav.contains(event.target)) setHistoryMenuOpen(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || historyMenu.hidden) return;
  setHistoryMenuOpen(false);
  historyMenuToggle.focus();
});

function showPage() {
  const route = location.hash.slice(1) || "inicio";
  const historyRoute = route === "nossa-historia" || route === "movimento-dos-irmaos";
  const pageRoute = historyRoute ? "historia" : sectionRoutes.get(route) || route;
  const target = pages.find((page) => page.dataset.page === pageRoute) || pages[0];
  setHistoryMenuOpen(false);
  if (imageViewer.open) imageViewer.close();
  pages.forEach((page) => {
    page.hidden = page !== target;
    page.classList.remove("page-enter-right", "page-enter-left");
  });
  if (currentPage && currentPage !== target) {
    const forward = routeOrder.indexOf(target.dataset.page) > routeOrder.indexOf(currentPage.dataset.page);
    target.classList.add(forward ? "page-enter-right" : "page-enter-left");
  }
  navItems.forEach((item) => {
    if (item.dataset.route === target.dataset.page) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
  if (target.dataset.page === "historia") {
    const showOurHistory = route === "nossa-historia";
    document.querySelector("#painel-nossa-historia").hidden = !showOurHistory;
    document.querySelector("#painel-movimento").hidden = showOurHistory;
  }
  historyMenuLinks.forEach((link) => {
    const activeHistoryRoute = route === "nossa-historia" ? "#nossa-historia" : "#movimento-dos-irmaos";
    if (target.dataset.page === "historia" && link.hash === activeHistoryRoute) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  currentPage = target;
  if (sectionRoutes.has(route)) {
    document.getElementById(route).scrollIntoView({ block: "start", behavior: "instant" });
  } else {
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  prepareReveals(target);
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function renderHistory() {
  const timeline = document.querySelector("#timeline");
  for (const event of TIMELINE_EVENTS) {
    const card = makeElement("article", "history-card");
    const image = event.images?.[0];
    if (image) {
      const name = image.src.split("/").pop().replace(/\.[^.]+$/, ".webp");
      const imageUrl = historyImages[`../public/images/historia/${name}`];
      if (imageUrl) {
        const figure = makeElement("figure", "history-media");
        const img = document.createElement("img");
        img.src = imageUrl;
        img.alt = image.alt || "";
        img.loading = "lazy";
        figure.append(img);
        if (image.caption || image.alt) {
          figure.append(makeElement("figcaption", "", image.caption || image.alt));
        }
        card.append(figure);
      }
    }
    const body = makeElement("div", "history-body");
    const meta = makeElement("p", "eyebrow history-meta");
    meta.append(
      makeElement("span", "history-year", formatEventYear(event)),
      document.createTextNode(" "),
      makeElement("span", "history-category", event.category),
    );
    body.append(
      meta,
      makeElement("h4", "", event.title),
      makeElement("p", "", event.summary),
    );
    if (event.location) body.append(makeElement("p", "history-location", event.location));
    const details = makeElement("details");
    details.append(
      makeElement("summary", "", "Ver mais"),
      makeElement("p", "history-content", event.content),
    );
    body.append(details);
    card.append(body);
    timeline.append(card);
  }
}

function startSlideshows() {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  for (const element of document.querySelectorAll("[data-slideshow]")) {
    const names = siteMedia.groups[element.dataset.slideshow];
    if (!Array.isArray(names) || names.length === 0) {
      throw new Error(`Imagens não configuradas para ${element.dataset.slideshow}.`);
    }
    const urls = names.map((name) => {
      const url = churchImages[`../public/images/igreja/${name}`];
      if (!url) throw new Error(`Imagem não encontrada: ${name}`);
      return url;
    });
    const first = element.querySelector(".slideshow-image");
    if (!first) throw new Error(`Imagem inicial ausente: ${element.dataset.slideshow}`);
    element.style.setProperty("--slide-transition", `${siteMedia.transitionMs}ms`);
    if (urls.length < 2) continue;

    const second = document.createElement("img");
    second.className = "slideshow-image";
    second.alt = "";
    second.setAttribute("aria-hidden", "true");
    element.prepend(second);

    let active = first;
    let next = second;
    let index = 0;
    let loading = false;
    window.setInterval(() => {
      if (reduceMotion.matches || document.hidden || element.closest("[hidden]") || loading) return;
      loading = true;
      const nextIndex = (index + 1) % urls.length;
      next.onload = () => {
        next.classList.add("is-visible");
        active.classList.remove("is-visible");
        [active, next] = [next, active];
        if (imageViewer.open && viewedPhoto === element) {
          viewerImage.src = active.currentSrc || active.src;
        }
        index = nextIndex;
        loading = false;
      };
      next.onerror = () => {
        console.error(`Não foi possível carregar a imagem: ${names[nextIndex]}`);
        loading = false;
      };
      next.src = urls[nextIndex];
    }, siteMedia.intervalMs);
  }
}

window.addEventListener("hashchange", () => {
  if (location.hash === "#main-content") {
    main.focus();
    return;
  }
  showPage();
});
for (const link of navItems.filter((item) => item.tagName === "A")) {
  link.addEventListener("click", () => {
    if (location.hash === link.hash) showPage();
  });
}
for (const link of historyMenuLinks) {
  link.addEventListener("click", () => {
    setHistoryMenuOpen(false);
    if (location.hash === link.hash) showPage();
  });
}
renderHistory();
startSlideshows();
showPage();
