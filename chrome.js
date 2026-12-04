/**
 * @typedef {Object} NavItem
 * @property {"home"|"schema"|"techniek"} page
 * @property {string} href
 * @property {string} label
 */

/** @type {readonly NavItem[]} */
const NAV_ITEMS = Object.freeze([
  { page: "home", href: "index.html", label: "Home" },
  { page: "schema", href: "schema.html", label: "Schema" },
  { page: "techniek", href: "techniek.html", label: "Techniek" },
]);

/**
 * Renders the shared navigation header and footer consistently across all pages.
 * @param {string} activePage
 */
export function mountChrome(activePage) {
  const header = document.getElementById("site-header");
  if (header) {
    const container = document.createElement("div");
    container.className = "container header-inner";

    const brand = document.createElement("a");
    brand.className = "brand";
    brand.href = "index.html";

    const mark = document.createElement("span");
    mark.className = "brand-mark";
    mark.setAttribute("aria-hidden", "true");
    brand.append(mark, document.createTextNode("Push-up Plan"));

    const nav = document.createElement("nav");
    nav.className = "site-nav";
    nav.setAttribute("aria-label", "Hoofdmenu");

    for (const item of NAV_ITEMS) {
      const link = document.createElement("a");
      link.href = item.href;
      link.textContent = item.label;
      if (item.page === activePage) {
        link.setAttribute("aria-current", "page");
      }
      nav.append(link);
    }

    container.append(brand, nav);
    header.replaceChildren(container);
  }

  const footer = document.getElementById("site-footer");
  if (footer) {
    const container = document.createElement("div");
    container.className = "container footer-inner";

    const disclaimer = document.createElement("p");
    disclaimer.textContent =
      "Dit schema vervangt geen advies van een arts of fysiotherapeut. Heb je een blessure? Vraag het eerst na.";

    const privacy = document.createElement("p");
    privacy.textContent = "Je antwoorden en afgevinkte weken worden alleen lokaal op dit apparaat bewaard.";

    container.append(disclaimer, privacy);
    footer.replaceChildren(container);
  }
}
