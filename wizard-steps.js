/**
 * @typedef {Object} ChoiceOption
 * @property {number} value
 * @property {string} label
 * @property {string} [hint]
 */

/**
 * @typedef {Object} WizardStep
 * @property {"max"|"age"|"kg"|"days"|"weeks"|"inj"} key
 * @property {"num"|"choice"} type
 * @property {string} question
 * @property {string} [hint]
 * @property {number} [min]
 * @property {number} [max]
 * @property {number} [defaultValue]
 * @property {boolean} [skippable]
 * @property {ChoiceOption[]} [options]
 */

/** @type {Readonly<Record<number, string>>} */
export const DAY_SCHEDULES = Object.freeze({
  2: "di en vr",
  3: "ma, wo en vr",
  4: "ma, di, do en vr",
});

export const ALLOWED_AGES = Object.freeze([12, 16, 30, 50]);
export const ALLOWED_DAYS = Object.freeze([2, 3, 4]);
export const ALLOWED_WEEKS = Object.freeze([6, 8, 10, 12]);
export const ALLOWED_INJURY = Object.freeze([0, 1]);

export const MAX_PUSHUPS_RANGE = Object.freeze({ min: 0, max: 200, defaultValue: 10 });
export const WEIGHT_KG_RANGE = Object.freeze({ min: 25, max: 250, defaultValue: 70 });

/** @type {readonly WizardStep[]} */
export const WIZARD_STEPS = Object.freeze([
  {
    key: "max",
    type: "num",
    min: MAX_PUSHUPS_RANGE.min,
    max: MAX_PUSHUPS_RANGE.max,
    defaultValue: MAX_PUSHUPS_RANGE.defaultValue,
    question: "Hoeveel goede push-ups kun je in één keer?",
    hint: "Borst bijna op de grond, armen helemaal uit. Doe nu een test en tel.",
  },
  {
    key: "age",
    type: "choice",
    question: "Hoe oud ben je?",
    options: [
      { value: 12, label: "Jonger dan 14" },
      { value: 16, label: "14 tot 17" },
      { value: 30, label: "18 tot 39" },
      { value: 50, label: "40 of ouder" },
    ],
  },
  {
    key: "kg",
    type: "num",
    min: WEIGHT_KG_RANGE.min,
    max: WEIGHT_KG_RANGE.max,
    defaultValue: WEIGHT_KG_RANGE.defaultValue,
    skippable: true,
    question: "Wat is je gewicht in kilo?",
    hint: "Dan laten we zien hoeveel kilo je per push-up duwt. Dit mag je overslaan.",
  },
  {
    key: "days",
    type: "choice",
    question: "Hoe vaak per week wil je trainen?",
    options: [
      { value: 2, label: "2 keer", hint: DAY_SCHEDULES[2] },
      { value: 3, label: "3 keer", hint: DAY_SCHEDULES[3] },
      { value: 4, label: "4 keer", hint: DAY_SCHEDULES[4] },
    ],
  },
  {
    key: "weeks",
    type: "choice",
    question: "Hoe lang wil je doorgaan?",
    options: [
      { value: 6, label: "6 weken" },
      { value: 8, label: "8 weken" },
      { value: 10, label: "10 weken" },
      { value: 12, label: "12 weken" },
    ],
  },
  {
    key: "inj",
    type: "choice",
    question: "Heb je een blessure aan je schouder, pols, elleboog of sleutelbeen?",
    hint: "Ook als je er kort geleden een had.",
    options: [
      { value: 0, label: "Nee" },
      { value: 1, label: "Ja" },
    ],
  },
]);

/**
 * Validates whether a numeric string or number falls within a step's min/max range.
 * @param {WizardStep} step
 * @param {string|number} rawValue
 * @returns {{ valid: boolean, value: number | undefined, error: string }}
 */
export function validateNumericStep(step, rawValue) {
  const trimmed = String(rawValue).trim();
  if (trimmed === "" || !/^-?\d+$/.test(trimmed)) {
    return {
      valid: false,
      value: undefined,
      error: `Vul een heel getal in van ${step.min} tot ${step.max}.`,
    };
  }
  const num = Number.parseInt(trimmed, 10);
  if (num < step.min || num > step.max) {
    return {
      valid: false,
      value: undefined,
      error: `Vul een getal in van ${step.min} tot ${step.max}.`,
    };
  }
  return { valid: true, value: num, error: "" };
}
