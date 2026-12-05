import { TIMELINE_EVENTS } from "../src/components/historia/history/timelineData.ts";
import { formatEventYear } from "../src/components/historia/history/types.ts";
import historyCredits from "../public/images/historia/CREDITS.md?url";

const historyImages = import.meta.glob("../public/images/historia/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

const pages = document.querySelectorAll("[data-page]");
const links = document.querySelectorAll("[data-route]");
const main = document.querySelector("#main-content");
const themeButton = document.querySelector(".theme-toggle");
document.querySelector("#history-credits").href = historyCredits;

function showPage() {
  const route = location.hash.slice(1) || "inicio";
  const section = document.getElementById(route);
  const isHomeSection = section && section.closest('[data-page="inicio"]');
  const valid = isHomeSection || Array.from(pages).some((page) => page.dataset.page === route);
  const current = valid ? route : "inicio";
  const currentPage = isHomeSection ? "inicio" : current;
  pages.forEach((page) => { page.hidden = page.dataset.page !== currentPage; });
  links.forEach((link) => {
    if (link.dataset.route === current) link.setAttribute("aria-current", isHomeSection ? "location" : "page");
    else link.removeAttribute("aria-current");
  });
  if (isHomeSection) section.scrollIntoView();
  else window.scrollTo(0, 0);
}

function updateTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const light = theme === "light";
  themeButton.textContent = light ? "☾" : "☼";
  themeButton.setAttribute("aria-label", light ? "Ativar tema escuro" : "Ativar tema claro");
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
        const img = document.createElement("img");
        img.src = imageUrl;
        img.alt = image.alt || "";
        img.loading = "lazy";
        card.append(img);
      }
    }
    const body = makeElement("div", "history-body");
    body.append(
      makeElement("p", "eyebrow", `${formatEventYear(event)} · ${event.category}`),
      makeElement("h2", "", event.title),
      makeElement("p", "", event.summary),
    );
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

let storedTheme;
try {
  storedTheme = localStorage.getItem("church-theme");
} catch (error) {
  console.warn("Não foi possível ler o tema salvo.", error);
}
updateTheme(storedTheme === "light" ? "light" : "dark");
themeButton.addEventListener("click", () => {
  const theme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  updateTheme(theme);
  try {
    localStorage.setItem("church-theme", theme);
  } catch (error) {
    console.warn("Não foi possível salvar o tema.", error);
  }
});
window.addEventListener("hashchange", () => {
  if (location.hash === "#main-content") {
    main.focus();
    return;
  }
  showPage();
});
renderHistory();
showPage();
