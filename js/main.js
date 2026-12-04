import { mountChrome } from "./ui/chrome.js";
import { initHomePage } from "./ui/home.js";
import { initSchemaPage } from "./ui/schema.js";

const activePage = document.body.dataset.page ?? "";

mountChrome(activePage);

if (activePage === "home") {
  initHomePage();
} else if (activePage === "schema") {
  initSchemaPage();
}
