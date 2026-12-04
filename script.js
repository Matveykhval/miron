"use strict";
const $ = id => document.getElementById(id);

function estimate(max, weeks) {
  if (max < 5) return "5–10";
  return Math.round(max * 1.5 + weeks) + "–" + Math.round(max * 1.8 + weeks * 1.5);
}

/* ---------- Home: live estimate ---------- */
function initHome() {
  const input = $("heroMax");
  if (!input) return;
  const update = () => {
    const max = Math.max(0, Math.min(200, parseInt(input.value, 10) || 0));
    $("heroGoal").textContent = estimate(max, 10);
    $("heroLink").href = "schema.html?max=" + max;
  };
  input.addEventListener("input", update);
  update();
}

/* ---------- Schema: step-by-step wizard ---------- */
function initSchema() {
  if (!$("wiz")) return;

  const STEPS = [
    { k: "max", type: "num", min: 0, max: 200, def: 10, q: "Hoeveel goede push-ups kun je in één keer?", hint: "Borst bijna op de grond, armen helemaal uit. Doe nu een test en tel." },
    { k: "age", type: "choice", q: "Hoe oud ben je?", opts: [[12, "Jonger dan 14"], [16, "14 tot 17"], [30, "18 tot 39"], [50, "40 of ouder"]] },
    { k: "kg", type: "num", min: 25, max: 250, def: 70, skip: true, q: "Wat is je gewicht in kilo?", hint: "Dan laten we zien hoeveel kilo je per push-up duwt. Dit mag je overslaan." },
    { k: "days", type: "choice", q: "Hoe vaak per week wil je trainen?", opts: [[2, "2 keer", "di en vr"], [3, "3 keer", "ma, wo en vr"], [4, "4 keer", "ma, di, do en vr"]] },
    { k: "weeks", type: "choice", q: "Hoe lang wil je doorgaan?", opts: [[6, "6 weken"], [8, "8 weken"], [10, "10 weken"], [12, "12 weken"]] },
    { k: "inj", type: "choice", q: "Heb je een blessure aan je schouder, pols, elleboog of sleutelbeen?", hint: "Ook als je er kort geleden een had.", opts: [[0, "Nee"], [1, "Ja"]] }
  ];
  const DAYNAMES = { 2: "di en vr", 3: "ma, wo en vr", 4: "ma, di, do en vr" };

  let ans = {}, done = {}, i = 0, pick, lastText = "";
  try {
    const o = JSON.parse(localStorage.getItem("pushupPlan2") || "null");
    if (o) { ans = o.ans || {}; done = o.done || {}; }
  } catch (e) {}
  const save = () => { try { localStorage.setItem("pushupPlan2", JSON.stringify({ ans, done })); } catch (e) {} };
  const view = name => { $("wiz").hidden = name !== "wiz"; $("result").hidden = name !== "result"; window.scrollTo(0, 0); };

  /* --- questions --- */
  function renderStep() {
    const s = STEPS[i], cur = ans[s.k];
    pick = (cur === undefined || (s.skip && cur === 0)) ? (s.type === "num" ? s.def : undefined) : cur;

    let body;
    if (s.type === "num") {
      body = '<div class="stepper"><button type="button" data-d="-1" aria-label="Eén minder">−</button>' +
        '<input id="num" type="number" inputmode="numeric" min="' + s.min + '" max="' + s.max + '" value="' + pick + '" aria-label="' + s.q + '">' +
        '<button type="button" data-d="1" aria-label="Eén meer">+</button></div><p class="err muted" id="err"></p>';
    } else {
      body = '<div class="opts">' + s.opts.map(o =>
        '<button type="button" class="opt" data-v="' + o[0] + '" aria-pressed="' + (o[0] === pick) + '"><span>' + o[1] + "</span>" + (o[2] ? "<small>" + o[2] + "</small>" : "") + "</button>"
      ).join("") + "</div>";
    }
    $("stage").innerHTML = '<div class="step"><h2 tabindex="-1">' + s.q + "</h2>" + (s.hint ? '<p class="muted">' + s.hint + "</p>" : "") + body + "</div>";

    const pct = Math.round(i / STEPS.length * 100);
    $("bar").style.width = pct + "%";
    $("prog").setAttribute("aria-valuenow", pct);
    $("back").hidden = i === 0;
    $("skip").hidden = !s.skip;
    $("next").textContent = i === STEPS.length - 1 ? "Maak mijn schema" : "Doorgaan";
    $("next").disabled = pick === undefined;
    $("stage").querySelector("h2").focus({ preventScroll: true });

    if (s.type === "num") {
      const input = $("num");
      const set = v => {
        const n = parseInt(v, 10);
        const ok = n >= s.min && n <= s.max;
        pick = ok ? n : undefined;
        $("next").disabled = !ok;
        $("err").textContent = ok ? "" : "Vul een getal in van " + s.min + " tot " + s.max + ".";
      };
      input.addEventListener("input", () => set(input.value));
      input.addEventListener("keydown", e => { if (e.key === "Enter" && !$("next").disabled) $("next").click(); });
      $("stage").querySelectorAll("[data-d]").forEach(b => b.addEventListener("click", () => {
        const n = Math.max(s.min, Math.min(s.max, (parseInt(input.value, 10) || 0) + +b.dataset.d));
        input.value = n;
        set(n);
      }));
    } else {
      $("stage").querySelectorAll(".opt").forEach(b => b.addEventListener("click", () => {
        pick = +b.dataset.v;
        $("stage").querySelectorAll(".opt").forEach(x => x.setAttribute("aria-pressed", x === b));
        $("next").disabled = false;
      }));
    }
  }

  function advance(v) {
    ans[STEPS[i].k] = v;
    save();
    if (i < STEPS.length - 1) { i++; renderStep(); return; }
    done = {};
    save();
    $("bar").style.width = "100%";
    $("prog").setAttribute("aria-valuenow", 100);
    setTimeout(showResult, 350);
  }

  $("next").addEventListener("click", () => { if (pick !== undefined) advance(pick); });
  $("skip").addEventListener("click", () => advance(0));
  $("back").addEventListener("click", () => { if (i > 0) { i--; renderStep(); } });

  /* --- result --- */
  function showResult() {
    build();
    view("result");
  }

  function build() {
    const max = ans.max, kg = ans.kg || 0, age = ans.age, inj = !!ans.inj;
    const W = ans.weeks, D = ans.days;
    const knees = max < 5;
    const ref = knees ? Math.max(6, max * 3) : max; // knee push-ups: about 3x as many
    const base = Math.max(3, Math.round(ref * 0.6));
    const inc = ref < 15 ? 1 : ref < 35 ? 2 : 3;

    const rows = [];
    for (let w = 1; w <= W; w++) {
      const sets = w <= 2 ? 4 : 5, reps = base + (w - 1) * inc, test = w % 2 === 0;
      let extra = "";
      if (w >= 3 && w % 2 === 1) extra = "Negatives: 2 × " + Math.min(8, 3 + Math.floor(w / 3)) + " (3–5 tellen omlaag zakken)";
      else if (w >= 4 && w % 2 === 0) extra = "Incline: 2 × " + Math.round(reps * 1.3) + " (handen op een bank)";
      else if (w <= 2) extra = "Rustig beginnen, techniek eerst";
      rows.push({ w, sets, reps, test, extra });
    }

    $("hStart").textContent = rows[0].sets + " × " + rows[0].reps;
    $("hEnd").textContent = rows[W - 1].sets + " × " + rows[W - 1].reps;
    $("hGoal").textContent = estimate(max, W);
    $("planTitle").textContent = "Je schema: " + W + " weken, " + D + "× per week";
    $("planSub").textContent = "Train op " + DAYNAMES[D] + ". " + (knees
      ? "Doe de sets met push-ups op je knieën. Probeer bij elke test of je al gewone push-ups kunt."
      : "Elke gekleurde week sluit je af met een test: zoveel mogelijk goede push-ups in één keer.");

    const tb = $("tb");
    tb.innerHTML = "";
    for (const r of rows) {
      const tr = document.createElement("tr");
      if (r.test) tr.className = "test";
      if (done[r.w]) tr.classList.add("done");
      const c0 = document.createElement("td");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = !!done[r.w];
      cb.setAttribute("aria-label", "Week " + r.w + " gedaan");
      cb.addEventListener("change", () => {
        if (cb.checked) done[r.w] = true; else delete done[r.w];
        tr.classList.toggle("done", cb.checked);
        save();
      });
      c0.appendChild(cb);
      const c1 = document.createElement("td");
      c1.textContent = "Week " + r.w + (r.test ? " (test)" : "");
      const c2 = document.createElement("td");
      c2.className = "n";
      c2.textContent = r.sets + " × " + r.reps + (knees ? " (knieën)" : "");
      const c3 = document.createElement("td");
      c3.textContent = r.extra;
      tr.append(c0, c1, c2, c3);
      tb.appendChild(tr);
    }

    const notes = [];
    if (inj) notes.push(["Eerst even checken", "Met een (oude) blessure vraag je eerst je arts of fysio of push-ups mogen. Begin dan met push-ups tegen de muur of met je handen op een tafel en stop meteen bij pijn op de plek van de blessure."]);
    if (age < 14) notes.push(["Voor jonge sporters", "Push-ups met je eigen gewicht zijn prima op jouw leeftijd. Let op goede techniek en train nooit door pijn heen."]);
    if (knees) notes.push(["Je begint op je knieën", "Met minder dan 5 gewone push-ups bouw je sneller kracht op met knie-push-ups. Kun je er 5 gewone? Maak dan een nieuw schema."]);
    if (kg > 0) notes.push(["Wat je duwt", "Bij een gewone push-up duw je ongeveer " + Math.round(kg * 0.64) + " kg omhoog. Op je knieën is dat ongeveer " + Math.round(kg * 0.49) + " kg."]);
    const box = $("notes");
    box.innerHTML = "";
    for (const [t, b] of notes) {
      const d = document.createElement("div");
      d.className = "warn";
      const s = document.createElement("strong");
      s.textContent = t + ": ";
      d.append(s, b);
      box.appendChild(d);
    }

    lastText = "Mijn push-up schema (" + W + " weken, " + D + "× per week: " + DAYNAMES[D] + ")\nStart-max: " + max + "\n\n" +
      rows.map(r => "Week " + r.w + ": " + r.sets + " × " + r.reps + (knees ? " (knieën)" : "") + (r.extra ? " + " + r.extra : "") + (r.test ? " | TEST" : "")).join("\n");
  }

  $("copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(lastText); $("copied").textContent = "Gekopieerd!"; }
    catch (e) { $("copied").textContent = "Kopiëren lukte niet. Selecteer de tabel en kopieer zelf."; }
  });
  $("print").addEventListener("click", () => window.print());
  $("edit").addEventListener("click", () => { i = 0; view("wiz"); renderStep(); });

  /* --- start --- */
  const q = new URLSearchParams(location.search).get("max");
  if (q !== null && /^\d+$/.test(q) && +q <= 200) {
    ans = { max: +q }; done = {}; i = 1; // max kwam van de homepage: eerste vraag overslaan
    renderStep();
  } else if (STEPS.every(s => ans[s.k] !== undefined)) {
    showResult();
  } else {
    i = Math.max(0, STEPS.findIndex(s => ans[s.k] === undefined));
    renderStep();
  }
}

initHome();
initSchema();