import { DAY_SCHEDULES, MAX_PUSHUPS_RANGE } from "../../wizard-steps.js";

/**
 * @typedef {Object} PlanAnswers
 * @property {number} max   Current max push-ups in one set (0–200)
 * @property {number} age   Age bucket representative (12 | 16 | 30 | 50)
 * @property {number} kg    Body weight in kg (0 if skipped, else 25–250)
 * @property {number} days  Training sessions per week (2 | 3 | 4)
 * @property {number} weeks Total program duration in weeks (6 | 8 | 10 | 12)
 * @property {number} inj   Injury flag (0 | 1)
 */

/**
 * @typedef {Object} ScheduleRow
 * @property {number} week
 * @property {number} sets
 * @property {number} reps
 * @property {boolean} isTest
 * @property {string} extra
 */

/**
 * @typedef {Object} PlanNote
 * @property {"warn"|"info"} severity
 * @property {string} title
 * @property {string} body
 */

/**
 * @typedef {Object} TrainingPlan
 * @property {boolean} usesKnees
 * @property {string} dayNames
 * @property {string} startSummary
 * @property {string} endSummary
 * @property {string} estimatedGoal
 * @property {ScheduleRow[]} rows
 * @property {PlanNote[]} notes
 */

const STANDARD_LOAD_RATIO = 0.64;
const KNEE_LOAD_RATIO = 0.49;

/**
 * Clamps a numeric push-up value to the supported range.
 * @param {number} value
 * @returns {number}
 */
export function clampMaxPushups(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(MAX_PUSHUPS_RANGE.min, Math.min(MAX_PUSHUPS_RANGE.max, Math.trunc(value)));
}

/**
 * Estimates expected max push-ups after a given number of training weeks.
 * @param {number} currentMax
 * @param {number} weeks
 * @returns {string}
 */
export function estimateMax(currentMax, weeks) {
  const safeMax = clampMaxPushups(currentMax);
  const safeWeeks = Math.max(1, Math.trunc(weeks));
  if (safeMax < 5) {
    return "5–10";
  }
  const low = Math.round(safeMax * 1.5 + safeWeeks);
  const high = Math.round(safeMax * 1.8 + safeWeeks * 1.5);
  return `${low}–${high}`;
}

/**
 * Estimates load pushed per repetition based on body weight.
 * @param {number} bodyWeightKg
 * @returns {{ standardKg: number, kneeKg: number }}
 */
export function calculatePushupLoad(bodyWeightKg) {
  return {
    standardKg: Math.round(bodyWeightKg * STANDARD_LOAD_RATIO),
    kneeKg: Math.round(bodyWeightKg * KNEE_LOAD_RATIO),
  };
}

/**
 * Builds contextual coaching and safety notes for a completed set of answers.
 * @param {PlanAnswers} answers
 * @param {boolean} usesKnees
 * @returns {PlanNote[]}
 */
export function buildPlanNotes(answers, usesKnees) {
  /** @type {PlanNote[]} */
  const notes = [];

  if (answers.inj === 1) {
    notes.push({
      severity: "warn",
      title: "Eerst even checken",
      body: "Met een (oude) blessure vraag je eerst je arts of fysio of push-ups mogen. Begin dan met push-ups tegen de muur of met je handen op een tafel en stop meteen bij pijn op de plek van de blessure.",
    });
  }

  if (answers.age < 14) {
    notes.push({
      severity: "info",
      title: "Voor jonge sporters",
      body: "Push-ups met je eigen gewicht zijn prima op jouw leeftijd. Let op goede techniek en train nooit door pijn heen.",
    });
  }

  if (usesKnees) {
    notes.push({
      severity: "info",
      title: "Je begint op je knieën",
      body: "Met minder dan 5 gewone push-ups bouw je sneller kracht op met knie-push-ups. Kun je er 5 gewone? Maak dan een nieuw schema.",
    });
  }

  if (answers.kg > 0) {
    const { standardKg, kneeKg } = calculatePushupLoad(answers.kg);
    notes.push({
      severity: "info",
      title: "Wat je duwt",
      body: `Bij een gewone push-up duw je ongeveer ${standardKg} kg omhoog. Op je knieën is dat ongeveer ${kneeKg} kg.`,
    });
  }

  return notes;
}

/**
 * Generates the complete week-by-week training plan. Pure function.
 * @param {PlanAnswers} answers
 * @returns {TrainingPlan}
 */
export function buildTrainingPlan(answers) {
  const usesKnees = answers.max < 5;
  const referenceMax = usesKnees ? Math.max(6, answers.max * 3) : answers.max;
  const baseReps = Math.max(3, Math.round(referenceMax * 0.6));
  const weeklyIncrement = referenceMax < 15 ? 1 : referenceMax < 35 ? 2 : 3;

  /** @type {ScheduleRow[]} */
  const rows = [];

  for (let week = 1; week <= answers.weeks; week += 1) {
    const sets = week <= 2 ? 4 : 5;
    const reps = baseReps + (week - 1) * weeklyIncrement;
    const isTest = week % 2 === 0;

    let extra = "";
    if (week >= 3 && week % 2 === 1) {
      const negReps = Math.min(8, 3 + Math.floor(week / 3));
      extra = `Negatives: 2 × ${negReps} (3–5 tellen omlaag zakken)`;
    } else if (week >= 4 && week % 2 === 0) {
      const inclineReps = Math.round(reps * 1.3);
      extra = `Incline: 2 × ${inclineReps} (handen op een bank)`;
    } else if (week <= 2) {
      extra = "Rustig beginnen, techniek eerst";
    }

    rows.push({ week, sets, reps, isTest, extra });
  }

  const first = rows[0];
  const last = rows[rows.length - 1];
  const dayNames = DAY_SCHEDULES[answers.days] ?? "verspreid over de week";

  return {
    usesKnees,
    dayNames,
    startSummary: `${first.sets} × ${first.reps}`,
    endSummary: `${last.sets} × ${last.reps}`,
    estimatedGoal: estimateMax(answers.max, answers.weeks),
    rows,
    notes: buildPlanNotes(answers, usesKnees),
  };
}

/**
 * Serializes a training plan into clean plain text for clipboard sharing.
 * @param {PlanAnswers} answers
 * @param {TrainingPlan} plan
 * @returns {string}
 */
export function formatPlanAsText(answers, plan) {
  const header = [
    `Mijn push-up schema (${answers.weeks} weken, ${answers.days}× per week: ${plan.dayNames})`,
    `Start-max: ${answers.max} | Verwachte max: ${plan.estimatedGoal}`,
    "",
  ];

  const lines = plan.rows.map((row) => {
    const kneeSuffix = plan.usesKnees ? " (knieën)" : "";
    const extraSuffix = row.extra ? ` + ${row.extra}` : "";
    const testSuffix = row.isTest ? " | TEST" : "";
    return `Week ${row.week}: ${row.sets} × ${row.reps}${kneeSuffix}${extraSuffix}${testSuffix}`;
  });

  return [...header, ...lines].join("\n");
}
