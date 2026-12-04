import {
  ALLOWED_AGES,
  ALLOWED_DAYS,
  ALLOWED_INJURY,
  ALLOWED_WEEKS,
  MAX_PUSHUPS_RANGE,
  WEIGHT_KG_RANGE,
  WIZARD_STEPS,
} from "../domain/wizard-steps.js";

const STORAGE_KEY = "pushup_plan_state_v2";
const LEGACY_STORAGE_KEY = "pushupPlan2";
const SCHEMA_VERSION = 2;

/**
 * @typedef {Object} StoredState
 * @property {number} version
 * @property {Partial<import("../domain/training.js").PlanAnswers>} answers
 * @property {Record<number, boolean>} done
 */

/**
 * @typedef {Object} StorageResult
 * @property {StoredState} state
 * @property {boolean} available
 * @property {string | null} warning
 */

/**
 * Returns a fresh empty state object.
 * @returns {StoredState}
 */
export function createDefaultState() {
  return {
    version: SCHEMA_VERSION,
    answers: {},
    done: {},
  };
}

/**
 * Validates and sanitizes an untrusted answers object.
 * @param {unknown} raw
 * @returns {Partial<import("../domain/training.js").PlanAnswers>}
 */
function sanitizeAnswers(raw) {
  if (!raw || typeof raw !== "object") return {};
  const src = /** @type {Record<string, unknown>} */ (raw);
  /** @type {Partial<import("../domain/training.js").PlanAnswers>} */
  const clean = {};

  if (
    typeof src.max === "number" &&
    Number.isInteger(src.max) &&
    src.max >= MAX_PUSHUPS_RANGE.min &&
    src.max <= MAX_PUSHUPS_RANGE.max
  ) {
    clean.max = src.max;
  }

  if (typeof src.age === "number" && ALLOWED_AGES.includes(src.age)) {
    clean.age = src.age;
  }

  if (
    typeof src.kg === "number" &&
    Number.isInteger(src.kg) &&
    (src.kg === 0 || (src.kg >= WEIGHT_KG_RANGE.min && src.kg <= WEIGHT_KG_RANGE.max))
  ) {
    clean.kg = src.kg;
  }

  if (typeof src.days === "number" && ALLOWED_DAYS.includes(src.days)) {
    clean.days = src.days;
  }

  if (typeof src.weeks === "number" && ALLOWED_WEEKS.includes(src.weeks)) {
    clean.weeks = src.weeks;
  }

  if (typeof src.inj === "number" && ALLOWED_INJURY.includes(src.inj)) {
    clean.inj = src.inj;
  }

  return clean;
}

/**
 * Validates and sanitizes completed-week flags against a maximum week count.
 * @param {unknown} raw
 * @param {number} maxWeeks
 * @returns {Record<number, boolean>}
 */
export function sanitizeDoneMap(raw, maxWeeks = 12) {
  if (!raw || typeof raw !== "object") return {};
  /** @type {Record<number, boolean>} */
  const clean = {};

  for (const [key, value] of Object.entries(/** @type {Record<string, unknown>} */ (raw))) {
    const week = Number.parseInt(key, 10);
    if (value === true && Number.isInteger(week) && week >= 1 && week <= maxWeeks) {
      clean[week] = true;
    }
  }
  return clean;
}

/**
 * Checks whether all required wizard answers are present.
 * @param {Partial<import("../domain/training.js").PlanAnswers>} answers
 * @returns {answers is import("../domain/training.js").PlanAnswers}
 */
export function isPlanComplete(answers) {
  return WIZARD_STEPS.every((step) => answers[step.key] !== undefined);
}

/**
 * Loads and validates state from localStorage, migrating legacy v1 data if present.
 * @returns {StorageResult}
 */
export function loadState() {
  try {
    const rawV2 = window.localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      const answers = sanitizeAnswers(parsed?.answers);
      const maxWeeks = answers.weeks ?? 12;
      return {
        state: {
          version: SCHEMA_VERSION,
          answers,
          done: sanitizeDoneMap(parsed?.done, maxWeeks),
        },
        available: true,
        warning: null,
      };
    }

    // One-time migration from legacy key
    const rawLegacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawLegacy) {
      const parsed = JSON.parse(rawLegacy);
      const answers = sanitizeAnswers(parsed?.ans);
      const maxWeeks = answers.weeks ?? 12;
      const migrated = {
        version: SCHEMA_VERSION,
        answers,
        done: sanitizeDoneMap(parsed?.done, maxWeeks),
      };
      saveState(migrated);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      return { state: migrated, available: true, warning: null };
    }

    return { state: createDefaultState(), available: true, warning: null };
  } catch (error) {
    console.warn("[storage] Kon opgeslagen gegevens niet laden:", error);
    return {
      state: createDefaultState(),
      available: false,
      warning: "Opslag in je browser is niet beschikbaar. Je schema werkt wel, maar wordt niet bewaard na sluiten.",
    };
  }
}

/**
 * Persists validated state to localStorage.
 * @param {StoredState} state
 * @returns {{ ok: boolean, warning: string | null }}
 */
export function saveState(state) {
  try {
    const payload = {
      version: SCHEMA_VERSION,
      answers: sanitizeAnswers(state.answers),
      done: sanitizeDoneMap(state.done, state.answers.weeks ?? 12),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true, warning: null };
  } catch (error) {
    console.warn("[storage] Kon gegevens niet opslaan:", error);
    return {
      ok: false,
      warning: "Opslaan in je browser lukte niet (bijvoorbeeld in privémodus).",
    };
  }
}

/**
 * Clears all stored plan data from localStorage.
 * @returns {StoredState}
 */
export function clearStoredState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch (error) {
    console.warn("[storage] Kon gegevens niet wissen:", error);
  }
  return createDefaultState();
}

/**
 * Triggers a JSON file download of the current state as a portable backup.
 * @param {StoredState} state
 */
export function exportStateAsJson(state) {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: "Push-up Plan",
    ...state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "pushup-plan-backup.json";
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
