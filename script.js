"use strict";
const $ = id => document.getElementById(id);
const DAYNAMES = { 2: "di en vr", 3: "ma, wo en vr", 4: "ma, di, do en vr" };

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

/* ---------- Schema generator ---------- */
function initSchema() {
  const form = $("form");
  if (!form) return;
  const st = { days: 3, weeks: 10 };
  let lastText = "";
  let done = {};

  try {
    const o = JSON.parse(localStorage.getItem("pushupPlan") || "null");
    if (o) {
      if (o.max != null) $("max").value = o.max;
      if (o.kg) $("kg").value = o.kg;
      if (o.age) $("age").value = o.age;
      if (o.days) st.days = o.days;
      if (o.weeks) st.weeks = o.weeks;
      $("inj").checked = !!o.inj;
      done = o.done || {};
    }
  } catch (e) {}
  const q = new URLSearchParams(location.search).get("max");
  if (q !== null && /^\d+$/.test(q)) $("max").value = Math.min(200, +q);

  function sync() {
    for (const id of ["days", "weeks"])
      for (const b of $(id).children) b.setAttribute("aria-pressed", +b.dataset.v === st[id]);
  }

  function build() {
    const max = Math.max(0, Math.min(200, parseInt($("max").value, 10) || 0));
    const kg = parseFloat($("kg").value) || 0;
    const age = parseInt($("age").value, 10) || 0;
    const inj = $("inj").checked;
    const W = st.weeks, D = st.days;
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
    if (age && age < 14) notes.push(["Voor jonge sporters", "Push-ups met je eigen gewicht zijn prima op jouw leeftijd. Let op goede techniek en train nooit door pijn heen."]);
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
    save();
  }

  function save() {
    try {
      localStorage.setItem("pushupPlan", JSON.stringify({
        max: $("max").value, kg: $("kg").value, age: $("age").value,
        days: st.days, weeks: st.weeks, inj: $("inj").checked, done
      }));
    } catch (e) {}
  }

  for (const id of ["days", "weeks"])
    $(id).addEventListener("click", e => {
      const b = e.target.closest("[data-v]");
      if (!b) return;
      st[id] = +b.dataset.v;
      done = {};
      sync();
      build();
    });
  form.addEventListener("input", build);
  form.addEventListener("submit", e => e.preventDefault());
  $("copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(lastText); $("copied").textContent = "Gekopieerd!"; }
    catch (e) { $("copied").textContent = "Kopiëren lukte niet. Selecteer de tabel en kopieer zelf."; }
  });
  $("print").addEventListener("click", () => window.print());
  sync();
  build();
}

initHome();
initSchema();