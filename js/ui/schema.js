import {
  buildTrainingPlan,
  clampMaxPushups,
  formatPlanAsText,
} from "../domain/training.js";
import {
  MAX_PUSHUPS_RANGE,
  WIZARD_STEPS,
  validateNumericStep,
} from "../domain/wizard-steps.js";
import {
  clearStoredState,
  exportStateAsJson,
  isPlanComplete,
  loadState,
  sanitizeDoneMap,
  saveState,
} from "../services/storage.js";
import { confirmAction } from "./dialog.js";

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Reads and removes a valid ?max= query parameter from the URL without reloading.
 * @returns {number | null}
 */
function consumeMaxQueryParam() {
  const url = new URL(window.location.href);
  const raw = url.searchParams.get("max");
  if (raw === null || !/^\d+$/.test(raw)) return null;

  const num = Number.parseInt(raw, 10);
  if (num < MAX_PUSHUPS_RANGE.min || num > MAX_PUSHUPS_RANGE.max) return null;

  url.searchParams.delete("max");
  window.history.replaceState({}, "", url.pathname + url.search + url.hash);
  return num;
}

/**
 * Initializes the schema wizard and interactive training schedule page.
 */
export function initSchemaPage() {
  const els = {
    storageAlert: document.getElementById("storageAlert"),
    wiz: document.getElementById("wiz"),
    stepCounter: document.getElementById("stepCounter"),
    back: /** @type {HTMLButtonElement | null} */ (document.getElementById("back")),
    prog: document.getElementById("prog"),
    bar: document.getElementById("bar"),
    stage: document.getElementById("stage"),
    skip: /** @type {HTMLButtonElement | null} */ (document.getElementById("skip")),
    next: /** @type {HTMLButtonElement | null} */ (document.getElementById("next")),
    result: document.getElementById("result"),
    planTitle: document.getElementById("planTitle"),
    planSub: document.getElementById("planSub"),
    hStart: document.getElementById("hStart"),
    hEnd: document.getElementById("hEnd"),
    hGoal: document.getElementById("hGoal"),
    notes: document.getElementById("notes"),
    progressText: document.getElementById("progressText"),
    planProg: document.getElementById("planProg"),
    planProgBar: document.getElementById("planProgBar"),
    tb: document.getElementById("tb"),
    copy: /** @type {HTMLButtonElement | null} */ (document.getElementById("copy")),
    print: /** @type {HTMLButtonElement | null} */ (document.getElementById("print")),
    exportJson: /** @type {HTMLButtonElement | null} */ (document.getElementById("exportJson")),
    edit: /** @type {HTMLButtonElement | null} */ (document.getElementById("edit")),
    resetProgress: /** @type {HTMLButtonElement | null} */ (document.getElementById("resetProgress")),
    resetAll: /** @type {HTMLButtonElement | null} */ (document.getElementById("resetAll")),
    statusMsg: document.getElementById("statusMsg"),
  };

  if (!els.wiz || !els.result || !els.stage || !els.next || !els.back || !els.skip) {
    return;
  }

  const loaded = loadState();
  let state = loaded.state;
  let stepIndex = 0;
  /** @type {number | undefined} */
  let currentPick;
  let isTransitioning = false;
  let lastPlanText = "";
  let statusTimer = 0;

  const showStorageWarning = (msg) => {
    if (!els.storageAlert) return;
    if (msg) {
      els.storageAlert.textContent = msg;
      els.storageAlert.hidden = false;
    } else {
      els.storageAlert.hidden = true;
    }
  };

  const announceStatus = (msg) => {
    if (!els.statusMsg) return;
    window.clearTimeout(statusTimer);
    els.statusMsg.textContent = msg;
    if (msg) {
      statusTimer = window.setTimeout(() => {
        if (els.statusMsg) els.statusMsg.textContent = "";
      }, 4500);
    }
  };

  const persist = () => {
    const res = saveState(state);
    if (!res.ok) showStorageWarning(res.warning);
  };

  const switchView = (viewName) => {
    els.wiz.hidden = viewName !== "wiz";
    els.result.hidden = viewName !== "result";
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };

  /* ------------------------------------------------------------------------
     Wizard Rendering & Interaction
     ------------------------------------------------------------------------ */
  const renderStep = () => {
    const step = WIZARD_STEPS[stepIndex];
    const savedValue = state.answers[step.key];

    if (savedValue === undefined || (step.skippable && savedValue === 0)) {
      currentPick = step.type === "num" ? step.defaultValue : undefined;
    } else {
      currentPick = savedValue;
    }

    const wrapper = document.createElement("div");
    wrapper.className = "wizard-step";

    const heading = document.createElement("h2");
    heading.id = "step-question";
    heading.tabIndex = -1;
    heading.textContent = step.question;
    wrapper.append(heading);

    if (step.hint) {
      const hint = document.createElement("p");
      hint.className = "text-muted";
      hint.id = "step-hint";
      hint.textContent = step.hint;
      wrapper.append(hint);
    }

    if (step.type === "num") {
      const stepper = document.createElement("div");
      stepper.className = "stepper";

      const decBtn = document.createElement("button");
      decBtn.type = "button";
      decBtn.className = "stepper-btn";
      decBtn.dataset.delta = "-1";
      decBtn.setAttribute("aria-label", "Eén minder");
      decBtn.textContent = "−";

      const input = document.createElement("input");
      input.id = "stepNumInput";
      input.className = "stepper-input";
      input.type = "number";
      input.inputMode = "numeric";
      input.min = String(step.min);
      input.max = String(step.max);
      input.value = String(currentPick);
      input.setAttribute("aria-labelledby", "step-question");
      if (step.hint) input.setAttribute("aria-describedby", "step-hint step-error");

      const incBtn = document.createElement("button");
      incBtn.type = "button";
      incBtn.className = "stepper-btn";
      incBtn.dataset.delta = "1";
      incBtn.setAttribute("aria-label", "Eén meer");
      incBtn.textContent = "+";

      stepper.append(decBtn, input, incBtn);

      const errEl = document.createElement("p");
      errEl.id = "step-error";
      errEl.className = "field-error";
      errEl.setAttribute("role", "alert");
      errEl.setAttribute("aria-live", "polite");

      wrapper.append(stepper, errEl);
    } else if (step.options) {
      const group = document.createElement("div");
      group.className = "options-list";
      group.setAttribute("role", "radiogroup");
      group.setAttribute("aria-labelledby", "step-question");

      for (const opt of step.options) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "option-btn";
        btn.setAttribute("role", "radio");
        btn.setAttribute("aria-checked", String(opt.value === currentPick));
        btn.dataset.choiceValue = String(opt.value);

        const radioIndicator = document.createElement("span");
        radioIndicator.className = "option-radio";
        radioIndicator.setAttribute("aria-hidden", "true");

        const labelSpan = document.createElement("span");
        labelSpan.className = "option-label";
        labelSpan.textContent = opt.label;
        btn.append(radioIndicator, labelSpan);

        if (opt.hint) {
          const sub = document.createElement("span");
          sub.className = "option-sub";
          sub.textContent = opt.hint;
          btn.append(sub);
        }

        group.append(btn);
      }

      wrapper.append(group);
    }

    els.stage.replaceChildren(wrapper);

    const pct = Math.round((stepIndex / WIZARD_STEPS.length) * 100);
    if (els.stepCounter) {
      els.stepCounter.textContent = `Vraag ${stepIndex + 1} van ${WIZARD_STEPS.length}`;
    }
    if (els.bar) els.bar.style.width = `${pct}%`;
    if (els.prog) els.prog.setAttribute("aria-valuenow", String(pct));

    els.back.hidden = stepIndex === 0;
    els.skip.hidden = !step.skippable;
    els.next.textContent = stepIndex === WIZARD_STEPS.length - 1 ? "Maak mijn schema" : "Doorgaan";
    els.next.disabled = currentPick === undefined;

    heading.focus({ preventScroll: true });
  };

  const applyNumericInput = (rawValue) => {
    const step = WIZARD_STEPS[stepIndex];
    const check = validateNumericStep(step, rawValue);
    currentPick = check.value;
    els.next.disabled = !check.valid;
    const errEl = document.getElementById("step-error");
    if (errEl) errEl.textContent = check.error;
  };

  const selectChoiceButton = (targetBtn) => {
    const value = Number.parseInt(targetBtn.dataset.choiceValue ?? "", 10);
    if (Number.isNaN(value)) return;
    currentPick = value;
    els.stage.querySelectorAll(".option-btn").forEach((btn) => {
      btn.setAttribute("aria-checked", String(btn === targetBtn));
    });
    els.next.disabled = false;
  };

  const advanceStep = (value) => {
    if (isTransitioning) return;
    const step = WIZARD_STEPS[stepIndex];
    state.answers[step.key] = value;

    if (step.key === "weeks") {
      state.done = sanitizeDoneMap(state.done, value);
    }
    persist();

    if (stepIndex < WIZARD_STEPS.length - 1) {
      stepIndex += 1;
      renderStep();
      return;
    }

    isTransitioning = true;
    els.next.disabled = true;
    els.back.disabled = true;
    if (els.bar) els.bar.style.width = "100%";
    if (els.prog) els.prog.setAttribute("aria-valuenow", "100");

    const finish = () => {
      isTransitioning = false;
      els.back.disabled = false;
      renderResult();
      switchView("result");
    };

    if (prefersReducedMotion()) {
      finish();
    } else {
      window.setTimeout(finish, 180);
    }
  };

  /* ------------------------------------------------------------------------
     Result & Schedule Rendering
     ------------------------------------------------------------------------ */
  const updateProgressSummary = (totalWeeks) => {
    const completed = Object.keys(state.done).filter((w) => {
      const n = Number.parseInt(w, 10);
      return state.done[n] === true && n >= 1 && n <= totalWeeks;
    }).length;

    const pct = totalWeeks > 0 ? Math.round((completed / totalWeeks) * 100) : 0;
    if (els.progressText) {
      els.progressText.textContent = `${completed} van ${totalWeeks} weken voltooid`;
    }
    if (els.planProg) els.planProg.setAttribute("aria-valuenow", String(pct));
    if (els.planProgBar) els.planProgBar.style.width = `${pct}%`;
    if (els.resetProgress) els.resetProgress.disabled = completed === 0;
  };

  const renderResult = () => {
    if (!isPlanComplete(state.answers)) {
      stepIndex = Math.max(0, WIZARD_STEPS.findIndex((s) => state.answers[s.key] === undefined));
      switchView("wiz");
      renderStep();
      return;
    }

    const answers = state.answers;
    const plan = buildTrainingPlan(answers);
    lastPlanText = formatPlanAsText(answers, plan);

    if (els.planTitle) {
      els.planTitle.textContent = `Je schema: ${answers.weeks} weken, ${answers.days}× per week`;
    }
    if (els.planSub) {
      els.planSub.textContent = plan.usesKnees
        ? `Train op ${plan.dayNames}. Doe de sets met push-ups op je knieën. Probeer bij elke test of je al gewone push-ups kunt.`
        : `Train op ${plan.dayNames}. Elke gemarkeerde week sluit je af met een test: zoveel mogelijk goede push-ups in één keer.`;
    }

    if (els.hStart) els.hStart.textContent = plan.startSummary;
    if (els.hEnd) els.hEnd.textContent = plan.endSummary;
    if (els.hGoal) els.hGoal.textContent = plan.estimatedGoal;

    if (els.notes) {
      const noteNodes = plan.notes.map((note) => {
        const div = document.createElement("div");
        div.className = note.severity === "warn" ? "callout callout-warn" : "callout";
        const strong = document.createElement("strong");
        strong.textContent = `${note.title}: `;
        div.append(strong, document.createTextNode(note.body));
        return div;
      });
      els.notes.replaceChildren(...noteNodes);
    }

    if (els.tb) {
      const fragment = document.createDocumentFragment();

      for (const row of plan.rows) {
        const tr = document.createElement("tr");
        if (row.isTest) tr.classList.add("is-test");
        if (state.done[row.week]) tr.classList.add("is-done");

        const tdCheck = document.createElement("td");
        tdCheck.className = "col-check";
        const label = document.createElement("label");
        label.className = "check-cell";
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = Boolean(state.done[row.week]);
        cb.dataset.week = String(row.week);
        cb.setAttribute("aria-label", `Week ${row.week} voltooid`);
        label.append(cb);
        tdCheck.append(label);

        const tdWeek = document.createElement("td");
        tdWeek.className = "cell-week";
        tdWeek.append(document.createTextNode(`Week ${row.week}`));
        if (row.isTest) {
          const badge = document.createElement("span");
          badge.className = "badge-test";
          badge.textContent = "Test";
          tdWeek.append(badge);
        }

        const tdSets = document.createElement("td");
        tdSets.className = "cell-sets";
        tdSets.append(document.createTextNode(`${row.sets} × ${row.reps}`));
        if (plan.usesKnees) {
          const sub = document.createElement("span");
          sub.className = "cell-sets-sub";
          sub.textContent = "(knieën)";
          tdSets.append(sub);
        }

        const tdExtra = document.createElement("td");
        tdExtra.className = "cell-extra";
        tdExtra.textContent = row.extra;

        tr.append(tdCheck, tdWeek, tdSets, tdExtra);
        fragment.append(tr);
      }

      els.tb.replaceChildren(fragment);
    }

    updateProgressSummary(answers.weeks);
    announceStatus("");
  };

  /* ------------------------------------------------------------------------
     Delegated Event Listeners
     ------------------------------------------------------------------------ */
  els.stage.addEventListener("click", (event) => {
    const target = /** @type {HTMLElement | null} */ (event.target);
    if (!target) return;

    const deltaBtn = target.closest("[data-delta]");
    if (deltaBtn instanceof HTMLButtonElement) {
      const input = /** @type {HTMLInputElement | null} */ (document.getElementById("stepNumInput"));
      const step = WIZARD_STEPS[stepIndex];
      if (!input || step.min === undefined || step.max === undefined) return;
      const current = Number.parseInt(input.value, 10);
      const base = Number.isNaN(current) ? step.defaultValue ?? 0 : current;
      const delta = Number.parseInt(deltaBtn.dataset.delta ?? "0", 10);
      const nextVal = Math.max(step.min, Math.min(step.max, base + delta));
      input.value = String(nextVal);
      applyNumericInput(nextVal);
      return;
    }

    const optionBtn = target.closest(".option-btn");
    if (optionBtn instanceof HTMLButtonElement) {
      selectChoiceButton(optionBtn);
    }
  });

  els.stage.addEventListener("input", (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.id === "stepNumInput") {
      applyNumericInput(target.value);
    }
  });

  els.stage.addEventListener("keydown", (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.id === "stepNumInput" && event.key === "Enter") {
      if (!els.next.disabled) {
        event.preventDefault();
        els.next.click();
      }
      return;
    }

    if (
      target instanceof HTMLButtonElement &&
      target.classList.contains("option-btn") &&
      ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(event.key)
    ) {
      event.preventDefault();
      const buttons = Array.from(els.stage.querySelectorAll(".option-btn"));
      const idx = buttons.indexOf(target);
      if (idx === -1) return;
      const dir = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1;
      const nextBtn = buttons[(idx + dir + buttons.length) % buttons.length];
      if (nextBtn instanceof HTMLButtonElement) {
        nextBtn.focus();
        selectChoiceButton(nextBtn);
      }
    }
  });

  els.next.addEventListener("click", () => {
    if (currentPick !== undefined) advanceStep(currentPick);
  });

  els.skip.addEventListener("click", () => advanceStep(0));

  els.back.addEventListener("click", () => {
    if (stepIndex > 0 && !isTransitioning) {
      stepIndex -= 1;
      renderStep();
    }
  });

  els.tb?.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.type !== "checkbox") return;
    const week = Number.parseInt(target.dataset.week ?? "", 10);
    if (Number.isNaN(week)) return;

    if (target.checked) {
      state.done[week] = true;
    } else {
      delete state.done[week];
    }
    target.closest("tr")?.classList.toggle("is-done", target.checked);
    persist();
    updateProgressSummary(state.answers.weeks ?? 0);
  });

  els.copy?.addEventListener("click", async () => {
    if (!lastPlanText) return;
    try {
      await navigator.clipboard.writeText(lastPlanText);
      announceStatus("Schema gekopieerd naar je klembord.");
    } catch (error) {
      console.warn("[clipboard] Kopiëren mislukt:", error);
      announceStatus("Kopiëren lukte niet automatisch. Selecteer de tabel en kopieer handmatig.");
    }
  });

  els.print?.addEventListener("click", () => window.print());

  els.exportJson?.addEventListener("click", () => {
    exportStateAsJson(state);
    announceStatus("Back-up gedownload als JSON-bestand.");
  });

  els.edit?.addEventListener("click", () => {
    stepIndex = 0;
    switchView("wiz");
    renderStep();
  });

  els.resetProgress?.addEventListener("click", async () => {
    const confirmed = await confirmAction({
      title: "Voortgang resetten?",
      message: "Alle afgevinkte weken worden gewist. Je trainingsschema zelf blijft bewaard.",
      confirmLabel: "Ja, reset voortgang",
      destructive: true,
    });
    if (!confirmed) return;

    state.done = {};
    persist();
    renderResult();
    announceStatus("Voortgang is gereset.");
  });

  els.resetAll?.addEventListener("click", async () => {
    const confirmed = await confirmAction({
      title: "Nieuw schema beginnen?",
      message: "Je huidige antwoorden en afgevinkte weken worden gewist en je start de vragenlijst opnieuw.",
      confirmLabel: "Ja, start opnieuw",
      destructive: true,
    });
    if (!confirmed) return;

    state = clearStoredState();
    stepIndex = 0;
    switchView("wiz");
    renderStep();
  });

  /* ------------------------------------------------------------------------
     Initial Boot
     ------------------------------------------------------------------------ */
  if (loaded.warning) {
    showStorageWarning(loaded.warning);
  }

  const incomingMax = consumeMaxQueryParam();
  if (incomingMax !== null) {
    state.answers.max = clampMaxPushups(incomingMax);
    persist();
    stepIndex = 1;
    switchView("wiz");
    renderStep();
    return;
  }

  if (isPlanComplete(state.answers)) {
    renderResult();
    switchView("result");
  } else {
    stepIndex = Math.max(0, WIZARD_STEPS.findIndex((s) => state.answers[s.key] === undefined));
    switchView("wiz");
    renderStep();
  }
}