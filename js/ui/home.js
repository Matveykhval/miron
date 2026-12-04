import { clampMaxPushups, estimateMax } from "../domain/training.js";

const DEFAULT_PREVIEW_WEEKS = 10;

/**
 * Initializes the interactive push-up estimator on the home page.
 */
export function initHomePage() {
  const input = /** @type {HTMLInputElement | null} */ (document.getElementById("heroMax"));
  const output = document.getElementById("heroGoal");
  const ctaLink = /** @type {HTMLAnchorElement | null} */ (document.getElementById("heroLink"));

  if (!input || !output || !ctaLink) return;

  const updatePreview = () => {
    const parsed = Number.parseInt(input.value, 10);
    const max = clampMaxPushups(Number.isNaN(parsed) ? 0 : parsed);
    output.textContent = estimateMax(max, DEFAULT_PREVIEW_WEEKS);
    ctaLink.href = `schema.html?max=${max}`;
  };

  input.addEventListener("input", updatePreview);
  input.addEventListener("blur", () => {
    const parsed = Number.parseInt(input.value, 10);
    input.value = String(clampMaxPushups(Number.isNaN(parsed) ? 0 : parsed));
    updatePreview();
  });

  updatePreview();
}
