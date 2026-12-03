
/* Retirement planner · pop-up (UI only). All maths lives in FreedomHorizon (engine).
   Opens in the shared <dialog id="dg"> like Add holding (same `hf` classes). Two top-level sections:
     1. Plan    - the input steps: Family, Planning Period, Money Buckets, Household, College, Weddings
     2. Summary - the calculated results
   Finish validates and saves, then opens the summary. Only one calculation exists (see result()). */
(function () {
  "use strict";
  const FHE = window.FreedomHorizon;
  const esc = s => String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* Working copy of the inputs lives in FH.v. It is persisted only by Finish, inside Vriddhi's own state
     object (S.fh) via the app's save(), so it follows the same per-user storage and cloud sync as holdings. */
  const FH = { v: null, step: "family", house: "expenses", plan: "ready", incEdit: 0, incNew: 0, incUndo: null, lumpEdit: 0, lumpNew: 0, lumpUndo: null, sel: { college: 1, weddings: 1 }, sig: "",
    sec: "status", mode: "wizard", doneAt: 0, defAlloc: false, smTab: "buckets", lumpRange: "",
    planId: null, pendingNewPlan: null, dirty: false, saving: false, freshPlan: false, skipCloseRender: false };
  const initValues = () => { FH.v = {}; for (const f of FHE.FIELDS) FH.v[f.id] = String(f.initial); FH.defAlloc = false; };
  function ensureIncomeValues() {
    const count = Number(FH.v.incomeCount);
    if (!Number.isSafeInteger(count) || count < 1) return;
    for (let k = 1; k <= count; k++) for (const part of ["incName", "incAmt", "incGrowth", "incFrom", "incTo"]) {
      const id = part + k;
      if (!(id in FH.v)) FH.v[id] = String(FHE.incomeField(part, k).initial);
    }
  }
  function ensureLumpSumValues() {
    const count = FHE.lumpSumCount(FH.v);
    for (let k = 1; k <= count; k++) for (const part of ["lumpLabel", "lumpAmount", "lumpYear", "lumpRate", "lumpTreatment"]) {
      const id = part + k;
      if (!(id in FH.v)) FH.v[id] = String(FHE.lumpSumField(part, k).initial);
    }
  }
  const ALLOC_IDS = ["houseFund", "buffer", "educationFund1", "weddingFund1", "educationFund2", "weddingFund2", "weddingCost1", "weddingCost2"];   // editing any of these by hand switches the default off

  /* "₹ 4,00,000 · ₹ 4.00 L" under an amount, the same line Add holding shows under Current Value. */
  const amtText = raw => {
    const n = Number(raw);
    if (raw === "" || raw === null || raw === undefined || !Number.isFinite(n) || n <= 0) return "";
    return typeof f === "function" && typeof cr === "function" ? f(n) + " · " + cr(n) : FHE.currency(n);
  };
  // Education completion: calendar year of the last fee and the child's age then (age only if entered on Family).
  const eduWhen = (v, c, year) => {
    const y = FHE.educationYear(v, c, year);
    if (y === null) return { year: "—", age: "—" };
    const left = Number(v["feeYears" + c]);
    const a = v["childAge" + c];
    return { year: left === 0 ? "No fee years left" : String(y),
      age: FHE.isBlank(a) || !Number.isFinite(Number(a)) ? "Add age in Family" : `Age ${Number(a) + left}` };
  };

  /* The child's age on the wedding date, shown like the education page's "Child's age then" */
  const wedAge = (v, c) => { const a = FHE.weddingAgeOf(v, c); return a === null ? (FHE.isBlank(v["childAge" + c]) ? "Add age in Family" : "\u2014") : `Age ${a}`; };
  let root = null;
  const $ = id => root ? root.querySelector("#fh-" + id) : null;
  const $$ = sel => root ? Array.from(root.querySelectorAll(sel)) : [];
  const kids = () => { const n = Number(FH.v.children); return n === 1 || n === 2 ? n : 0; };
  const steps = () => FHE.stepsFor(kids()).concat(["review"]);
  const stepLabel = name => name === "review" ? "Review" : (FHE.STEP_LABELS[name] || name);

  // One calculation per input state, shared by every view (wizard Result, status summary, detailed summary).
  let memo = { key: "", r: null };
  function result() {
    /* Policy payouts come from the Policies module, not from FH.v: include them in the key, otherwise linking or editing a policy
       after the first calculation keeps returning the old (policy-less) result. */
    let pk = "";
    try { pk = JSON.stringify(FHE.policyStreams().map(q => [q.k, q.name, q.byYear])); } catch (e) { pk = ""; }
    const key = JSON.stringify(FH.v) + "|" + pk;
    if (memo.key !== key) memo = { key, r: FHE.calculate(FH.v) };
    return memo.r;
  }

  /* ---------- persistence (Vriddhi's S + save() pattern) ---------- */
  const savedState = () => { try { const f = typeof S !== "undefined" && S && S.fh; return f && f.v ? f : null; } catch (e) { return null; } };
  function showSaveErr(msg) {
    const el = $("save-err");
    if (el) { el.textContent = msg || ""; el.hidden = !msg; }
    if (msg && typeof toast === "function") { try { toast(msg); } catch (e) { /* cosmetic */ } }
  }
  function persist(rep, opts) {
    try {
      if (typeof S === "undefined") { showSaveErr("Unable to save: application state unavailable."); return false; }
      const isDraft = !!(opts && opts.status === "draft");
      const targetStep = (opts && opts.step) || FH.step || "family";
      const prevRep = S.fh && S.fh.rep && !FH.pendingNewPlan && !FH.freshPlan ? 1 : 0;
      const repVal = isDraft ? 0 : (rep || prevRep ? 1 : 0);
      const now = Date.now();
      const prevSfh = S.fh, prevFhp = S.fhp ? JSON.stringify(S.fhp) : null;
      S.fh = { v: Object.assign({}, FH.v), t: now, rep: repVal };
      fhpStore({
        clientId: FH.pendingNewPlan ? FH.pendingNewPlan.clientId : (opts && opts.clientId),
        planName: (opts && opts.planName) || (FH.pendingNewPlan && FH.pendingNewPlan.name),
        isNewPlan: !!FH.pendingNewPlan,
        status: isDraft ? "draft" : "completed",
        step: targetStep,
        rep: repVal,
        t: now
      });
      if (typeof save === "function") {
        const res = save();
        if (res === false) {
          S.fh = prevSfh;
          if (prevFhp) { try { S.fhp = JSON.parse(prevFhp); } catch (e2) {} }
          showSaveErr("Could not save changes. Check write access or try again.");
          return false;
        }
      }
      FH.doneAt = now;
      FH.dirty = false;
      FH.freshPlan = false;
      FH.pendingNewPlan = null;
      showSaveErr("");
      return true;
    } catch (e) {
      showSaveErr("Failed to save plan. Your entries are still on screen — please try again.");
      return false;
    }
  }
  function currentPlanIsDraft() {
    try {
      const P = fhpEnsure();
      if (!P) return false;
      const pr = P.profiles[P.active];
      if (!pr || !pr.plans) return !pr.v || FHE.validateAll(pr.v).length > 0;
      const pid = FH.planId || pr.activePlan;
      const pl = pid && pr.plans[pid];
      return !pl || pl.status !== "completed";
    } catch (e) { return false; }
  }
  function persistDraft(nextStep) {
    if (!FH.v || !FH.dirty) return true;
    const isDraftTarget = !!(FH.pendingNewPlan || FH.freshPlan || currentPlanIsDraft());
    if (!isDraftTarget) return true;
    return persist(false, { status: "draft", step: nextStep || FH.step });
  }
  function applySaved(sv) {
    initValues();
    for (const k of Object.keys(FH.v)) if (k in sv.v) FH.v[k] = String(sv.v[k]);
    for (const c of [1, 2]) {                                    // plans saved before these boxes existed
      if (!("classToday" + c in sv.v)) FH.v["classToday" + c] = String(Math.min(12, Math.max(1, 12 - (Number(FH.v["feeYears" + c]) - COLLEGE_YEARS))));
    }
    if (!("incomeOn" in sv.v) && Number(sv.v.income) > 0 && Number(sv.v.incomeYears) > 0) {      // saved before the income streams: one stream, this month for that many years
      const w = FHE.incomeWindow({ age: "0", until: String(Math.round(Number(sv.v.incomeYears))) });
      Object.assign(FH.v, { incomeOn: "1", incomeCount: "1", incAmt1: String(sv.v.income), incGrowth1: String(sv.v.incomeGrowth == null ? 2 : sv.v.incomeGrowth), incFrom1: w.from, incTo1: w.to });
    }
    ensureIncomeValues();
    ensureLumpSumValues();
    if (!("preOn" in sv.v)) FH.v.preOn = "0";                   // plans saved before the earning phase existed keep working unchanged
    memo = { key: "", r: null };
    FH.dirty = false;
    if (FHE.validateAll(FH.v).length === 0) { FH.mode = "done"; FH.doneAt = sv.t || 0; }
    else { FH.mode = "wizard"; FH.step = "family"; }
  }
  function syncFromState() {
    const sv = savedState();
    const P = fhpEnsure(), pr = P && P.profiles[P.active];
    FH.planId = pr && pr.activePlan ? pr.activePlan : null;
    if (!FH.v) { initValues(); if (sv) applySaved(sv); return; }
    if (FH.mode === "done") {               // not mid-edit: follow whatever is saved (including another device)
      if (sv) applySaved(sv);
      else { initValues(); FH.mode = "wizard"; FH.step = "family"; FH.dirty = false; memo = { key: "", r: null }; }
    }
  }

  /* ---------- markup (Add-holding vocabulary) ---------- */
  function allocHint() {
    const n = kids(), p = FHE.defaultAllocationPercents(n);
    return `Auto-allocates: ${p.household}% Household, ${p.reserve}% Emergency${n ? `, ${p.child}% Kids (Edu & Wedding)` : ""}, ${p.growth}% Growth. Fully editable.`;
  }
  /* Family tab -> College / Weddings tabs. Typing a child's class or wedding years fills the matching field on the other tab
     (that field stays editable). Years of college fees left = years of school left (12 - class) + college years (4).
     Calculation is untouched: only the two inputs it already reads are filled. */
  const COLLEGE_YEARS = 4;
  const setField = (id, value) => {
    FH.v[id] = String(value);
    const el = $(id); if (el) el.value = FH.v[id];
    setErr(id, "");
  };
  function autofillFromFamily(id) {
    const m = /^(classToday|weddingAge|childAge|weddingYears|stage)([12])$/.exec(id);
    if (!m) return;
    const c = m[2], raw = FH.v[id], blank = isBlankV(raw) || !Number.isFinite(Number(raw));
    if (blank) return;
    if (m[1] === "stage") {                 // College 1-4 = year of a 4-year course: class 12 is done, fee years left = 5 - year
      const st = Math.round(Number(raw)), cEl = $("classToday" + c);
      if (st >= 1 && st <= 4) { setField("classToday" + c, 12); setField("feeYears" + c, 5 - st); if (cEl) { cEl.disabled = true; cEl.title = "Not used while the child is in college"; } }
      else { if (cEl) { cEl.disabled = false; cEl.removeAttribute("title"); } autofillFromFamily("classToday" + c); }
      return;
    }
    if (m[1] === "classToday") {
      const cls = Math.round(Number(raw));
      if (cls >= 1 && cls <= 12) setField("feeYears" + c, 12 - cls + COLLEGE_YEARS);
    } else if (m[1] === "weddingAge" || m[1] === "childAge") {        // wedding age - child's age today = years until wedding
      const y = FHE.weddingYearsFromAge(FH.v, c);
      if (y !== null && y >= 0) setField("weddingYears" + c, Math.round(y));
    } else if (!isBlankV(FH.v["childAge" + c]) && Number.isFinite(Number(FH.v["childAge" + c]))) {   // years typed on the Weddings tab -> wedding age
      setField("weddingAge" + c, Math.round(Number(FH.v["childAge" + c]) + Number(raw)));
    }
  }
  const isBlankV = x => x === "" || x === null || x === undefined || (typeof x === "string" && x.trim() === "");
  /* Writes the suggested amounts into the Money Buckets inputs (the same inputs the user can edit by hand). Calculation is untouched. */
  function applyDefaultAllocation() {
    const a = FHE.defaultAllocation(FH.v.corpus, kids());
    if (!a) return;
    for (const id of Object.keys(a)) {
      FH.v[id] = String(a[id]);
      const el = $(id); if (el) el.value = FH.v[id];
      const amtEl = $(id + "-amt"); if (amtEl) amtEl.textContent = amtText(FH.v[id]);
      setErr(id, "");
    }
    if (FH.mode === "done") FH.mode = "wizard";
    updateLive();
  }
  const FAM_UI = { age: { label: "Age" }, children: { label: "Children" }, childAge: { label: "Age", ph: "Optional" },
    stage: { label: "Stage" }, classToday: { label: "Class", ph: "1–12" }, weddingAge: { label: "Wedding age", ph: "Age" },
    retire: { label: "Target Retirement Age", ph: "Optional" }, until: { label: "Planning Age" },
    corpus: { label: "Current Corpus (₹)" }, roi: { label: "Expected Return (%)" },
    preEarn: { label: "Annual Earnings (₹)" }, preRoi: { label: "Expected Return on Earnings (%)" },
    monthly: { label: "Monthly Living (₹)" }, houseInflation: { label: "Annual Inflation (%)" }, reduceAge: { label: "Reduce After Age" }, reducePercent: { label: "Reduce By (%)" },
    incName: { label: "Source name", ph: "e.g. Rent" }, incAmt: { label: "Annual Income (₹)" }, incGrowth: { label: "Annual Growth (%)" },
    incFrom: { label: "From (year)", ph: "e.g. 2027" }, incTo: { label: "To (year)", ph: "e.g. 2040" },
    educationInflation: { label: "Education Inflation (%)" }, feeYears: { label: "Fee Years Left" }, annualFee: { label: "Annual Fee (₹)" },
    weddingInflation: { label: "Wedding Inflation (%)" }, weddingYears: { label: "Years Until Wedding" }, weddingCost: { label: "Wedding Budget (₹)" } };
  const BK_UI = { houseFund: { pct: true }, buffer: { pct: true }, bufferRoi: { mini: "Return (%)", pct: false },
    educationFund: { mini: "Education", pct: true }, weddingFund: { mini: "Wedding", pct: true } };
  function fieldHTML(f) {
    const id = "fh-" + f.id;
    const fam = f.panel === "family" || f.panel === "planning" || f.panel === "household" || f.panel === "college" || f.panel === "weddings" ? FAM_UI[f.id.replace(/[1-5]$/, "")] : null;      // short label + placeholder; hints live in the placeholder
    const shown = fam ? fam.label : f.label;
    const label = esc(shown) + (f.required ? ' <span aria-hidden="true">*</span>' : fam ? "" : " (optional)") +
      (f.assumption && f.panel !== "planning" ? ' <span class="fh-as">assumption</span>' : "");     // build 113: no "assumption" tag on the Planning period screen
    const hint = f.help && f.id !== "children";
    let ctl;
    if (f.id === "children") {
      ctl = `<select id="${id}" data-fh="${f.id}" aria-describedby="${id}-e">` +
        ["No children", "One child", "Two children"].map((t, i) =>
          `<option value="${i}"${String(FH.v[f.id]) === String(i) ? " selected" : ""}>${t}</option>`).join("") + "</select>";
    } else if (/^stage[12]$/.test(f.id)) {      // School, or the year (1-4) of a 4-year college course
      ctl = `<select id="${id}" data-fh="${f.id}" aria-label="${esc(f.label)}" aria-describedby="${id}-e">` +
        ["School", "College 1", "College 2", "College 3", "College 4"].map((t, i) =>
          `<option value="${i}"${String(FH.v[f.id]) === String(i) ? " selected" : ""}>${t}</option>`).join("") + "</select>";
    } else if (f.kind === "text") {
      ctl = `<input id="${id}" data-fh="${f.id}" type="text" maxlength="24" autocomplete="off" value="${esc(FH.v[f.id])}"` +
        `${f.required ? ' required aria-required="true"' : ""} ${fam && fam.ph ? `placeholder="${fam.ph}" ` : ""}aria-label="${esc(f.label)}" aria-describedby="${id}-e">`;
    } else {
      ctl = `<input id="${id}" data-fh="${f.id}" type="number" inputmode="${f.integer ? "numeric" : "decimal"}" ` +
        `min="${f.min}"${f.max !== null ? ` max="${f.max}"` : ""} step="${f.integer ? 1 : "any"}" ` +
        `value="${esc(FH.v[f.id])}"${f.required ? ' required aria-required="true"' : ""} ` +
        `${/0 if none|if there is none/i.test(f.help) ? 'placeholder="0 if none" ' : ""}` +
        `${fam && fam.ph ? `placeholder="${fam.ph}" ` : ""}${fam && (f.child || !f.required || f.panel === "household" || f.panel === "college" || f.panel === "weddings") ? `aria-label="${esc(f.label)}${f.required ? "" : " (optional)"}" ` : ""}` +
        `${hint ? `aria-description="${esc(f.help)}" ` : ""}aria-describedby="${id}-e">`;
    }
    if (/^classToday[12]$/.test(f.id) && Number(FH.v["stage" + f.id.slice(-1)]) > 0) ctl = ctl.replace("<input ", '<input disabled title="Not used while the child is in college" ');
    const amt = /₹/.test(f.label) ? `<small class="hh fh-amt" id="${id}-amt" aria-live="polite">${esc(amtText(FH.v[f.id]))}</small>` : "";   // "₹ 50,00,000 · ₹ 50.00 L" under every rupee box
    const bk = f.panel === "buckets" ? BK_UI[f.id.replace(/[12]$/, "")] : null;
    if (bk) {      // compact bucket field: amount input with its share of the corpus beside it
      const mini = bk.mini ? `<label for="${id}">${esc(bk.mini)} <span aria-hidden="true">*</span>${f.assumption ? ' <span class="fh-as">assumption</span>' : ""}</label>` : "";
      return `<div class="hf1 fh-bf"${f.child ? ` data-fh-cond="${f.child}"` : ""}>${mini}<div class="fh-bi">${ctl.replace("<input ", `<input aria-label="${esc(f.label)}" `)}${bk.pct ? `<span class="fh-pct" id="${id}-pct" aria-hidden="true">—</span>` : ""}</div>${amt}` +
        `<small class="er fh-err" id="${id}-e" role="alert"></small></div>`;
    }
    const def = f.id === "roi" ? `<div class="hf1 fh-defrow"><label class="fh-def" for="fh-defalloc"><input type="checkbox" id="fh-defalloc"${FH.defAlloc ? " checked" : ""} aria-describedby="fh-defalloc-h"><span>Auto-allocate Corpus</span></label>` +
      `<small id="fh-defalloc-h">${esc(allocHint())}</small></div>` : "";
    return `<div class="hf1"${f.child && f.panel !== "college" && f.panel !== "weddings" ? ` data-fh-cond="${f.child}"` : ""}>` +
      `${f.id === "corpus" ? hpHead(id, label) : `<label for="${id}">${label}</label>`}${ctl}${amt}${hint ? `<small class="hh">${esc(f.help)}</small>` : ""}` +
      `<small class="er fh-err" id="${id}-e" role="alert"></small>${f.id === "corpus" ? '<div id="fh-hold" class="fh-hold" hidden></div>' : ""}</div>${def}`;
  }
  /* Planning period strip (build 78): Today -> Retirement -> Plan ends, with the earning amounts. Used on Plan Input, Summary and Reports. */
  function ptHTML(v, slim) {
    const M0 = typeof cr === "function" ? cr : FHE.currency, M = x => String(M0(x)).replace("\u20b9 ", "\u20b9");
    const age = Number(v.age), until = Number(v.until);
    if (FHE.isBlank(v.age) || FHE.isBlank(v.until) || !Number.isFinite(age) || !Number.isFinite(until) || until <= age) return "";
    const es = FHE.earningSummary(v), total = until - age, R = es.years, yr = n => `${n} yr${n === 1 ? "" : "s"}`;
    const seg = (cls, flex, ttl, sub, a0) => `<div class="pt-seg ${cls}" style="flex:${flex} 1 0"><span class="pt-ar">Age ${a0}</span><i></i><b>${ttl}</b><small>${sub}</small></div>`;
    const bar = es.on
      ? seg("pt-e", R, "Earning phase", `${yr(R)} \u00b7 till ${es.retire}`, age) + seg("pt-r", Math.max(total - R, 0.0001), "Retirement", total - R > 0 ? `${yr(total - R)} \u00b7 till ${until}` : "ends at retirement", es.retire)
      : seg("pt-r", 1, "Plan period", `${yr(total)} \u00b7 till ${until}`, age);
    const st = (l, val, sub) => `<div><small>${l}</small><b>${esc(val)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</div>`;
    const cells = slim ? [] : [st("Corpus today", M(Number(v.corpus) || 0), "available now")];
    if (es.on && !slim) cells.push(st("Earnings a year", M(es.earn), `${yr(R)} = ${M(es.total)}`));
    if (es.on && !slim) cells.push(st("Return on savings", `${es.roi}%`, "on what earnings leave over"));
    if (!slim) cells.push(st("Portfolio return", `${Number(v.roi)}%`, "on the corpus"));
    return `<section class="pt" aria-label="Planning period"><div class="pt-h"><span>Planning period</span><span>${yr(total)} \u00b7 Age ${age}\u2013${until}</span></div><div class="pt-bar">${bar}<span class="pt-ar pt-end">Age ${until}</span></div>${cells.length ? `<div class="pt-g">${cells.join("")}</div>` : ""}</section>`;
  }
  /* Pre-Retirement Earning Phase card: a switch plus two inputs, styled like the other Retirement Timeline cards. */
  function earningTitle(v) {
    const a = Number(v.age), r = Number(v.retire);
    return "\ud83d\udcbc Pre-Retirement Phase" +
      (!FHE.isBlank(v.age) && !FHE.isBlank(v.retire) && Number.isFinite(a) && Number.isFinite(r) ? ` (Age ${a} to ${r})` : "");
  }
  const earningCard = () => {
    const on = String(FH.v.preOn) === "1";
    return `<div class="hs fh-earn" id="fh-earn"><div class="hf1 fh-defrow"><label class="fh-def" for="fh-preon"><input type="checkbox" id="fh-preon"${on ? " checked" : ""} aria-describedby="fh-preon-h"><span id="fh-earn-title">${esc(earningTitle(FH.v))}</span></label>` +
      `<small id="fh-preon-h">Annual earnings cover living expenses first, with any surplus saved to grow and merge into your retirement corpus</small></div>` +
      `<div class="hg" id="fh-earn-fields"${on ? "" : " hidden"}>${fieldHTML(FHE.BY_ID.preEarn)}${fieldHTML(FHE.BY_ID.preRoi)}</div></div>`;
  };
  /* Income tab: a grid of the sources (Edit / Delete on each row, + Add income source below) and one editor that opens for the source being added or edited. */
  const incomeCard = () => {
    const on = String(FH.v.incomeOn) === "1";
    return `<div class="hs fh-inc" id="fh-inc"><div class="hf1 fh-defrow"><label class="fh-def" for="fh-incon"><input type="checkbox" id="fh-incon"${on ? " checked" : ""} aria-describedby="fh-incon-h"><span>Another income source</span></label>` +
      `<small id="fh-incon-h">Rent, pension, a part-time job or any other regular income.</small></div>` +
      `<div id="fh-inc-undo" class="fh-incundo" role="status" hidden></div>` +
      `<div id="fh-inc-body"${on ? "" : " hidden"}><div class="fh-inctw"><table class="fh-inctbl" id="fh-inctbl"><caption class="fh-sr">Income sources</caption><colgroup><col style="width:19%"><col style="width:19%"><col style="width:11%"><col style="width:12%"><col style="width:11%"><col style="width:28%"></colgroup>` +
      `<thead><tr><th scope="col">Source</th><th scope="col">Annual income (\u20b9)</th><th scope="col">Growth (%)</th><th scope="col">From (year)</th><th scope="col">To (year)</th><th scope="col"><span class="fh-sr">Actions</span></th></tr></thead>` +
      `<tbody id="fh-inctbody"></tbody><tfoot><tr><th scope="row" colspan="1" title="Annual income of all sources, in today\u2019s money">Total a year</th><td id="fh-inctot" colspan="5"></td></tr></tfoot></table></div>` +
      `<button type="button" id="fh-incadd" class="fh-addstream">+ Add income source</button><div id="fh-inc-editors"></div></div></div>`;
  };
  /* Lump Sum tab: same pattern as the Income tab. A read-only grid (Edit / Delete on each row, + Add lump sum below) and one editor that opens for the row being added or edited. */
  const lumpSumCard = () => `<div class="hs fh-lump" id="fh-lump">` +
    `<div id="fh-lump-undo" class="fh-incundo" role="status" hidden></div>` +
    `<div class="fh-lump-empty" id="fh-lump-empty"><b>No lump sums yet</b><span>Add a one-time receipt such as a maturity payout, bonus or property sale.</span></div>` +
    `<div id="fh-lump-body" hidden><div class="fh-lumptw"><table class="fh-lumptbl" id="fh-lumptbl"><caption class="fh-sr">Lump sums</caption>` +
    `<colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"><col class="c5"><col class="c6"><col class="c7"></colgroup>` +
    `<thead><tr><th scope="col" title="Source">Source</th><th scope="col" title="Amount">Amount</th>` +
    `<th scope="col" title="Year">Year</th><th scope="col" title="ROI %">ROI %</th>` +
    `<th scope="col" title="Annual Income (\u20b9)">Annual Income (\u20b9)</th>` +
    `<th scope="col" title="Principal">Principal</th><th scope="col"><span class="fh-sr">Actions</span></th></tr></thead>` +
    `<tbody id="fh-lumptbody"></tbody><tfoot><tr><th scope="row">Totals</th><td id="fh-lumptotal-amount"></td><td class="fh-lump-skip">\u2014</td><td class="fh-lump-skip">\u2014</td><td id="fh-lumptotal-income"></td><td class="fh-lump-skip" colspan="2"></td></tr></tfoot></table></div></div>` +
    `<button type="button" id="fh-lumpadd" class="fh-addstream">+ Add lump sum</button><div id="fh-lump-editors"></div></div>`;
  const grid = pred => `<div class="hg">${FHE.FIELDS.filter(pred).map(fieldHTML).join("")}</div>`;
  const section = (title, ic, inner) => `<section class="hs" data-ic="${ic}"><h3>${title}</h3>${inner}</section>`;
  // The expand/collapse component first used on the Family tab; reused wherever an explanation is needed.
  const disclosure = (title, body) => `<details class="fh-diff"><summary>${title}</summary><p>${body}</p></details>`;
  const pills = (id, label, buttons) => `<div class="wzt fh-sub" id="${id}" role="tablist" aria-label="${label}">${buttons}</div>`;
  const childPills = sec => pills("fh-cpills-" + sec, sec === "college" ? "College by child" : "Weddings by child",
    [1, 2].map(c => `<button type="button" role="tab" id="fh-st-${sec}-${c}" data-fh-sec="${sec}" data-fh-ct="${c}" aria-controls="fh-cp-${sec}-${c}">Child ${c}</button>`).join(""));
  const stat = (label, valueHTML, cls) => `<div class="fh-stat${cls ? " " + cls : ""}"><span>${label}</span>${valueHTML}</div>`;
  const preview = (sec, c) => `<div class="fh-stats">` + (sec === "college"
    ? stat("Projected total fees", `<b id="fh-cf${c}">—</b>`) + stat("Funding needed today", `<b id="fh-cp${c}">—</b>`) +
      stat("Education completes", `<b id="fh-ey${c}">—</b>`) + stat("Child's age then", `<b id="fh-ea${c}">—</b>`)
    : stat("Wedding calendar year", `<b id="fh-wy${c}">—</b>`) + stat("Child's age then", `<b id="fh-wa${c}">—</b>`) + stat("Budget at wedding date", `<b id="fh-wf${c}">—</b>`) +
      stat("Funding needed today", `<b id="fh-wp${c}">—</b>`)) + "</div>";
  const childPanel = (sec, c) => `<div id="fh-cp-${sec}-${c}" role="tabpanel" aria-labelledby="fh-st-${sec}-${c}" data-fh-sec="${sec}" data-fh-cp="${c}">` +
    section(`Child ${c} · ${sec === "college" ? "college" : "wedding"}`, sec === "college" ? "edu" : "wed",
      grid(f => f.panel === sec && f.child === c) + preview(sec, c)) + "</div>";
  // College / Weddings, one child at a time: the child's fields join the shared 2-column grid, then the preview tiles.
  const cwPanel = (sec, c) => `<div class="fh-cpw" id="fh-cp-${sec}-${c}" role="tabpanel" aria-labelledby="fh-st-${sec}-${c}" data-fh-sec="${sec}" data-fh-cp="${c}">` +
    FHE.FIELDS.filter(f => f.panel === sec && f.child === c).map(f => fieldHTML(f)).join("") + preview(sec, c) + "</div>";
  const panel = (name, inner) => `<div class="fh-panel" id="fh-p-${name}" role="tabpanel" aria-labelledby="fh-t-${name}" data-fh-panel="${name}" tabindex="-1" hidden>${inner}</div>`;

  const keyStats = p => `<div class="fh-stats fh-sum">` + stat("Money needed today", `<b id="fh-${p}needed">—</b>`) +
    stat("Money available today", `<b id="fh-${p}available">—</b>`) + stat("Surplus / (shortfall)", `<b id="fh-${p}diff">—</b>`) +
    stat("When does the money run out?", `<b id="fh-${p}runout">—</b>`) + "</div>";

  const HOW = "Run-out is estimated at the end of the first plan year in which the spendable balance becomes negative; an expense due today is checked first. The spendable corpus earns the assumed portfolio return, then receives regular income and reserve interest and pays that year's household, education and wedding bills. The emergency reserve is not spendable during the plan; its principal is unavailable for spending and returns only at the end of the final plan year. This is a year-end approximation, not a precise day or month. Retirement age is informational. The pre-retirement earning phase inputs are saved with the plan but are not yet part of the projection. Taxes, SIPs and market volatility are not modeled. One-time lump sums entered on Planning Period > Lump Sum are included: kept principal stays in the corpus and earns the entered income from the following year, and spent principal leaves the corpus in the year received. All returns and inflation rates are assumptions and are not guaranteed.";

  // The detailed results. `p` is an id prefix so the wizard's Result tab ("") and the Financial Freedom Summary ("sm-") can coexist.
  const detailHTML = p => `<div id="fh-${p}detail">` +
    section("Your plan", "res", `<p class="fh-lede">An estimate based on the assumptions you entered. All returns and inflation rates are assumptions and are not guaranteed.</p><p class="er" id="fh-${p}status" role="status" aria-live="polite"></p>` + keyStats(p)) +
    section("Growth engine", "grw", `<div class="fh-stats"><div class="fh-stat fh-grow"><span>Corpus minus household, emergency reserve and the included children's allocations</span><b id="fh-${p}growth">—</b></div></div>`) +
    section("Wedding years", "wed", `<p class="fh-lede" id="fh-${p}wed-none" hidden>No children included, so no weddings are planned.</p><div class="fh-stats" id="fh-${p}wed-stats">` +
      [1, 2].map(c => `<div class="fh-stat" data-fh-cond="${c}"><span>Child ${c} · wedding year</span><b id="fh-${p}wy${c}">—</b></div><div class="fh-stat" data-fh-cond="${c}"><span>Child ${c} · age at wedding</span><b id="fh-${p}wa${c}">—</b></div><div class="fh-stat" data-fh-cond="${c}"><span>Child ${c} · budget at wedding date</span><b id="fh-${p}wf${c}">—</b></div>`).join("") + "</div>") +
    section("Education completion", "edu", `<p class="fh-lede" id="fh-${p}edu-none" hidden>No children included, so no college fees are planned.</p><div class="fh-stats" id="fh-${p}edu-stats">` +
      [1, 2].map(c => `<div class="fh-stat" data-fh-cond="${c}"><span>Child ${c} · education completes</span><b id="fh-${p}ey${c}">—</b></div><div class="fh-stat" data-fh-cond="${c}"><span>Child ${c} · age then</span><b id="fh-${p}ea${c}">—</b></div>`).join("") + "</div>") +
    section("Other regular income", "wal", `<p class="fh-lede" id="fh-${p}income-none" hidden>No other regular income entered.</p>` +
      `<div class="fh-stats" id="fh-${p}income-stats">` + stat("Annual income today", `<b id="fh-${p}inc-amount">—</b>`) +
      stat("Runs", `<b id="fh-${p}inc-years">—</b>`) + stat('Annual growth <span class="fh-as">assumption</span>', `<b id="fh-${p}inc-growth">—</b>`) + "</div>" +
      `<p class="fh-lede" id="fh-${p}inc-note"></p>`) +
    section("Lump sums", "wal", `<p class="fh-lede" id="fh-${p}lump-none" hidden>No lump sums entered.</p>` +
      `<div class="fh-stats" id="fh-${p}lump-stats">` + stat("Principal received", `<b id="fh-${p}lump-principal">—</b>`) +
      stat("Yearly income from kept principal", `<b id="fh-${p}lump-income">—</b>`) + `</div><ul class="fh-lumpsummary" id="fh-${p}lump-rows"></ul>` +
      `<p class="fh-lede" id="fh-${p}lump-note"></p>`) +
    section("Purpose-by-purpose funding", "res", `<table class="fh-tbl" id="fh-${p}table" aria-label="Funding breakdown"><thead><tr><th scope="col">Purpose</th><th scope="col">Set aside</th><th scope="col">Needed today</th><th scope="col">Surplus / (gap)</th></tr></thead><tbody id="fh-${p}rows"></tbody></table>` +
      `<p class="fh-lede" id="fh-${p}explain"></p>`) +
    disclosure("How this estimate works", HOW) + "</div>";

  function reviewPanelHTML() {
    return `<div class="fh-rev" id="fh-rev-body"><p class="fh-lede">Loading plan review…</p></div>`;
  }
  function renderReview() {
    const host = $("rev-body");
    if (!host) return;
    const v = FH.v, n = kids(), issues = FHE.validateAll(v), r = issues.length ? { ok: false } : result();
    const M0 = typeof cr === "function" ? cr : FHE.currency, M = x => String(M0(x)).replace("\u20b9 ", "\u20b9");
    const P = fhpEnsure(), pr = P && P.profiles[P.active];
    const clientName = pr ? fhpDisplayName(pr.name) : "Client";
    const activePlan = pr ? fhpActivePlanMeta(pr) : null;
    const planLabel = (FH.pendingNewPlan && FH.pendingNewPlan.name) || (activePlan && activePlan.name) || "Retirement Plan 1";
    const statusBanner = issues.length
      ? `<div class="fh-rev-alert" role="alert"><b>${issues.length} item${issues.length === 1 ? "" : "s"} need attention before generating the plan</b><ul>` +
        issues.slice(0, 6).map(it => `<li><span>${esc(it.message)}</span><button type="button" class="fh-rev-fix" data-fh-fix-step="${esc(it.step)}" data-fh-fix-field="${esc(it.field)}" data-fh-fix-sub="${esc(it.sub || "")}" data-fh-fix-child="${esc(it.child || "")}">Fix</button></li>`).join("") +
        `</ul></div>`
      : `<div class="fh-rev-ok"><div><small>${esc(clientName)} \u00b7 ${esc(planLabel)}</small><b>${r.surplus >= 0 ? "Plan ready · On Track" : "Plan ready · Shortfall detected"}</b></div>` +
        `<div class="fh-rev-kpis"><div><small>Required corpus</small><b>${esc(M(r.needed))}</b></div><div><small>Available today</small><b>${esc(M(r.available))}</b></div><div><small>${r.surplus >= 0 ? "Surplus" : "Shortfall"}</small><b>${esc(M(Math.abs(r.surplus)))}</b></div><div><small>Horizon</small><b>${esc(r.plan && r.plan.runout ? "Age " + r.plan.runout : "Age " + v.until + "+")}</b></div></div></div>`;

    const secCard = (title, stepId, rows) => `<section class="fh-rev-sec"><header class="fh-rev-sh"><h4>${title}</h4><button type="button" class="fh-rev-ed" data-fh-step="${stepId}">Edit</button></header><dl class="fh-rev-dl">` +
      rows.map(([k, val]) => `<div><dt>${k}</dt><dd>${esc(val)}</dd></div>`).join("") + `</dl></section>`;

    const incSum = FHE.incomeSummary(v), lumps = FHE.lumpSumRows(v).filter(x => x.complete);
    const basicRows = [
      ["Current age", v.age ? v.age + " yrs" : "—"],
      ["Target retirement age", v.retire ? v.retire + " yrs" : "Not specified"],
      ["Planning horizon", v.until ? "Age " + v.until : "—"],
      ["Children", n === 0 ? "None" : n === 1 ? "1 child" : "2 children"]
    ];
    if (n >= 1) basicRows.push(["Child 1", (v.childAge1 ? "Age " + v.childAge1 + " · " : "") + (Number(v.stage1) > 0 ? "College yr " + v.stage1 : "Class " + (v.classToday1 || "—"))]);
    if (n >= 2) basicRows.push(["Child 2", (v.childAge2 ? "Age " + v.childAge2 + " · " : "") + (Number(v.stage2) > 0 ? "College yr " + v.stage2 : "Class " + (v.classToday2 || "—"))]);

    const assetRows = [
      ["Current corpus", FHE.isBlank(v.corpus) ? "—" : M(Number(v.corpus))],
      ["Expected portfolio return", (v.roi || "0") + "% p.a."],
      ["Pre-retirement earnings", String(v.preOn) === "1" ? M(Number(v.preEarn || 0)) + "/yr (" + (v.preRoi || 0) + "% return)" : "Not enabled"],
      ["Other regular income", incSum.has ? M(incSum.amount) + "/yr (" + incSum.yearsText + ")" : "None"],
      ["Lump sums", lumps.length ? lumps.length + " (" + M(lumps.reduce((t, q) => t + (Number(q.amount) || 0), 0)) + ")" : "None"],
      ["Emergency reserve", M(Number(v.buffer || 0)) + " (" + (v.bufferRoi || 0) + "% return)"],
      ["Growth engine balance", M(Math.max(0, FHE.growthEngine(v)))]
    ];

    const houseRows = [
      ["Monthly living expense", FHE.isBlank(v.monthly) ? "—" : M(Number(v.monthly)) + "/mo"],
      ["Household inflation", (v.houseInflation || "0") + "% p.a."],
      ["Later-life reduction", Number(v.reducePercent) > 0 ? v.reducePercent + "% after age " + v.reduceAge : "None"]
    ];
    if (n > 0) {
      houseRows.push(["Education inflation", (v.educationInflation || "0") + "% p.a."]);
      houseRows.push(["Wedding inflation", (v.weddingInflation || "0") + "% p.a."]);
    }

    let kidsCard = "";
    if (n > 0) {
      const kRows = [];
      for (let c = 1; c <= n; c++) {
        kRows.push([`Child ${c} college`, Number(v["feeYears" + c]) > 0 ? `${M(Number(v["annualFee" + c] || 0))}/yr for ${v["feeYears" + c]} yrs` : "No fee years left"]);
        kRows.push([`Child ${c} wedding`, Number(v["weddingCost" + c]) > 0 ? `${M(Number(v["weddingCost" + c]))} in ${v["weddingYears" + c]} yrs` : "No wedding budget"]);
      }
      kidsCard = secCard("Children Goals", "college", kRows);
    }

    host.innerHTML = statusBanner + `<div class="fh-rev-grid">` +
      secCard("Basic Details & Family", "family", basicRows) +
      secCard("Assets, Income & Buckets", "planning", assetRows) +
      secCard("Household & Assumptions", "household", houseRows) +
      kidsCard + `</div>`;
  }

  function markup() {
    return `<form id="fh" novalidate><h2><span id="fh-title">Vriddhi</span><span class="fh-pill" id="fh-pill" hidden></span><span class="fh-hact"><button type="button" id="fh-sx-dl" hidden>Download Report</button><button type="button" id="fh-sx-add" hidden>Add to Planner</button><button type="button" id="fh-hedit">\u270f\ufe0f Edit Plan</button><button type="button" id="fh-hx" class="vr-ib vr-ib-close" title="Close" aria-label="Close"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></span></h2>

<div id="fh-s-status" role="tabpanel" aria-label="Plan inputs">
<div id="fh-wizard">
<div class="fh-top"><span id="fh-count">Step 1 of 7</span><span>* required</span></div>
<div class="wzt fh-wzt" id="fh-nav" role="tablist" aria-label="Planning steps"></div>
<p class="fh-note" id="fh-note"><b>Returns and inflation rates are assumptions</b> you can edit, not predictions or guarantees. This pop-up uses its own simple model. It reads your Goal Planner holdings only when you tick them under Current Corpus, and never changes them.</p>
${panel("family", `<div class="fh-fam"><div class="hs">` + grid(f => f.panel === "family" && f.child === null).replace('class="hg"', 'class="hg fh-g2"') +
  [1, 2].map(c => `<div class="fh-crow" data-fh-cond="${c}"><span class="fh-cn">Child ${c}</span>${FHE.FIELDS.filter(f => f.panel === "family" && f.child === c).map(fieldHTML).join("")}</div>`).join("") + `<p class="hh fh-stg-note" data-fh-cond-any>Stage: pick School and enter the Class (1–12), or College 1–4 for the year of a 4-year course. College years fill &ldquo;years of college fees left&rdquo; on the College step.</p></div></div>`)}
${panel("planning", `<div class="fh-plan"><div class="fh-ph"><h3>Retirement Timeline</h3><span class="fh-badge" id="fh-horizon"></span></div><div id="fh-pt" class="fh-ptw"></div>` +
  pills("fh-ppills", "Retirement planning",
    `<button type="button" role="tab" id="fh-st-plan-ready" data-fh-plan="ready" aria-controls="fh-pp-ready">Retirement Readiness</button>` +
    `<button type="button" role="tab" id="fh-st-plan-earning" data-fh-plan="earning" aria-controls="fh-pp-earning">Pre-Retirement Phase</button>` +
    `<button type="button" role="tab" id="fh-st-plan-income" data-fh-plan="income" aria-controls="fh-pp-income">Income</button>` +
    `<button type="button" role="tab" id="fh-st-plan-lump" data-fh-plan="lump" aria-controls="fh-pp-lump">Lump Sum</button>`) +
  `<div class="hs" id="fh-pp-ready" role="tabpanel" aria-labelledby="fh-st-plan-ready">${grid(f => f.panel === "planning" && f.sub === "ready")}</div>` +
  `<div id="fh-pp-earning" role="tabpanel" aria-labelledby="fh-st-plan-earning" hidden>${earningCard()}</div>` +
  `<div id="fh-pp-income" role="tabpanel" aria-labelledby="fh-st-plan-income" hidden>${incomeCard()}</div>` +
  `<div id="fh-pp-lump" role="tabpanel" aria-labelledby="fh-st-plan-lump" hidden>${lumpSumCard()}</div></div>`)}
${panel("buckets", `<div class="fh-plan"><div class="fh-ph"><h3>Money Buckets</h3><span class="fh-badge" id="fh-alloc">—</span></div><div class="fh-bgrid">` +
  `<div class="fh-bk"><h4>Household / Living <span aria-hidden="true">*</span></h4>${fieldHTML(FHE.BY_ID.houseFund)}</div>` +
  `<div class="fh-bk"><h4>Emergency Fund <span aria-hidden="true">*</span></h4>${fieldHTML(FHE.BY_ID.buffer)}${fieldHTML(FHE.BY_ID.bufferRoi)}</div>` +
  [1, 2].map(c => `<div class="fh-bk" data-fh-cond="${c}"><h4>Kids (Edu &amp; Wedding)<span class="fh-chip">Child ${c}</span></h4>${fieldHTML(FHE.BY_ID["educationFund" + c])}${fieldHTML(FHE.BY_ID["weddingFund" + c])}</div>`).join("") +
  `<div class="fh-bk fh-bk-g"><h4>Growth Engine (Balance)</h4><div class="fh-bi"><b id="fh-growth">—</b><span class="fh-pct" id="fh-growth-pct">—</span></div></div></div></div>`)}
${panel("household", `<div class="fh-plan fh-hh"><div class="fh-hrow"><h3>Household expenses</h3>` +
  `<span class="fh-badge" id="fh-net" title="Monthly household spending minus other income running today">—</span></div>` +
  `<div class="hs" id="fh-hp-expenses">${grid(f => f.panel === "household" && f.sub === "expenses")}</div></div>`)}
${panel("college", `<div class="fh-plan fh-cw"><div class="fh-hrow">${childPills("college")}<span class="fh-badge" id="fh-cbadge">—</span></div><div class="hs"><div class="hg">` +
  grid(f => f.panel === "college" && f.child === null).replace('<div class="hg">', "").replace(/<\/div>$/, "") + cwPanel("college", 1) + cwPanel("college", 2) + `</div></div></div>`)}
${panel("weddings", `<div class="fh-plan fh-cw"><div class="fh-hrow">${childPills("weddings")}<span class="fh-badge" id="fh-wbadge">—</span></div><div class="hs"><div class="hg">` +
  grid(f => f.panel === "weddings" && f.child === null).replace('<div class="hg">', "").replace(/<\/div>$/, "") + cwPanel("weddings", 1) + cwPanel("weddings", 2) + `</div></div></div>`)}
${panel("review", `<div class="fh-plan"><div class="fh-ph"><h3>Review Your Retirement Plan</h3><span class="fh-badge">Final Check</span></div>${reviewPanelHTML()}</div>`)}
</div>

</div>

<div id="fh-s-summary" role="tabpanel" aria-label="Summary" tabindex="-1" hidden>
<p class="fh-note" id="fh-sm-banner" hidden></p>
<div id="fh-sx"></div>
<div id="fh-sm-legacy" hidden>${detailHTML("sm-")}</div>
</div>

<div id="fh-s-milestones" role="tabpanel" aria-label="Milestones" tabindex="-1" hidden><div id="fh-ms"></div></div>

<div class="fh-bn" id="fh-bn" role="navigation" aria-label="Retirement Planner" hidden>
<button type="button" data-fh-top="summary"><span aria-hidden="true">\ud83d\udcca</span><span>Summary</span></button>
<button type="button" data-fh-edit="1"><span aria-hidden="true">\ud83d\udcdd</span><span>Plan Inputs</span></button>
<button type="button" data-fh-top="milestones"><span aria-hidden="true">\ud83c\udfaf</span><span>Milestones</span></button></div>

<div class="fh-save-err" id="fh-save-err" role="alert" hidden></div>
<div class="tb"><button type="button" id="fh-close" class="vr-ib vr-ib-close" title="Close" aria-label="Close"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button><button type="button" id="fh-back">Back</button><button type="button" id="fh-draft" class="fh-draft-btn">Save Draft</button><button type="button" id="fh-edit" hidden>Edit inputs</button><button type="button" class="p" id="fh-next">Continue</button><button type="button" class="p" id="fh-finish" hidden>Generate Retirement Plan</button><button type="button" class="p" id="fh-report" hidden>Done</button><button type="button" class="p" id="fh-dl" hidden>Download Report</button></div>
</form>`;
  }

  /* ---------- rendering ---------- */
  function setErr(field, msg) {
    const el = $(field + "-e"), inp = $(field);
    if (el) el.textContent = msg || "";
    if (inp) { if (msg) inp.setAttribute("aria-invalid", "true"); else inp.removeAttribute("aria-invalid"); }
  }
  const clearErrs = () => $$(".fh-err").forEach(e => { e.textContent = ""; });
  const clearInvalid = () => $$("[aria-invalid]").forEach(e => e.removeAttribute("aria-invalid"));
  const gap = x => x < 0 ? `(${FHE.currency(-x)})` : FHE.currency(x);

  function buildNav() {
    const list = steps(), sig = list.join();
    if (sig === FH.sig && $("nav") && $("nav").children.length) return;
    FH.sig = sig;
    $("nav").replaceChildren(...list.map((name, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.id = "fh-t-" + name; b.setAttribute("role", "tab");
      b.setAttribute("aria-controls", "fh-p-" + name); b.dataset.fhStep = name;
      b.textContent = `${i + 1}. ${stepLabel(name)}`;
      return b;
    }));
  }

  function updateVisibility() {
    const n = kids();
    $$("[data-fh-cond]").forEach(el => { el.hidden = Number(el.dataset.fhCond) > n; });
    for (const sec of ["college", "weddings"]) {
      if (FH.sel[sec] > n) FH.sel[sec] = 1;
      $$(`.wzt button[data-fh-sec="${sec}"]`).forEach(b => {
        const c = Number(b.dataset.fhCt), on = c === FH.sel[sec];
        b.hidden = c > n; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1;
      });
      $$(`[data-fh-sec="${sec}"][data-fh-cp]`).forEach(p => {
        const c = Number(p.dataset.fhCp); p.hidden = c > n || c !== FH.sel[sec];
      });
    }
    $$("[data-fh-house]").forEach(b => {
      const on = b.dataset.fhHouse === FH.house;
      b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1;
    });
    $$("[data-fh-plan]").forEach(b => { const on = b.dataset.fhPlan === FH.plan; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; });
    for (const k of ["ready", "earning", "income", "lump"]) { const el = $("pp-" + k); if (el) el.hidden = FH.plan !== k; }
    updateIncomeUI();
    renderLumpSumTable();
  }

  const INC_PARTS = ["incName", "incAmt", "incGrowth", "incFrom", "incTo"];
  const incCount = () => {
    const count = Number(FH.v.incomeCount);
    return Number.isSafeInteger(count) && count > 0 ? count : 1;
  };
  const incOk = k => INC_PARTS.every(pr => !FHE.checkField(FHE.incomeField(pr, k), FH.v[pr + k])) && Number(FH.v["incTo" + k]) >= Number(FH.v["incFrom" + k]);
  function renderIncomeTable() {
    const tb = $("inctbody"); if (!tb) return;
    const M0 = typeof cr === "function" ? cr : FHE.currency, M = x => String(M0(x)).replace("\u20b9 ", "\u20b9");
    let total = 0, rows = "";
    for (let k = 1; k <= incCount(); k++) {
      const ok = incOk(k), amt = Number(FH.v["incAmt" + k]), nm = String(FH.v["incName" + k] || "").trim() || "Income source " + k;
      if (ok) total += amt;
      const cell = (label, v) => `<td data-label="${label}">${v === "" || v == null ? "\u2014" : esc(String(v))}</td>`;
      rows += `<tr class="${k === FH.incEdit ? "is-edit" : ""}${ok ? "" : " is-bad"}"><th scope="row" data-label="Source">${esc(nm)}${ok ? "" : ' <span class="fh-chk">Check</span>'}</th>` +
        cell("Annual income", Number.isFinite(amt) && !FHE.isBlank(FH.v["incAmt" + k]) ? M(amt) : "") + cell("Growth", FHE.isBlank(FH.v["incGrowth" + k]) ? "" : FH.v["incGrowth" + k] + "%") +
        cell("From", FH.v["incFrom" + k]) + cell("To", FH.v["incTo" + k]) +
        `<td class="fh-act"><button type="button" data-fh-incedit="${k}" aria-label="Edit ${esc(nm)}">Edit</button><button type="button" class="d" data-fh-incdel="${k}" aria-label="Delete ${esc(nm)}">Delete</button></td></tr>`;
    }
    tb.innerHTML = rows;
    const t = $("inctot"); if (t) t.textContent = M(total);
  }
  function updateIncomeUI() {
    const on = String(FH.v.incomeOn) === "1", cnt = incCount();
    const body = $("inc-body"), cb = $("incon"), add = $("incadd"), un = $("inc-undo");
    if (!on || FH.incEdit > cnt) { FH.incEdit = 0; FH.incNew = 0; }
    if (body) body.hidden = !on;
    if (cb) cb.checked = on;
    const editorHost = $("inc-editors");
    if (editorHost && editorHost.dataset.count !== String(cnt)) {
      editorHost.innerHTML = Array.from({ length: cnt }, (_, index) => {
        const k = index + 1;
        return `<div class="fh-stream" data-fh-stream="${k}" hidden><div class="fh-sh"><b data-fh-edtitle="${k}">Edit income source</b>` +
          `<span class="fh-edbtns"><button type="button" class="fh-sdone" data-fh-incdone="${k}">Done</button><button type="button" class="fh-scancel" data-fh-inccancel="${k}" hidden>Cancel</button></span></div>` +
          `<div class="hg">${["incName", "incAmt", "incFrom", "incTo", "incGrowth"].map(part => fieldHTML(FHE.incomeField(part, k))).join("")}</div></div>`;
      }).join("");
      editorHost.dataset.count = String(cnt);
    }
    $$("[data-fh-stream]").forEach(el => { el.hidden = Number(el.dataset.fhStream) !== FH.incEdit; });
    $$("[data-fh-inccancel]").forEach(el => { el.hidden = Number(el.dataset.fhInccancel) !== FH.incNew; });
    $$("[data-fh-edtitle]").forEach(el => { el.textContent = (Number(el.dataset.fhEdtitle) === FH.incNew ? "New income source" : "Edit income source") + " " + el.dataset.fhEdtitle; });
    if (add) add.hidden = !on;
    if (un) {
      un.hidden = !FH.incUndo;
      if (FH.incUndo) un.innerHTML = `Deleted \u201c${esc(FH.incUndo.name)}\u201d. <button type="button" id="fh-incundo">Undo</button>`;
    }
    renderIncomeTable();
  }
  const getStream = k => INC_PARTS.map(pr => FH.v[pr + k]);
  const putStream = (k, vals) => INC_PARTS.forEach((pr, i) => setField(pr + k, vals[i]));
  function newStream(k) {                                              // a new source starts with the first plan year and runs to the last one
    const w = FHE.incomeWindow(FH.v);
    putStream(k, ["", "0", "2", w.from, w.to]);
  }
  const dirty = () => { FH.dirty = true; if (FH.mode === "done") FH.mode = "wizard"; };
  function editStream(k) {
    FH.incEdit = k; FH.incNew = 0; FH.incUndo = null;
    updateIncomeUI();
    const el = $("incName" + k); if (el) { if (el.scrollIntoView) el.scrollIntoView({ block: "nearest" }); el.focus(); }
  }
  function addStream() {
    const cnt = incCount();
    FH.v.incomeCount = String(cnt + 1); newStream(cnt + 1);
    FH.incEdit = cnt + 1; FH.incNew = cnt + 1; FH.incUndo = null;
    dirty(); updateIncomeUI(); updateLive();
    const el = $("incName" + (cnt + 1)); if (el) el.focus();
  }
  function finishStream(k) {                                           // Done: check this source, then close the editor
    let first = null;
    for (const pr of INC_PARTS) { const id = pr + k, m = FHE.checkField(FHE.incomeField(pr, k), FH.v[id]); setErr(id, m || ""); if (m && !first) first = id; }
    if (!first && Number(FH.v["incTo" + k]) < Number(FH.v["incFrom" + k])) { first = "incTo" + k; setErr(first, "To year must be the same as or later than the From year."); }
    if (first) { const el = $(first); if (el) el.focus(); return; }
    FH.incEdit = 0; FH.incNew = 0; dirty(); updateIncomeUI(); updateLive();
  }
  function dropStream(k) {                                             // remove source k; the ones below move up; the last one switches the section off
    const cnt = incCount();
    for (const pr of INC_PARTS) setErr(pr + k, "");
    if (cnt === 1) { newStream(1); FH.v.incomeOn = "0"; return; }
    for (let j = k; j < cnt; j++) putStream(j, getStream(j + 1));
    newStream(cnt); FH.v.incomeCount = String(cnt - 1);
    for (const pr of INC_PARTS) setErr(pr + cnt, "");
  }
  function cancelStream(k) { dropStream(k); FH.incEdit = 0; FH.incNew = 0; dirty(); updateIncomeUI(); updateLive(); }
  function deleteStream(k) {
    FH.incUndo = { k, vals: getStream(k), only: incCount() === 1, name: String(FH.v["incName" + k] || "").trim() || "Income source " + k };
    dropStream(k); FH.incEdit = 0; FH.incNew = 0; dirty(); updateIncomeUI(); updateLive();
  }
  function undoDelete() {
    const u = FH.incUndo; if (!u) return;
    FH.incUndo = null;
    if (u.only) { FH.v.incomeOn = "1"; FH.v.incomeCount = "1"; putStream(1, u.vals); }
    else { const cnt = incCount(); for (let j = cnt; j >= u.k; j--) putStream(j + 1, getStream(j)); putStream(u.k, u.vals); FH.v.incomeCount = String(cnt + 1); }
    dirty(); updateIncomeUI(); updateLive();
  }

  const LUMP_PARTS = ["lumpLabel", "lumpAmount", "lumpYear", "lumpRate", "lumpTreatment"];
  const LUMP_SPENT_TIP = "Principal is spent in the year received. No ongoing income.";
  const lumpCount = () => FHE.lumpSumCount(FH.v);
  const lumpFieldError = (part, k) => FHE.checkField(FHE.lumpSumField(part, k), FH.v[part + k]);
  const lumpName = k => String(FH.v["lumpLabel" + k] || "").trim() || "Lump sum " + k;
  const lumpMoney = x => String(typeof cr === "function" ? cr(x) : FHE.currency(x)).replace("\u20b9 ", "\u20b9");
  const lumpSpent = k => String(FH.v["lumpTreatment" + k]) === "spent";
  const indianAmount = raw => {
    if (FHE.isBlank(raw)) return "";
    const n = Number(String(raw == null ? "" : raw).replace(/,/g, ""));
    return Number.isFinite(n) ? n.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : String(raw || "");
  };
  const lumpYearRange = () => FHE.lumpSumWindow(FH.v);
  function lumpYearOptions(value) {
    const { from, to } = lumpYearRange(), years = [];
    for (let year = from; year <= to; year++) years.push(`<option value="${year}"${String(value) === String(year) ? " selected" : ""}>${year}</option>`);
    if (value && !years.some(option => option.includes(`value="${esc(value)}"`)))
      years.unshift(`<option value="${esc(value)}" selected disabled>${esc(value)} \u00b7 outside planning period</option>`);
    return `<option value=""${value ? "" : " selected"} disabled>Select year</option>${years.join("")}`;
  }
  function lumpValues(k) { return LUMP_PARTS.map(part => FH.v[part + k]); }
  function setLumpValues(k, values) { LUMP_PARTS.forEach((part, i) => { FH.v[part + k] = String(values[i] == null ? "" : values[i]); }); }
  const focusLump = sel => { const el = root.querySelector(sel); if (el) el.focus(); };

  /* Field problems for one row: { part: message }. Used by the editor (shown under each field) and by the grid (Check pill). */
  function lumpIssues(k, row) {
    const out = {};
    for (const part of LUMP_PARTS) {
      let message = lumpFieldError(part, k);
      if (part === "lumpYear" && row.outsidePlan) {
        const range = lumpYearRange();
        message = `Choose a year from ${range.from} to ${range.to}, within the planning period.`;
      }
      if (message) out[part] = message;
    }
    return out;
  }
  function lumpIncomeText(k, row) {
    if (lumpSpent(k)) return lumpMoney(0);
    const has = !FHE.isBlank(FH.v["lumpAmount" + k]) && !FHE.isBlank(FH.v["lumpRate" + k]);
    return has && Number.isFinite(row.income) ? lumpMoney(row.income) : "\u2014";
  }
  function lumpEditorHTML(k) {
    const id = part => "fh-" + part + k, err = part => `<small class="er fh-err" id="${id(part)}-e" role="alert"></small>`;
    const field = (part, label, required, control) => `<div class="hf1"><label for="${id(part)}">${label}${required ? ' <span aria-hidden="true">*</span>' : ""}</label>${control}${err(part)}</div>`;
    const d = part => `data-fh-lump="${part}${k}" aria-describedby="${id(part)}-e"`;
    return `<div class="fh-stream fh-lump-stream" data-fh-lump-stream="${k}" hidden><div class="fh-sh"><b data-fh-lump-edtitle="${k}">Edit lump sum ${k}</b>` +
      `<span class="fh-edbtns"><button type="button" class="fh-sdone" data-fh-lump-done="${k}">Done</button><button type="button" class="fh-scancel" data-fh-lump-cancel="${k}" hidden>Cancel</button></span></div>` +
      `<div class="hg">` +
      field("lumpLabel", "Source", false, `<input id="${id("lumpLabel")}" ${d("lumpLabel")} type="text" maxlength="24" autocomplete="off" value="${esc(FH.v["lumpLabel" + k] || "")}">`) +
      field("lumpAmount", "Amount", true, `<input id="${id("lumpAmount")}" ${d("lumpAmount")} type="text" inputmode="decimal" autocomplete="off" value="${esc(indianAmount(FH.v["lumpAmount" + k]))}">`) +
      field("lumpYear", "Year", true, `<select id="${id("lumpYear")}" ${d("lumpYear")}>${lumpYearOptions(FH.v["lumpYear" + k])}</select>`) +
      field("lumpRate", "ROI %", true, `<input id="${id("lumpRate")}" ${d("lumpRate")} type="number" min="0" max="100" step="0.01" inputmode="decimal" value="${esc(FH.v["lumpRate" + k] || "")}">`) +
      field("lumpTreatment", "Principal", true, `<select id="${id("lumpTreatment")}" ${d("lumpTreatment")}><option value="keep"${lumpSpent(k) ? "" : " selected"}>Keep</option><option value="spent"${lumpSpent(k) ? " selected" : ""}>Withdraw</option></select>`) +
      `</div><p class="fh-lump-calc"><span>Annual Income (\u20b9)</span><b data-fh-lump-calc="${k}">\u2014</b></p>` +
      `<small class="fh-lump-hint" data-fh-lump-hint="${k}"></small></div>`;
  }
  /* Keeps one editor in step with its values: Spent forces and locks the rate at 0, the auto income updates, field messages show. */
  function updateLumpEditor(k) {
    const spent = lumpSpent(k), rate = $("lumpRate" + k), treatment = $("lumpTreatment" + k);
    if (spent && String(FH.v["lumpRate" + k]) !== "0") { FH.v["lumpRate" + k] = "0"; if (rate) rate.value = "0"; }
    if (rate) { rate.disabled = spent; rate.title = spent ? LUMP_SPENT_TIP : ""; }
    if (treatment) treatment.title = spent ? LUMP_SPENT_TIP : "";
    const row = FHE.lumpSumRows(FH.v).find(item => item.k === k);
    if (!row) return;
    const calc = root.querySelector(`[data-fh-lump-calc="${k}"]`);
    if (calc) { calc.textContent = lumpIncomeText(k, row); calc.title = spent ? LUMP_SPENT_TIP : ""; }
    const issues = lumpIssues(k, row);
    for (const part of LUMP_PARTS) setErr(part + k, issues[part] || "");
    const hint = root.querySelector(`[data-fh-lump-hint="${k}"]`);
    if (hint) hint.textContent = Object.keys(issues).length ? "Check this row." : !row.complete ? "Incomplete row \u2014 ignored in calculations until all required fields are filled." : "";
  }
  function lumpRowHTML(k, row) {
    const errs = Object.keys(lumpIssues(k, row)).length, spent = lumpSpent(k), nm = lumpName(k);
    const cell = (label, v) => `<td data-label="${label}">${v === "" || v == null ? "\u2014" : esc(String(v))}</td>`;
    const pill = errs ? ' <span class="fh-chk">Check</span>' : "";
    const cls = ((k === FH.lumpEdit ? "is-edit" : "") + (errs ? " is-bad" : "")).trim();
    return `<tr class="${cls}" data-fh-lump-row="${k}"><th scope="row" data-label="Source">${esc(nm)}${pill}</th>` +
      cell("Amount", Number.isFinite(row.amount) ? lumpMoney(row.amount) : "") + cell("Year", FH.v["lumpYear" + k]) +
      cell("ROI %", FHE.isBlank(FH.v["lumpRate" + k]) ? "" : FH.v["lumpRate" + k] + "%") +
      `<td data-label="Annual Income (\u20b9)" class="fh-lump-auto"${spent ? ` title="${LUMP_SPENT_TIP}"` : ""}>${lumpIncomeText(k, row)}</td>` +
      cell("Principal", spent ? "Withdraw" : "Keep") +
      `<td class="fh-act"><button type="button" data-fh-lump-edit="${k}" aria-label="Edit ${esc(nm)}">Edit</button>` +
      `<button type="button" class="d" data-fh-lump-delete="${k}" aria-label="Delete ${esc(nm)}">Delete</button></td></tr>`;
  }
  function renderLumpGrid() {
    const tb = $("lumptbody"); if (!tb) return;
    const count = lumpCount(), rows = FHE.lumpSumRows(FH.v);
    tb.innerHTML = rows.map(row => lumpRowHTML(row.k, row)).join("");
    const empty = $("lump-empty"), body = $("lump-body");
    if (empty) empty.hidden = count > 0;
    if (body) body.hidden = count === 0;
    const principal = $("lumptotal-amount"), income = $("lumptotal-income");
    if (principal) principal.textContent = lumpMoney(rows.reduce((t, row) => t + (Number.isFinite(row.amount) && row.amount >= 0 ? row.amount : 0), 0));
    if (income) income.textContent = lumpMoney(rows.reduce((t, row) => {
      const ok = !FHE.isBlank(FH.v["lumpAmount" + row.k]) && !lumpFieldError("lumpAmount", row.k) && !FHE.isBlank(FH.v["lumpRate" + row.k]) && !lumpFieldError("lumpRate", row.k);
      return t + (ok && Number.isFinite(row.income) ? row.income : 0);
    }, 0));
  }
  /* Entry point (kept by name for updateVisibility / refreshLumpPeriod): editors, undo banner, year hint and grid. */
  function renderLumpSumTable() {
    if (!$("lumptbody")) return;
    const range = lumpYearRange(), count = lumpCount();
    FH.lumpRange = `${range.from}:${range.to}`;
    if (FH.lumpEdit > count) { FH.lumpEdit = 0; FH.lumpNew = 0; }
    const host = $("lump-editors"), sig = `${count}|${FH.lumpRange}`;
    if (host && host.dataset.sig !== sig) {
      host.innerHTML = Array.from({ length: count }, (_, index) => lumpEditorHTML(index + 1)).join("");
      host.dataset.sig = sig;
      for (let k = 1; k <= count; k++) updateLumpEditor(k);
    }
    $$("[data-fh-lump-stream]").forEach(el => { el.hidden = Number(el.dataset.fhLumpStream) !== FH.lumpEdit; });
    $$("[data-fh-lump-cancel]").forEach(el => { el.hidden = Number(el.dataset.fhLumpCancel) !== FH.lumpNew; });
    $$("[data-fh-lump-edtitle]").forEach(el => { const k = Number(el.dataset.fhLumpEdtitle); el.textContent = (k === FH.lumpNew ? "New" : "Edit") + " lump sum " + k; });
    const un = $("lump-undo");
    if (un) {
      un.hidden = !FH.lumpUndo;
      if (FH.lumpUndo) un.innerHTML = `Deleted \u201c${esc(FH.lumpUndo.name)}\u201d. <button type="button" id="fh-lumpundo">Undo</button>`;
    }
    renderLumpGrid();
  }
  function refreshLumpPeriod() {
    const range = lumpYearRange();
    if (FH.lumpRange !== `${range.from}:${range.to}`) renderLumpSumTable();
  }
  function updateLumpRow(k) { updateLumpEditor(k); renderLumpGrid(); }   // an editor field changed
  function addLumpSum() {                                                 // + Add lump sum: the new row opens in the editor
    const k = lumpCount() + 1, range = lumpYearRange();
    FH.v.lumpCount = String(k);
    setLumpValues(k, ["", "", String(range.from), "", "keep"]);
    FH.lumpEdit = k; FH.lumpNew = k; FH.lumpUndo = null;
    dirty(); renderLumpSumTable(); updateLive();
    focusLump(`#fh-lumpLabel${k}`);
  }
  function editLump(k) {
    FH.lumpEdit = k; FH.lumpNew = 0; FH.lumpUndo = null;
    renderLumpSumTable();
    const el = $("lumpLabel" + k); if (el) { if (el.scrollIntoView) el.scrollIntoView({ block: "nearest" }); el.focus(); }
  }
  function dropLump(k) {                                                  // remove row k; the ones below move up
    const count = lumpCount();
    for (let index = k; index < count; index++) setLumpValues(index, lumpValues(index + 1));
    setLumpValues(count, ["", "", "", "", "keep"]);
    FH.v.lumpCount = String(count - 1);
  }
  function finishLump(k) {                                                // Done: check this row, then close the editor
    const row = FHE.lumpSumRows(FH.v).find(item => item.k === k), issues = row ? lumpIssues(k, row) : {};
    const need = [["lumpAmount", "Enter the lump sum amount."], ["lumpYear", "Choose the year the lump sum is received."]];
    if (!lumpSpent(k)) need.push(["lumpRate", "Enter the yearly income earned on the lump sum (0 if none)."]);
    for (const [part, message] of need) if (FHE.isBlank(FH.v[part + k]) && !issues[part]) issues[part] = message;
    let first = null;
    for (const part of LUMP_PARTS) { setErr(part + k, issues[part] || ""); if (issues[part] && !first) first = part + k; }
    if (first) { const el = $(first); if (el) el.focus(); return; }
    FH.lumpEdit = 0; FH.lumpNew = 0;
    dirty(); renderLumpSumTable(); updateLive();
    focusLump(`[data-fh-lump-edit="${k}"]`);
  }
  function cancelLump(k) { dropLump(k); FH.lumpEdit = 0; FH.lumpNew = 0; dirty(); renderLumpSumTable(); updateLive(); focusLump("#fh-lumpadd"); }
  function deleteLumpSum(k) {
    FH.lumpUndo = { k, vals: lumpValues(k), name: lumpName(k) };
    dropLump(k); FH.lumpEdit = 0; FH.lumpNew = 0;
    dirty(); renderLumpSumTable(); updateLive();
    focusLump("#fh-lumpundo");
  }
  function undoLumpDelete() {
    const u = FH.lumpUndo; if (!u) return;
    FH.lumpUndo = null;
    const count = lumpCount();
    for (let index = count; index >= u.k; index--) setLumpValues(index + 1, lumpValues(index));
    setLumpValues(u.k, u.vals);
    FH.v.lumpCount = String(count + 1);
    dirty(); renderLumpSumTable(); updateLive();
    focusLump(`[data-fh-lump-edit="${u.k}"]`);
  }

  function updateLive() {
    refreshLumpPeriod();
    if ($("inctbody")) renderIncomeTable();
    const ht = FHE.horizonText(FH.v), hm = /^(\d+) years?, age (\d+) to (\d+)$/.exec(ht);
    { const on = String(FH.v.preOn) === "1", t = $("earn-title"), fl = $("earn-fields"), cb = $("preon");
      if (t) t.textContent = earningTitle(FH.v);
      if (fl) fl.hidden = !on;
      if (cb) cb.checked = on; }
    { const pt = $("pt"); if (pt) pt.innerHTML = ptHTML(FH.v); }
    $("horizon").textContent = hm ? `${hm[1]} ${hm[1] === "1" ? "yr" : "yrs"} (Age ${hm[2]}–${hm[3]})` : ht;
    $("growth").textContent = FHE.currency(FHE.growthEngine(FH.v));
    {
      const n = kids(), M5 = typeof cr === "function" ? cr : FHE.currency;
      const total = fn => { let t = 0; for (let c = 1; c <= n; c++) t += fn(FH.v, c).present; return t; };
      const label = t => Number.isFinite(t) ? `Needs ${M5(t)} today` : "—";
      $("cbadge").textContent = label(total(FHE.collegeCost)); $("wbadge").textContent = label(total(FHE.weddingCost));
    }
    {
      const m = Number(FH.v.monthly), inc = (FHE.incomeSummary(FH.v).nowAnnual || 0) + (FHE.policyNow ? FHE.policyNow() : 0), M3 = typeof cr === "function" ? cr : FHE.currency, nb = $("net");
      if (FH.v.monthly === "" || !Number.isFinite(m)) nb.textContent = "—";
      else { const net = m - inc / 12; nb.textContent = net >= 0 ? `Net spend ${M3(net)}/mo` : `Net surplus ${M3(-net)}/mo`; }
    }
    {
      const cn = Number(FH.v.corpus), cp = FH.v.corpus !== "" && Number.isFinite(cn) && cn > 0 ? cn : null, n = kids();
      const ids = ["houseFund", "buffer"].concat(n >= 1 ? ["educationFund1", "weddingFund1"] : []).concat(n >= 2 ? ["educationFund2", "weddingFund2"] : []);
      const share = x => cp === null || x === "" || !Number.isFinite(Number(x)) ? "—" : (Math.round(Number(x) / cp * 1000) / 10) + "%";
      ["houseFund", "buffer", "educationFund1", "weddingFund1", "educationFund2", "weddingFund2"].forEach(i => { const el = $(i + "-pct"); if (el) el.textContent = share(FH.v[i]); });
      const g = FHE.growthEngine(FH.v); $("growth-pct").textContent = Number.isFinite(g) ? share(g) : "—";
      const used = ids.reduce((t, i) => t + (Number(FH.v[i]) || 0), 0), M2 = typeof cr === "function" ? cr : FHE.currency, ab = $("alloc");
      ab.textContent = cp === null ? "— Allocated" : `${Math.round(Math.max(100, used / cp * 100) * 10) / 10}% Allocated • ${M2(cp)}`;
      ab.classList.toggle("fh-over", cp !== null && used > cp);
    }
    const dh = $("defalloc-h"); if (dh) dh.textContent = allocHint();
    const year = new Date().getFullYear();
    for (let c = 1; c <= 2; c++) {
      const col = FHE.collegeCost(FH.v, c), wed = FHE.weddingCost(FH.v, c), wy = FHE.weddingYear(FH.v, c, year);
      $("cf" + c).textContent = FHE.currency(col.future);
      $("cp" + c).textContent = FHE.currency(col.present);
      $("wy" + c).textContent = wy === null ? "—" : String(wy);
      if ($("wa" + c)) $("wa" + c).textContent = wedAge(FH.v, c);
      const ew = eduWhen(FH.v, c, year); $("ey" + c).textContent = ew.year; $("ea" + c).textContent = ew.age;
      $("wf" + c).textContent = FHE.currency(wed.future);
      $("wp" + c).textContent = FHE.currency(wed.present);
    }
  }

  function fillKeyStats(p, r) {
    const set = (id, t) => { $(p + id).textContent = t; };
    if (!r.ok) { for (const id of ["needed", "available", "diff", "runout"]) set(id, "—"); return; }
    set("needed", FHE.currency(r.needed));
    set("available", FHE.currency(r.available));
    set("diff", gap(r.surplus));
    set("runout", r.runoutText);
  }

  function fillIncome(p) {
    const inc = FHE.incomeSummary(FH.v);
    $(p + "income-none").hidden = inc.has;
    $(p + "income-stats").hidden = !inc.has;
    if (inc.has) {
      $(p + "inc-amount").textContent = inc.amountText;
      $(p + "inc-years").textContent = inc.yearsText;
      $(p + "inc-growth").textContent = inc.growthText;
    }
    $(p + "inc-note").textContent = inc.note;
    $(p + "inc-note").hidden = !inc.note;
  }

  function fillLumpSumSummary(p) {
    const summary = FHE.lumpSumSummary(FH.v), { rows } = summary;
    $(p + "lump-none").hidden = rows.length > 0;
    $(p + "lump-stats").hidden = rows.length === 0;
    $(p + "lump-principal").textContent = FHE.currency(summary.principal);
    $(p + "lump-income").textContent = FHE.currency(summary.annualIncome);
    $(p + "lump-rows").innerHTML = rows.map(row => {
      const label = row.label || `Lump sum ${row.k}`;
      const annual = row.treatment === "spent" ? 0 : row.income;
      return `<li><span>${esc(label)}</span><small>${FHE.currency(Number.isFinite(row.amount) ? row.amount : 0)} \u00b7 ${row.year || "Year not set"} \u00b7 ${row.treatment === "spent" ? "Spent; no ongoing income" : `${FHE.currency(annual)} a year from ${row.year ? row.year + 1 : "the following year"}`}${row.complete && row.valid ? "" : " \u00b7 Incomplete or invalid"}</small></li>`;
    }).join("");
    const incomplete = rows.filter(row => !row.complete).length;
    $(p + "lump-note").textContent = incomplete ? `${incomplete} incomplete row${incomplete === 1 ? "" : "s"} are ignored in calculations.` : "";
    $(p + "lump-note").hidden = incomplete === 0;
  }

  function fillDetail(p) {
    const r = result();
    $(p + "status").textContent = r.ok ? "" : r.status;
    fillKeyStats(p, r);
    fillIncome(p);
    fillLumpSumSummary(p);
    $(p + "growth").textContent = FHE.currency(FHE.growthEngine(FH.v));
    const n = kids(), year = new Date().getFullYear();
    $(p + "wed-none").hidden = n > 0; $(p + "wed-stats").hidden = n === 0;
    $(p + "edu-none").hidden = n > 0; $(p + "edu-stats").hidden = n === 0;
    for (let c = 1; c <= 2; c++) {
      const wy = FHE.weddingYear(FH.v, c, year);
      $(p + "wy" + c).textContent = wy === null ? "—" : String(wy);
      if ($(p + "wa" + c)) $(p + "wa" + c).textContent = wedAge(FH.v, c);
      const ew = eduWhen(FH.v, c, year); $(p + "ey" + c).textContent = ew.year; $(p + "ea" + c).textContent = ew.age;
      $(p + "wf" + c).textContent = FHE.currency(FHE.weddingCost(FH.v, c).future);
    }
    if (!r.ok) { $(p + "rows").replaceChildren(); $(p + "explain").textContent = "Complete your inputs to see an estimate."; return; }
    $(p + "rows").replaceChildren(...r.rows.map(row => {
      const tr = document.createElement("tr");
      tr.setAttribute("role", "row");
      if (row.name === "TOTAL") tr.className = "fh-total";
      [["Purpose", row.name], ["Set aside", FHE.currency(row.setAside)],
       ["Needed today", FHE.currency(row.needed)], ["Surplus / (gap)", gap(row.setAside - row.needed)]]
        .forEach(([label, text], i) => {
          const td = document.createElement("td");
          td.dataset.label = label; td.textContent = text;
          if (i === 0) td.className = "fh-pn";
          tr.append(td);
        });
      return tr;
    }));
    $(p + "explain").textContent = r.explanation;
  }

  function renderSummarySection() {
    fillDetail("sm-");
    renderSummaryX();
    const b = $("sm-banner"), saved = FH.mode === "done";
    b.hidden = saved;
    b.textContent = saved ? "" : "These figures use your current entries. Finish the Plan steps to save them.";
  }

  /* ---------- Summary (v1.9.0 build 48): scorecard, 4 milestones, 3 deep-dive tabs, assumptions, action bar ----------
     Presentation only: every figure comes from FHE.calculate / schedule / collegeCost / weddingCost, nothing is recalculated here. */
  const SX_CSS = `
html body .sx .oi{border:1px solid var(--bd);border-radius:12px;padding:12px 14px;background:var(--card);color:var(--tx);font-size:14px}
html body .sx .oi-h{display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap;font-size:11px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--mu);margin-bottom:6px}
html body .sx .oi ul{list-style:none;margin:0;padding:0}
html body .sx .oi li{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:5px 0;border-top:1px solid var(--bd)}
html body .sx .oi li span{font-weight:600;min-width:0}html body .sx .oi li small{font-size:12px;color:var(--mu);text-align:right}
html body .sx .oi-n{margin:8px 0 0;font-size:12px;line-height:1.4;color:var(--mu)}html body .sx .oi-n b{color:var(--tx)}
html body .sx{display:flex;flex-direction:column;gap:12px;color:var(--tx);--sxg:#10b981;--sxr:#f43f5e;--sxa:#f59e0b}
html body .sx small{font-size:11px;line-height:1.3;color:var(--mu)}
html body .sx .sx-hero{border-radius:12px;padding:14px 16px;color:var(--on,#fff);background:linear-gradient(135deg,color-mix(in srgb,var(--rpc) 94%,#000),color-mix(in srgb,var(--rpc) 62%,#000))}
html body .sx .sx-ht{display:flex;align-items:center;gap:8px;margin-bottom:10px;min-height:36px}
html body .sx .sx-vd{font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;padding:3px 10px;border-radius:99px;color:#fff}
html body .sx .sx-ok .sx-vd{background:var(--sxg)}html body .sx .sx-mid .sx-vd{background:var(--sxa)}html body .sx .sx-bad .sx-vd{background:var(--sxr)}
html body .sx .sx-cov{font-size:12px;opacity:.88}
html body .sx .sx-big{display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:10px}
html body .sx .sx-big>div{min-width:0}
html body .sx .sx-big small{display:block;font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:inherit;opacity:.78;margin-bottom:2px}
html body .sx .sx-big b{display:block;font-size:20px;line-height:1.15;font-weight:800;overflow-wrap:anywhere}
html body .sx .sx-ok .sx-sur b{color:#6ee7b7}html body .sx .sx-mid .sx-sur b,html body .sx .sx-bad .sx-sur b{color:#fda4af}
html body .sx .sx-bar{height:6px;border-radius:99px;background:#ffffff38;margin-top:12px;overflow:hidden}
html body .sx .sx-bar i{display:block;height:100%;border-radius:99px;background:#fff}
html body .sx .sx-pills{display:grid;grid-template-columns:repeat(var(--np,3),1fr);gap:8px}
html body .sx .sx-pill{border:1px solid var(--bd);border-radius:12px;padding:8px 10px;background:var(--card);min-width:0}
html body .sx .sx-pill small{display:block;text-transform:uppercase;letter-spacing:.06em;font-size:11px}
html body .sx .sx-pill b{display:block;font-size:16px;font-weight:800;margin:1px 0;overflow-wrap:anywhere}
html body .sx .sx-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;border-radius:12px;background:color-mix(in srgb,var(--mu) 13%,var(--card))}
html body dialog.hf.fh .sx .sx-seg button,html body .rptv .sx .sx-seg button{min-height:42px;min-width:0;padding:6px 4px;border:0 !important;border-radius:8px;background:transparent !important;color:var(--mu) !important;font-size:12px;font-weight:700;line-height:1.2;box-shadow:none !important;transform:none;cursor:pointer}
html body dialog.hf.fh .sx .sx-seg button[aria-selected="true"],html body .rptv .sx .sx-seg button[aria-selected="true"]{background:var(--card) !important;color:var(--tx) !important;box-shadow:0 1px 4px #0004 !important}
html body .sx .sx-ph{display:flex;flex-direction:column;gap:2px}
html body .sx ul.sx-bl{list-style:none;margin:0;padding:0}
html body .sx .sx-b{padding:7px 0}
html body .sx .sx-bt{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:14px}
html body .sx .sx-bn{font-weight:600;min-width:0}
html body .sx .sx-bn small{display:block;font-weight:400}
html body .sx .sx-bv{white-space:nowrap;font-size:12px;color:var(--mu);text-align:right}
html body .sx .sx-bv b{color:var(--tx)}
html body .sx .sx-tr{height:6px;border-radius:99px;margin-top:5px;overflow:hidden;background:color-mix(in srgb,var(--mu) 18%,var(--card))}
html body .sx .sx-tr i{display:block;height:100%;border-radius:99px;background:var(--sxg)}
html body .sx .sx-bt .sx-tr{flex:0 0 76px;margin:0;align-self:center}html body .sx .sx-bt .sx-trx{flex:0 0 76px}html body .sx .sx-bt .sx-bn{flex:1 1 auto}
@media (max-width:640px){html body .sx .sx-bt .sx-tr,html body .sx .sx-bt .sx-trx{flex-basis:52px}}
html body .sx .sx-tr i.sx-lo{background:var(--sxr)}html body .sx .sx-tr i.sx-gr{background:var(--rpc)}
html body .sx h4{margin:4px 0 2px;font-size:14px;font-weight:800;display:flex;justify-content:space-between;gap:8px;align-items:baseline}
html body .sx h4 small{font-weight:400}
html body .sx .sx-tw{overflow-x:auto}
html body .sx table.sx-t{width:100%;min-width:0 !important;table-layout:auto;border-collapse:collapse;font-size:12px;border:0}
html body .sx table.sx-t th{font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:var(--rpc);font-weight:700;text-align:right;padding:6px;border:0;border-bottom:1px solid var(--rpc);background:color-mix(in srgb,var(--rpc) 14%,var(--card));white-space:nowrap}
html body .sx table.sx-t td{padding:7px 4px;text-align:right;border:0;background:none;white-space:nowrap;font-variant-numeric:tabular-nums}
html body .sx table.sx-t th:first-child,html body .sx table.sx-t td:first-child{text-align:left;white-space:normal !important;width:40%;min-width:0}
html body .sx table.sx-t td small{white-space:normal}
html body .sx table.sx-t td:first-child{font-weight:600}
html body .sx table.sx-t td:first-child small{display:block;font-weight:400}
html body .sx table.sx-t tbody tr:nth-child(even) td{background:color-mix(in srgb,var(--mu) 7%,var(--card))}
html body .sx table.sx-t td.sx-lo{color:var(--sxr);font-weight:700}html body .sx table.sx-t td.sx-hi{color:var(--sxg);font-weight:700}
html body .sx .sx-empty{margin:6px 0;font-size:14px;color:var(--mu)}
html body .sx .sx-as{display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px;padding:8px 12px;border-radius:8px;background:color-mix(in srgb,var(--mu) 9%,var(--card));font-size:12px;color:var(--mu)}
html body .sx .sx-as b{color:var(--tx)}
html body .sx .sx-links{margin-left:auto;display:flex;gap:14px;flex-wrap:wrap}
html body dialog.hf.fh .sx .sx-act,html body .rptv .sx .sx-act{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0}
html body dialog.hf.fh .sx .sx-btn,html body .rptv .sx .sx-btn{flex:1 1 190px;min-height:46px;padding:10px 16px;border:0 !important;border-radius:12px;background:var(--card) !important;color:var(--rpc) !important;font-size:14px;font-weight:800;line-height:1.2;cursor:pointer;text-decoration:none !important;box-shadow:inset 0 0 0 2px var(--rpc) !important}
html body dialog.hf.fh .sx .sx-btn-p,html body .rptv .sx .sx-btn-p{background:var(--rpc) !important;color:#fff !important}
html body dialog.hf.fh .sx .sx-btn:hover,html body .rptv .sx .sx-btn:hover{filter:brightness(.94)}
html body dialog.hf.fh .sx .sx-btn:focus-visible,html body .rptv .sx .sx-btn:focus-visible{outline:3px solid color-mix(in srgb,var(--rpc) 45%,transparent);outline-offset:2px}
html body dialog.hf.fh .sx .sx-lk,html body .rptv .sx .sx-lk{min-height:36px;padding:0 2px;border:0 !important;background:none !important;box-shadow:none !important;color:var(--rpc) !important;font-size:12px;font-weight:700;text-decoration:underline;cursor:pointer}
html body dialog.hf.fh .sx .sx-x,html body .rptv .sx .sx-x{margin-left:auto;width:34px;min-width:34px;height:34px;min-height:36px;padding:0;border:0 !important;border-radius:99px;background:#ffffff2e !important;color:var(--on,#fff) !important;font-size:16px;line-height:1;box-shadow:none !important;cursor:pointer}
html body .sx .sx-big b{white-space:nowrap}
html body .sx .sx-key{margin:0 0 2px;font-size:11px;color:var(--mu)}
@media (max-width:640px){html body .sx .sx-pills{grid-template-columns:repeat(var(--np,3),1fr);gap:5px}html body .sx .sx-pill{padding:8px 7px}html body .sx .sx-pill b{font-size:14px;overflow-wrap:anywhere}html body .sx .sx-pill small{font-size:11px;letter-spacing:.02em}html body .sx .sx-big b{font-size:16px}html body .sx .sx-big{gap:6px;grid-template-columns:1fr 1fr 1fr}html body .sx .sx-big small{font-size:11px;letter-spacing:.04em}html body .sx table.sx-t{font-size:12px}html body .sx table.sx-t td{padding:7px 3px}html body .sx table.sx-t th{padding:4px 3px 6px;font-size:11px;letter-spacing:.04em}}`;

  function sxParts(v, r, forFile) {
    const M0 = typeof cr === "function" ? cr : FHE.currency, X = FHE.currency, M = x => String(M0(x)).replace("\u20b9 ", "\u20b9");
    const year = new Date().getFullYear(), n = Number(v.children) === 1 || Number(v.children) === 2 ? Number(v.children) : 0;
    const age = Number(v.age), until = Number(v.until), years = until - age, runs = r.plan.runout !== null;
    const cover = r.needed > 0 ? r.available / r.needed * 100 : 100;
    const ok = cover >= 100, mid = cover >= 75, bw = Math.max(0, Math.min(100, cover));
    const vd = ok ? ["Fully funded", "sx-ok"] : mid ? ["Within reach", "sx-mid"] : ["Shortfall", "sx-bad"];
    const sgn = x => (x < 0 ? "\u2212" : "+") + M(Math.abs(x));
    const pill = (l, val, sub) => `<div class="sx-pill"><small>${l}</small><b>${esc(val)}</b><small>${esc(sub)}</small></div>`;

    const hero = `<section class="sx-hero ${vd[1]}" aria-label="Retirement health scorecard"${forFile ? "" : ' data-fh-hero="1" role="button" tabindex="0" aria-label="Retirement health scorecard. Tap to tweak inputs"'}>${forFile ? `<div class="sx-ht"><span class="sx-vd">${vd[0]}</span></div>` : ""}
<div class="sx-big"><div><small>Required</small><b>${M(r.needed)}</b></div><div class="sx-sur"><small>${r.surplus >= 0 ? "Surplus" : "Shortfall"}</small><b>${sgn(r.surplus)}</b></div><div><small>Current corpus</small><b>${M(r.available)}</b></div></div>
<div class="sx-bar" role="progressbar" aria-label="Funding coverage" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${bw.toFixed(0)}"><i style="width:${bw}%"></i></div></section>`;

    const hasRet = !FHE.isBlank(v.retire);
    let earnPill = "", np = 3;
    try { const e = FHE.earningSummary(v); if (e.on) { np = 4; earnPill = pill("Earnings a year", M(e.earn), `${e.years} yr${e.years === 1 ? "" : "s"} = ${M(e.total)}`); } } catch (x) { /* no earning phase */ }
    const pills = `<div class="sx-pills" style="--np:${np}">` + pill("Retire age", hasRet ? String(v.retire) : "\u2014", hasRet ? "planned" : "not set") +
      pill("Monthly need", M(Number(v.monthly)), "today's prices") +
      pill("Lasts until", runs ? `Age ${r.plan.runout}` : `Age ${until}+`, runs ? "then a shortfall" : "stays positive") + earnPill + `</div>`;

    // Corpus buckets: thin tracks, share of corpus + exact rupees
    const rows = r.rows.filter(x => x.name !== "TOTAL");
    const buckets = `<p class="sx-key">Bar = share of your corpus \u00b7 green is fully funded, red needs more.</p><ul class="sx-bl" aria-label="Corpus buckets">` + rows.map(x => {
      if (x.credit) return `<li class="sx-b"><div class="sx-bt"><span class="sx-trx" aria-hidden="true"></span><span class="sx-bn">${esc(x.name)}<small>Earnings and their savings fund lower the money needed today by ${M(-x.needed)}</small></span><span class="sx-bv"><b>\u2212${M(-x.needed)}</b></span></div></li>`;
      const pct = r.available > 0 ? x.setAside / r.available * 100 : 0, grow = x.needed === 0, low = !grow && x.setAside < x.needed - 0.5;
      const tk = `<div class="sx-tr" role="progressbar" aria-label="${esc(x.name)} share of corpus" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.max(0, Math.min(100, pct)).toFixed(1)}"><i class="${grow ? "sx-gr" : low ? "sx-lo" : ""}" style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
      return `<li class="sx-b"><div class="sx-bt">${tk}<span class="sx-bn">${esc(x.name)}${grow ? "" : `<small>Needs ${M(x.needed)} today</small>`}</span><span class="sx-bv"><b>${pct.toFixed(1)}%</b> \u00b7 ${X(x.setAside)}</span></div></li>`;
    }).join("") + (() => {     // build 124: total of all buckets (what the corpus holds, and what the plan needs today)
      const tl = r.available < r.needed - 0.5, tk = `<div class="sx-tr" role="progressbar" aria-label="Total corpus" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i class="${tl ? "sx-lo" : ""}" style="width:100%"></i></div>`;
      return `<li class="sx-b sx-tot"><div class="sx-bt">${tk}<span class="sx-bn">Total<small>Needs ${M(r.needed)} today</small></span><span class="sx-bv"><b>100%</b> \u00b7 ${X(r.available)}</span></div></li>`;
    })() + `</ul>` + (forFile ? "" : `<p class="sx-howp"><button type="button" class="sx-lnk" data-fh-how="1">How is this calculated? <span aria-hidden="true">\u2192</span></button></p>`);

    // Children goals: borderless micro-tables, inflation-adjusted
    let kidsH = "";
    if (!n) kidsH = `<p class="sx-empty">No children included, so no education or wedding goals are planned.</p>`;
    for (let c = 1; c <= n; c++) {
      const col = FHE.collegeCost(v, c), wed = FHE.weddingCost(v, c), ew = eduWhen(v, c, year), wy = FHE.weddingYear(v, c, year);
      const fy = Number(v["feeYears" + c]), todayEdu = Number(v["annualFee" + c]) * fy, edF = Number(v["educationFund" + c]), wdF = Number(v["weddingFund" + c]);
      const cls = (set, need) => set >= need - 0.5 ? "sx-hi" : "sx-lo";
      const wAge = FHE.weddingAgeOf(v, c), sub = (FHE.isBlank(v["childAge" + c]) ? `${Number(v["stage" + c]) > 0 ? "College year " + v["stage" + c] : "Class " + v["classToday" + c]}` : `Age ${v["childAge" + c]} \u00b7 ${Number(v["stage" + c]) > 0 ? "College year " + v["stage" + c] : "Class " + v["classToday" + c]}`) + (wAge === null ? "" : ` \u00b7 Wedding at ${wAge}`);
      kidsH += `<h4>Child ${c}<small>${esc(sub)}</small></h4><div class="sx-tw"><table class="sx-t"><thead><tr><th scope="col">Goal</th><th scope="col">Inflated</th><th scope="col">Need now</th><th scope="col">Set aside</th></tr></thead><tbody>
<tr><td>Education<small>${fy === 0 ? "No fee years left" : `${M(todayEdu)} today</small><small>${fy} yr${fy === 1 ? "" : "s"} \u00b7 till ${esc(ew.year)}`}</small></td><td title="${X(col.future)}">${M(col.future)}</td><td title="${X(col.present)}">${M(col.present)}</td><td class="${cls(edF, col.present)}" title="${X(edF)}">${M(edF)}</td></tr>
<tr><td>Wedding<small>${M(Number(v["weddingCost" + c]))} today</small>${wy === null ? "" : `<small>in ${wy}${wAge === null ? "" : ` \u00b7 age ${wAge}`}</small>`}</td><td title="${X(wed.future)}">${M(wed.future)}</td><td title="${X(wed.present)}">${M(wed.present)}</td><td class="${cls(wdF, wed.present)}" title="${X(wdF)}">${M(wdF)}</td></tr></tbody></table></div>`;
    }

    // Monthly cash flow: spending stages + other monthly money
    let cash = "";
    try {
      const sch = FHE.schedule(v, until), mo = x => M(x / 12), reduceAge = Number(v.reduceAge), cut = Number(v.reducePercent);
      const st = [["Today", age, Number(v.monthly), String(year)]];
      if (sch[1]) st.push(["Year 1", age + 1, sch[1].house / 12, String(year + 1)]);
      const k = reduceAge + 1 - age;
      if (cut > 0 && k > 1 && k < years && sch[k]) st.push([`After age ${reduceAge}`, age + k, sch[k].house / 12, `spending drops ${cut}%`]);
      if (years > 1 && sch[years]) st.push(["Final year", until, sch[years].house / 12, String(year + years)]);
      const pol = (() => { try { return FHE.policyNow(); } catch (e) { return 0; } })(), inc = (Number(v.income) || 0) + pol, resv = Number(v.buffer) * Number(v.bufferRoi) / 100 / 12, net = Number(v.monthly) - inc / 12;
      cash = `<div class="sx-tw"><table class="sx-t"><thead><tr><th scope="col">Spending stage</th><th scope="col">Age</th><th scope="col">Per month</th></tr></thead><tbody>` +
        st.map(x => `<tr><td>${esc(x[0])}<small>${esc(x[3])}</small></td><td>${x[1]}</td><td title="${X(x[2])}">${M(x[2])}</td></tr>`).join("") +
        `</tbody></table></div><div class="sx-tw"><table class="sx-t"><thead><tr><th scope="col">Other monthly money</th><th scope="col">Per month</th></tr></thead><tbody>` +
        `<tr><td>Other income<small>today's prices</small></td><td>${(Number(v.income) || 0) > 0 ? mo(Number(v.income) || 0) : "None"}</td></tr>` +
        (pol > 0 ? `<tr><td>Policy payouts<small>due next year, fixed rupees</small></td><td>${mo(pol)}</td></tr>` : "") +
        `<tr><td>Emergency-reserve interest<small>at ${Number(v.bufferRoi)}% a year</small></td><td>${mo(Number(v.buffer) * Number(v.bufferRoi) / 100)}</td></tr>` +
        `<tr><td>${net >= 0 ? "Net spend" : "Net surplus"}<small>spending minus other income</small></td><td class="${net >= 0 ? "" : "sx-hi"}">${M(Math.abs(net))}</td></tr></tbody></table></div>`;
      void resv;
    } catch (e) { cash = `<p class="sx-empty">Cash flow is not available for these inputs.</p>`; }

    const pc = x => `${Number(x)}%`;
    const foot = `<div class="sx-as"><span>Inflation <b>${pc(v.houseInflation)}</b></span><span>Edu infl <b>${pc(v.educationInflation)}</b></span>${n ? `<span>Wedding infl <b>${pc(v.weddingInflation)}</b></span>` : ""}${(() => { try { const e = FHE.earningSummary(v); return e.on ? `<span>Return on savings <b>${pc(e.roi)}</b></span>` : ""; } catch (x) { return ""; } })()}<span>Return <b>${pc(v.roi)}</b></span></div>`;
    const sv0 = savedState(), added = !!(sv0 && sv0.rep);
    const actions = forFile ? "" : `<div class="sx-act" role="group" aria-label="Report actions"><button type="button" id="fh-sx-dl" class="sx-btn sx-btn-p">Download Report</button>` +
      `<button type="button" id="fh-sx-add" class="sx-btn"${added ? ' aria-pressed="true"' : ""}>${added ? "\u2713 Added to Planner" : "Add to Planner"}</button></div>`;
    // Other income: the streams entered, and what they save in "money needed today" (needed with them vs without them)
    let oi = "";
    try {
      const st = FHE.incomeStreams(v), sp = x => esc(String(M(x)));
      const rows = st.map(q => `<li><span>${esc(q.name ? q.name : st.length > 1 ? "Income source " + q.k : "Other income")}</span><small>${sp(q.amount)} a year \u00b7 ${q.fromY === q.toY ? q.fromY : q.fromY + "\u2013" + q.toY}${q.g ? " \u00b7 +" + +(q.g * 100).toFixed(2) + "% a year" : ""}</small></li>`).join("");
      let note, head;
      if (st.length) {
        const w = FHE.calculate(Object.assign({}, v, { incomeOn: "0" })), save = w.ok ? w.needed - r.needed : 0, tot = st.reduce((t, q) => t + q.amount, 0);
        head = `${sp(tot)} a year today${st.length > 1 ? " \u00b7 " + st.length + " sources" : ""}`;
        note = save > 0.5 ? `Cuts the money needed today by ${sp(save)} (${sp(w.needed)} \u2192 ${sp(r.needed)}), so your corpus goes further.` : "No effect yet: this income falls outside the plan years.";
      } else {
        head = "None added";
        note = "Rent, pension or part-time income would lower the money needed today, so the same corpus goes further.";
      }
      oi = `<section class="oi" aria-label="Other income"><div class="oi-h"><span>Other income</span><span>${head}</span></div>${rows ? `<ul>${rows}</ul>` : ""}<p class="oi-n"><b>Impact:</b> ${note}</p></section>`;
    } catch (e) { oi = ""; }
    const allLumpSums = FHE.lumpSumRows(v);
    if (allLumpSums.length) {
      const valid = allLumpSums.filter(q => q.valid), sp = x => esc(String(M(x)));
      const li = allLumpSums.map(q => `<li><span>${esc(q.label || `Lump sum ${q.k}`)}</span><small>${q.complete && Number.isFinite(q.amount) ? sp(q.amount) : "Incomplete"} \u00b7 ${q.year || "Year not set"}${q.treatment === "spent" ? " \u00b7 spent" : ` \u00b7 ${sp(q.income)} a year from ${q.year ? q.year + 1 : "the following year"}`}${q.valid ? "" : " \u00b7 ignored until valid"}</small></li>`).join("");
      const without = FHE.calculate(Object.assign({}, v, { lumpCount: "0" }));
      const save = without.ok && r.ok !== false ? without.needed - r.needed : 0;
      const principal = valid.reduce((total, q) => total + q.amount, 0), annual = valid.reduce((total, q) => total + q.income, 0);
      const note = save > 0.5
        ? `Receipts and their ongoing income reduce the money needed today by ${sp(save)} (${sp(without.needed)} \u2192 ${sp(r.needed)}).`
        : valid.length ? "No net effect on the estimate yet." : "Incomplete or invalid rows are ignored in calculations.";
      oi += `<section class="oi" aria-label="Lump sums"><div class="oi-h"><span>Lump sums</span><span>${sp(principal)} principal \u00b7 ${sp(annual)} yearly income</span></div><ul>${li}</ul><p class="oi-n"><b>Impact:</b> ${note}</p></section>`;
    }
    // Policy payouts (Holdings > Policy Payouts): fixed-rupee income the planner already counts, listed with what it saves
    try {
      const ps = FHE.policyStreams(), sp = x => esc(String(M(x)));
      if (ps.length) {
        const sum = q => Object.keys(q.byYear || {}).reduce((t, y) => t + q.byYear[y], 0);
        const li = ps.map(q => `<li><span>${esc(String(q.name || "Policy").replace(/^Policy: /, ""))}</span><small>${sp(sum(q))} to receive \u00b7 ${q.fromY === q.toY ? q.fromY : q.fromY + "\u2013" + q.toY}</small></li>`).join("");
        const w = FHE.withoutPolicy(() => FHE.calculate(v)), save = w.ok && r.ok !== false ? w.needed - r.needed : 0, tot = ps.reduce((t, q) => t + sum(q), 0), y0 = Math.min(...ps.map(q => q.fromY)), y1 = Math.max(...ps.map(q => q.toY)), span = y0 === y1 ? y0 : y0 + "\u2013" + y1;
        const note = save > 0.5 ? `Not part of your corpus until you receive it. Each payout is counted as income in the year it arrives, which cuts the money needed today by ${sp(save)} (${sp(w.needed)} \u2192 ${sp(r.needed)}). Fixed rupees, not inflated.` : "No effect yet: these payouts fall outside the plan years.";
        oi += `<section class="oi" aria-label="Policy payouts"><div class="oi-h"><span>Policy payouts</span><span>${sp(tot)} still to receive \u00b7 ${span}${ps.length > 1 ? " \u00b7 " + ps.length + " policies" : ""}</span></div><ul>${li}</ul><p class="oi-n"><b>Impact:</b> ${note}</p></section>`;
      }
    } catch (e) { }
    // Policies linked to this client that have nothing to pay out yet (e.g. premium-only term plans): still show them, so the link is visible
    try {
      const VP = window.VRPolicy;
      if (VP && typeof VP.linkedPolicies === "function" && !FHE.policyStreams().length) {
        const linked = VP.linkedPolicies("retirement");
        if (linked.length) {
          const li = linked.map(p => { const m = VP.maturity(p), pr = VP.premTotals(p);
            return `<li><span>${esc(p.name || "Policy")}</span><small>${pr.count ? esc(String(M(pr.total))) + " premiums" : "No premium plan"}${m && m.date ? " \u00b7 matures " + esc(VP.fmtDate(m.date)) : ""} \u00b7 no payouts to receive</small></li>`; }).join("");
          oi += `<section class="oi" aria-label="Policies"><div class="oi-h"><span>Policies</span><span>${linked.length} linked</span></div><ul>${li}</ul><p class="oi-n"><b>Impact:</b> No payout or maturity amount is entered for these policies, so they do not change the money needed today. Premiums stay in the Policies section.</p></section>`;
        }
      }
    } catch (e) { }
    return { hero, actions, pills, pt: ptHTML(v, true), oi, buckets, kids: kidsH, cash, foot, vd };
  }

  /* The Summary view as markup. The pop-up and the Reports tab both call this, so the two are identical. */
  function summaryMarkup(v, r, tab, noActions) {
    const P = sxParts(v, r, false);
    tab = ["buckets", "kids", "cash"].includes(tab) ? tab : "buckets";
    const tabs = [["buckets", "Corpus Buckets"], ["kids", "Children Goals"], ["cash", "Monthly Cashflow"]];
    const html = `<div class="sx"><div class="sx-l">${P.hero}${noActions ? "" : P.actions}${P.pills}${P.pt}${P.oi}</div><div class="sx-r">
<div class="sx-seg" role="tablist" aria-label="Summary details">${tabs.map(t => `<button type="button" role="tab" id="fh-sxt-${t[0]}" data-fh-sx="${t[0]}" aria-selected="${t[0] === tab}" aria-controls="fh-sxp" tabindex="${t[0] === tab ? 0 : -1}">${t[1]}</button>`).join("")}</div>
<div id="fh-sxp" role="tabpanel" aria-labelledby="fh-sxt-${tab}">${P[tab]}</div>${P.foot}</div></div>`;
    return { html, vd: P.vd };
  }

  function renderSummaryX() {
    const host = $("sx");
    if (!host) return;
    ensureSxCss();
    const r = result();
    if (!r.ok) { host.innerHTML = `<p class="fh-lede">${esc(r.status || "Complete your inputs to see an estimate.")}</p>`; updatePill(null); return; }
    const M = summaryMarkup(FH.v, r, FH.smTab, true);
    updatePill(M.vd);
    host.innerHTML = typeof tr === "function" ? tr(M.html, 1) : M.html;
    hdrActs();
  }

  /* Download Report shows on the Summary and Milestones views; Add to Planner on the Summary view only. Both sit in the pop-up header, left of Edit Plan */
  function hdrActs() {
    const dl = $("sx-dl"), ad = $("sx-add"); if (!dl || !ad) return;
    const ok = result().ok, show = FH.sec === "summary" && ok, showDl = (FH.sec === "summary" || FH.sec === "milestones") && ok, sv = savedState(), added = !!(sv && sv.rep), T = t => (typeof tr === "function" ? tr(t, 1) : t);
    dl.hidden = !showDl; ad.hidden = !show;
    ad.textContent = T(added ? "\u2713 Added to Planner" : "Add to Planner");
    if (added) ad.setAttribute("aria-pressed", "true"); else ad.removeAttribute("aria-pressed");
  }

  /* ---------- Reports tab (top navigation): the Summary view, moved there by "Add to Report page" ----------
     It is rendered from the saved plan with the same markup as the pop-up (summaryMarkup), so nothing is changed or left out. */
  const RPT = { tab: null };
  window.fhHasReport = () => { const sv = savedState(); return !!(sv && sv.rep); };
  const rptIds = h => h.replace(/fh-sxt-/g, "rpt-sxt-").replace(/id="fh-sxp"/g, 'id="rpt-sxp"').replace(/aria-controls="fh-sxp"/g, 'aria-controls="rpt-sxp"').replace(/id="fh-sx-dl"/g, 'id="rpt-sx-dl"').replace(/id="fh-sx-add"/g, 'id="rpt-sx-add"');
    function rp2Welcome() {
    return window.vrWelcome(window.VRW_RET);
  }
  function rptInner() {
    const sv = savedState();
    if (!sv) return rp2Welcome();
    if (FHE.validateAll(sv.v).length) return `<p class="fh-lede">The saved plan is incomplete. Open Edit Inputs and finish the steps.</p>`;
    if (RPT.tab === null) RPT.tab = FH.smTab;
    // already on the Retirement Planner page, so there is no "Add to Planner" here (it stays in the Summary pop-up header)
    // already on the Retirement Planner page: the score card does not open the pop-up and there are no Download Report / Add to Planner buttons here (both stay in the Summary pop-up header)
    return rptIds(summaryMarkup(sv.v, FHE.calculate(sv.v), RPT.tab).html
      .replace(/<div class="sx-act"[^>]*>[\s\S]*?<\/div>/, "")
      .replace(/ data-fh-hero="1" role="button" tabindex="0"/, ""));
  }
  window.fhReportTab = function () { ensureSxCss(); return `<div class="rptv" id="rptv">${rptInner()}</div>`; };
  function rptRefresh() { const h = document.getElementById("rptv"); if (h) h.innerHTML = simTr(rptInner()); }
  document.addEventListener("click", e => {
    const host = e.target.closest && e.target.closest("#rptv");
    if (!host) return;
    const t = e.target.closest("[data-fh-sx]");
    if (t) { RPT.tab = t.dataset.fhSx; rptRefresh(); const n = document.querySelector('#rptv [data-fh-sx="' + RPT.tab + '"]'); if (n) n.focus({ preventScroll: true }); return; }
    if (e.target.closest("[data-fh-hero]")) { fhOpen("status"); return; }
    if (e.target.closest("#rpt-sx-dl")) { syncFromState(); downloadReport("summary"); return; }
    if (e.target.closest("#rpt-sx-add")) {
      const say = m => { if (typeof toast === "function") { try { toast(m); } catch (x) { /* cosmetic */ } } };
      const sv = savedState();
      if (sv && sv.rep) { say("This report is already on the Reports tab"); return; }
      try { if (sv) { sv.rep = 1; if (typeof save === "function") save(); } if (typeof render === "function") render(); say("Added to the Retirement Planner"); } catch (x) { /* cosmetic */ }
    }
  });
  document.addEventListener("focusout", e => {
    const lumpId = e.target.dataset && e.target.dataset.fhLump;
    if (lumpId && lumpId.startsWith("lumpAmount")) {
      const k = lumpId.slice("lumpAmount".length), input = $("lumpAmount" + k);
      if (input) input.value = indianAmount(FH.v[lumpId]);
    }
  });
  document.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("#rptv [data-fh-hero]")) { e.preventDefault(); fhOpen("status"); }
  });

  /* Planning period strip styles, copied for the downloaded report (the page itself gets them from the app stylesheet) */
  const PT_CSS = `
html body .pt{border:1px solid var(--bd);border-radius:12px;padding:12px 14px;background:var(--card);color:var(--tx);margin:6px 0 10px;font-size:14px}
html body .pt-h{display:flex;justify-content:space-between;gap:8px;align-items:baseline;font-size:11px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--mu);margin-bottom:8px}
html body .pt-bar{position:relative;display:flex;gap:3px}
html body .pt-seg{min-width:92px;display:flex;flex-direction:column;gap:2px}
html body .pt-seg i{display:block;height:8px;border-radius:99px;background:var(--rpc,var(--ac,#14392b))}
html body .pt-seg.pt-e i{background:#10b981}
html body .pt-seg b{font-size:14px;font-weight:800}
html body .pt-seg small,html body .pt .pt-g small{font-size:11px;color:var(--mu);line-height:1.3}
html body .pt-ar{font-size:11px;font-weight:700;color:var(--mu)}
html body .pt-end{position:absolute;right:0;top:0;background:var(--card);padding-left:4px}
html body .pt-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px;margin-top:10px}
html body .pt-g>div{min-width:0;border-top:1px solid var(--bd);padding-top:6px}
html body .pt-g b{display:block;font-size:14px;font-weight:800;overflow-wrap:anywhere}
html body .pt-g small:first-child{text-transform:uppercase;letter-spacing:.05em;font-size:11px}
html body .pt-n{margin:8px 0 0;font-size:12px;line-height:1.45;color:var(--mu)}
`;
  /* The downloaded files are standalone, so they take the accent of the colour theme chosen in Settings > Appearance (the light-mode accent, so they print well) */
  function reportAccent() {
    try { const a = String(getComputedStyle(document.body).getPropertyValue("--acl") || "").trim(); if (/^#[0-9a-f]{3,8}$/i.test(a)) return a; } catch (e) { /* use the default */ }
    return "#1e3a5f";
  }
  /* Download Report: a clean standalone HTML file (opens anywhere, prints to PDF). */
  function reportDocument() {
    const r = result();
    if (!r.ok) return null;
    const who = (typeof fhpList === "function" ? (fhpList().find(p => p.active) || {}).name : "") || "";
    const P = sxParts(FH.v, r, true), when = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    const sec = (t, h) => `<h3>${t}</h3>${h}`;
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vriddhi \u00b7 Retirement plan summary${who ? " \u00b7 " + esc(who) : ""}</title><style>
:root{--card:#fff;--bd:#e2e8f0;--mu:#64748b;--tx:#0f172a;--rpc:${reportAccent()};--on:#fff}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;padding:24px 16px;background:#f1f5f9;font:14px/1.45 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--tx)}
main{max-width:1060px;margin:0 auto;background:#fff;border-radius:12px;padding:20px}
.rp-h{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:12px}
h1{margin:0 0 2px;font-size:20px}p.d{margin:0;color:var(--mu);font-size:12px}h3{margin:18px 0 6px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--mu)}
.rp-pr{flex:none;min-height:38px;padding:0 16px;border:1.5px solid var(--bd);border-radius:99px;background:#fff;color:var(--tx);font-weight:700;font-size:14px;font-family:inherit;cursor:pointer}
.rp-top{display:flex;flex-wrap:wrap;gap:18px;align-items:flex-start}/* two columns when there is room (screen, A4 landscape), stacked when there is not (phone, A4 portrait): no media queries, so print and screen agree */
.rp-l,.rp-r{display:flex;flex-direction:column;gap:12px;min-width:0}.rp-l{flex:5 1 380px}.rp-r{flex:7 1 460px}.rp-r h3{margin-top:0}
${SX_CSS}
${PT_CSS}
html body .sx .sx-tw{overflow-x:auto}
html body .sx .sx-hero{padding:12px 14px}html body .sx .sx-big{gap:8px}html body .sx .sx-big b{font-size:20px}
@page{size:A4 landscape;margin:10mm}
@media print{
body{background:#fff;padding:0;font-size:12px}main{max-width:none;padding:0;border-radius:0}.rp-pr{display:none}
.rp-top{gap:14px}
html body .sx .sx-tw{overflow:visible}
html body .sx table.sx-t{font-size:11px;table-layout:auto}html body .sx table.sx-t th,html body .sx table.sx-t td{padding-left:3px;padding-right:3px}
html body .sx table.sx-t th{white-space:normal}html body .sx table.sx-t td:not(:first-child){white-space:nowrap}
thead{display:table-header-group}tr,.sx-b,.sx-hero,.sx-pill,.pt,.sx-as,.sx-tl li{break-inside:avoid;page-break-inside:avoid}
h3,h4{break-after:avoid;page-break-after:avoid}
}
</style></head><body><main><div class="rp-h"><div><h1>Retirement plan summary${who ? " for " + esc(who) : ""}</h1><p class="d">Vriddhi \u00b7 ${esc(when)} \u00b7 Estimates only, not financial advice. Returns and inflation rates are assumptions, not guarantees.</p></div><button type="button" class="rp-pr" onclick="window.print()">Print / Save as PDF</button></div>
<div class="sx"><div class="rp-top"><div class="rp-l">${P.hero}${P.pills}${P.pt}${P.oi}</div><div class="rp-r">${sec("Corpus buckets", P.buckets)}${P.foot}</div></div>${sec("Children goals", P.kids)}${sec("Monthly cashflow", P.cash)}</div></main></body></html>`;
  }

  /* Milestones report: the Milestones page (Goals + Timeline) as a standalone file that prints to PDF. */
  const MS_DOC_CSS = `
html body .sx{flex-direction:row;flex-wrap:wrap;gap:18px;align-items:flex-start}
html body .sx .sx-l,html body .sx .sx-r{display:flex;flex-direction:column;gap:10px;min-width:0}html body .sx .sx-l{flex:4 1 300px}html body .sx .sx-r{flex:8 1 460px}
html body .sx ol.sx-tl{list-style:none;margin:6px 0 0;padding:0;column-count:2;column-gap:22px}
html body .sx ol.sx-tl li{position:relative;break-inside:avoid;page-break-inside:avoid;border-left:2px solid var(--bd);margin-left:6px;padding:0 0 12px 14px;display:flex;flex-direction:column;gap:1px;font-size:14px}
html body .sx ol.sx-tl li::before{content:"";position:absolute;left:-7px;top:4px;width:10px;height:10px;border-radius:99px;background:var(--rpc);box-shadow:0 0 0 3px #fff}
html body .sx ol.sx-tl li.sx-tlb::before{background:var(--sxr)}
html body .sx ol.sx-tl li b{font-weight:800}
html body .sx ol.sx-tl li.ms-sep{border-left:0;margin-left:0;padding:8px 0 2px;font-size:11px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--mu)}
html body .sx ol.sx-tl li.ms-sep::before{display:none}html body .sx ol.sx-tl li.ms-sep.ms-e{color:#0f7a4e}
html body .sx-tl small b{color:var(--tx)}
html body .ms-chip{display:inline-block;font-style:normal;font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;padding:1px 7px;border-radius:99px;margin-left:6px;color:#fff;background:var(--rpc)}
html body .ms-chip.ms-e{background:#10b981}
@media (max-width:640px){html body .sx ol.sx-tl{column-count:1}}
`;
  function milestonesDocument() {
    const r = result();
    if (!r.ok) return null;
    const who = (typeof fhpList === "function" ? (fhpList().find(p => p.active) || {}).name : "") || "";
    const v = FH.v, when = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    const bits = [`Age ${esc(v.age)}`]; if (!FHE.isBlank(v.retire)) bits.push(`retiring at ${esc(v.retire)}`); if (!FHE.isBlank(v.until)) bits.push(`planned to ${esc(v.until)}`);
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vriddhi \u00b7 Retirement milestones${who ? " \u00b7 " + esc(who) : ""}</title><style>
:root{--card:#fff;--bd:#e2e8f0;--mu:#64748b;--tx:#0f172a;--rpc:${reportAccent()};--on:#fff}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;padding:24px 16px;background:#f1f5f9;font:14px/1.45 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--tx)}
main{max-width:1060px;margin:0 auto;background:#fff;border-radius:12px;padding:20px}
.rp-h{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:12px}
h1{margin:0 0 2px;font-size:20px}p.d{margin:0;color:var(--mu);font-size:12px}
.rp-pr{flex:none;min-height:38px;padding:0 16px;border:1.5px solid var(--bd);border-radius:99px;background:#fff;color:var(--tx);font-weight:700;font-size:14px;font-family:inherit;cursor:pointer}
${SX_CSS}
${MS_DOC_CSS}
@page{size:A4 landscape;margin:10mm}
@media print{
body{background:#fff;padding:0;font-size:12px}main{max-width:none;padding:0;border-radius:0}.rp-pr{display:none}
.sx-b,.sx-tl li{break-inside:avoid;page-break-inside:avoid}
h3,h4{break-after:avoid;page-break-after:avoid}
}
</style></head><body><main><div class="rp-h"><div><h1>Retirement milestones${who ? " for " + esc(who) : ""}</h1><p class="d">${bits.join(" \u00b7 ")} \u00b7 Vriddhi \u00b7 ${esc(when)} \u00b7 Estimates only, not financial advice.</p></div><button type="button" class="rp-pr" onclick="window.print()">Print / Save as PDF</button></div>
${msMarkup(v, r)}</main></body></html>`;
  }

  /* kind: "summary" (default) saves the Summary report; "milestones" saves the Milestones report */
  async function downloadReport(kind) {
    const say = m => { if (typeof toast === "function") { try { toast(m); } catch (e) { /* cosmetic */ } } };
    const ms = kind === "milestones";
    const doc = ms ? milestonesDocument() : reportDocument();
    if (!doc) { say("Complete your plan inputs first"); return; }
    const who = (typeof fhpList === "function" ? (fhpList().find(p => p.active) || {}).name : "") || "";
    const slug = String(who).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);
    const name = (ms ? "Vriddhi-Milestones-Report-" : "Vriddhi-Retirement-Report-") + (slug ? slug + "-" : "") + new Date().toISOString().slice(0, 10) + ".html";
    const done = ms ? "Milestones report" : "Report";
    try {
      const dl = window.claude && typeof window.claude.use === "function" ? await window.claude.use("downloads") : null;
      if (dl) { await dl.save({ filename: name, data: doc }); say(done + " saved"); return; }
    } catch (e) {
      if (e && e.code === "declined") return;
      if (e && e.code === "rate_limited") { say("Please wait a moment and try again"); return; }
    }
    try {
      const url = URL.createObjectURL(new Blob([doc], { type: "text/html" })), a = document.createElement("a");
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000); say(done + " downloaded");
    } catch (e) { say("Download is not available here"); }
  }

  function updatePill(vd) {
    const el = $("pill");
    if (!el) return;
    if (!vd) { const r = result(); if (r.ok) { const c = r.needed > 0 ? r.available / r.needed * 100 : 100; vd = c >= 100 ? ["", "sx-ok"] : c >= 75 ? ["", "sx-mid"] : ["", "sx-bad"]; } }
    el.hidden = !vd;
    if (!vd) return;
    el.className = "fh-pill " + vd[1];
    el.textContent = vd[1] === "sx-ok" ? "On Track" : vd[1] === "sx-mid" ? "Within Reach" : "Off Track";
  }

  /* Plan events in date order (college start / end, weddings, spending drop, retirement, last year). Shared by Milestones and the planner page. */
  function planEvents(v) {
    const year = new Date().getFullYear(), age = Number(v.age);
    let ev = [];
    try {
      ev = FHE.horizonReport(v).filter(x => x.what && x.what !== "Regular year").map(x => {
        const parts = x.what.split(" \u00b7 ").filter(t => !/^(Earning year \d+ of \d+|Retires at \d+|Savings fund moves into the corpus)$/.test(t)).map(t => {                     // college runs one line per year: keep only its first and last year
          const m = /^Child (\d) college \(year (\d+) of (\d+)\)$/.exec(t);
          if (!m) return t;
          const k = Number(m[2]), N = Number(m[3]);
          return N === 1 ? `Child ${m[1]} college (1 year)` : k === 1 ? `Child ${m[1]} college starts (${N} years)` : k === N ? `Child ${m[1]} college ends` : null;
        }).filter(Boolean);
        return { year: x.year, age: x.age, what: parts.join(" \u00b7 "), bal: x.end, st: x.status, phase: x.phase };
      }).filter(x => x.what);
    } catch (e) { ev = []; }
    if (!FHE.isBlank(v.retire) && Number(v.retire) >= age) {
      let hr = null; try { hr = FHE.horizonReport(v).filter(x => !x.today && x.age === Number(v.retire))[0] || null; } catch (e) { hr = null; }
      ev.push({ year: year + Number(v.retire) - age, age: Number(v.retire), what: "Planned retirement", bal: hr ? hr.end : null, st: hr ? hr.status : "", phase: hr ? hr.phase : "", ret: true });
    }
    /* build 120: a child's wedding with no budget has no cost to plan, but it is still listed under Goals, so its year is marked on the timeline too */
    try {
      const kidsN = Number(v.children) === 1 || Number(v.children) === 2 ? Number(v.children) : 0, span = Number(v.until) - age;
      for (let c = 1; c <= kidsN; c++) {
        const wy = Number(v["weddingYears" + c]);
        if (!(wy >= 1 && wy <= span) || Number(v["weddingCost" + c]) > 0 || ev.some(x => x.what.indexOf(`Child ${c} wedding`) >= 0)) continue;
        const label = `Child ${c} wedding (no budget set)`, yr = year + wy, same = ev.find(x => x.year === yr);
        if (same) { same.what += " \u00b7 " + label; continue; }
        let hr = null; try { hr = FHE.horizonReport(v).filter(x => !x.today && x.year === yr)[0] || null; } catch (e2) { hr = null; }
        ev.push({ year: yr, age: age + wy, what: label, bal: hr ? hr.end : null, st: hr ? hr.status : "", phase: hr ? hr.phase : "" });
      }
    } catch (e) { /* the timeline still shows the plan's own events */ }
    /* build 118: an explicit milestone at age 60 (when the plan runs through it); merged into an event already due at that age */
    if (age < 60 && Number(v.until) >= 60) {
      const hit = ev.find(x => x.age === 60);
      if (hit) { if (hit.what.indexOf("Age 60 milestone") !== 0) hit.what = "Age 60 milestone \u00b7 " + hit.what; }
      else { let hr = null; try { hr = FHE.horizonReport(v).filter(x => !x.today && x.age === 60)[0] || null; } catch (e) { hr = null; } if (hr) ev.push({ year: hr.year, age: 60, what: "Age 60 milestone", bal: hr.end, st: hr.status, phase: hr.phase }); }
    }
    ev.sort((a, b) => a.year - b.year || (a.ret ? 1 : 0) - (b.ret ? 1 : 0));
    return ev;
  }

  /* Milestones: goal funding + a chronological timeline of plan events (from FHE.horizonReport; nothing recalculated). */
  /* Milestones markup (Goals + Timeline) from the plan values: used by the Milestones view and by its downloaded report. */
  function msMarkup(v, r) {
    const M0 = typeof cr === "function" ? cr : FHE.currency, M = x => String(M0(x)).replace("\u20b9 ", "\u20b9");
    const year = new Date().getFullYear(), n = kids(), age = Number(v.age), until = Number(v.until);
    const goals = [];
    for (let c = 1; c <= n; c++) {
      const ed = r.rows.find(x => x.name === `Child ${c} \u00b7 education`), wd = r.rows.find(x => x.name.indexOf(`Child ${c} \u00b7 wedding`) === 0);
      const ey = FHE.educationYear(v, c, year), wy = FHE.weddingYear(v, c, year);
      if (ed) goals.push({ name: `Child ${c} \u00b7 Education`, due: ey, row: ed });
      if (wd) goals.push({ name: `Child ${c} \u00b7 Wedding`, due: wy, age: FHE.weddingAgeOf(v, c), row: wd });
    }
    goals.sort((a, b) => (a.due === null) - (b.due === null) || a.due - b.due);
    const cover = r.needed > 0 ? r.available / r.needed * 100 : 100;
    const track = (pct, low) => `<div class="sx-tr" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, pct).toFixed(0)}"><i class="${low ? "sx-lo" : ""}" style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
    const goalLi = (name, sub, pct) => `<li class="sx-b"><div class="sx-bt">${track(pct, pct < 99.5)}<span class="sx-bn">${esc(name)}<small>${esc(sub)}</small></span><span class="sx-bv"><b>${pct >= 100 ? "100%+" : pct.toFixed(0) + "%"}</b> funded</span></div></li>`;
    const glist = `<ul class="sx-bl" aria-label="Goals">` + goalLi("Whole plan", `${M(r.available)} corpus vs ${M(r.needed)} needed today`, cover) +
      goals.map(g => { const need = g.row.needed, pct = need > 0 ? g.row.setAside / need * 100 : 100; return goalLi(g.name, `${g.due === null ? "" : "Due " + g.due + (g.age != null ? " (age " + g.age + ")" : "") + " \u00b7 "}needs ${M(need)} today`, pct); }).join("") + `</ul>`;

    const ev = planEvents(v), reserve = Number(v.buffer) || 0, es = FHE.earningSummary(v);
    const rowsAll = FHE.horizonReport(v), sumOf = (rs, f) => rs.reduce((t, x) => t + f(x), 0), yrs = k => `${k} yr${k === 1 ? "" : "s"}`;
    const cm = x => x < 0 ? "\u2212" + M(-x) : M(x);
    const spendToday = rowsAll.length && rowsAll[0].today ? rowsAll[0].end : Number(v.corpus) - reserve;

    /* timeline circle colour = plan status at that age (same rule as the age slider): green ok, orange warning, red runs out */
    const tlc = a => "tl-" + (typeof simSt === "function" ? simSt(v, Number(a)) : "ok");
    let lastPh = null;
    const items = [`<li class="ms-start ${tlc(age)}"><b>Today \u00b7 Age ${age}</b><span>Plan starts</span><small>Corpus today: ${M(Number(v.corpus))} (spendable ${M(spendToday)} + reserve ${M(reserve)})</small></li>`];
    for (const e of ev) {
      const ph = e.phase || lastPh;
      if (es.on && ph && ph !== lastPh && !e.ret) { items.push(`<li class="ms-sep ${ph === "Earning" ? "ms-e" : "ms-rt"}">${ph === "Earning" ? "Earning phase" : "Retirement phase"}</li>`); lastPh = ph; }
      else if (es.on && e.ret && lastPh === null) { items.push(`<li class="ms-sep ms-e">Earning phase</li>`); lastPh = "Earning"; }
      const bad = e.st && e.st !== "Funded";
      items.push(`<li class="${bad ? "sx-tlb " : ""}${bad ? "tl-bad" : tlc(e.age)}"><b>${e.year} \u00b7 Age ${e.age}${es.on && e.phase ? ` <em class="ms-chip ${e.phase === "Earning" ? "ms-e" : "ms-rt"}">${e.phase === "Earning" ? "Earning" : "Retired"}</em>` : ""}</b><span>${esc(e.what)}</span>${e.bal === null ? "" : `<small>Corpus at end of year: <b>${cm(e.bal)}</b> \u00b7 with reserve ${cm(e.bal + reserve)}</small>`}</li>`);
      if (es.on && e.ret) { items.push(`<li class="ms-sep ms-rt">Retirement phase</li>`); lastPh = "Retired"; }
    }
    const tl = ev.length ? `<ol class="sx-tl" aria-label="Plan timeline">${items.join("")}</ol>` : `<p class="sx-empty">No milestones to show.</p>`;
    const html = `<div class="sx"><div class="sx-l"><h4>Goals<small>funding vs need today</small></h4>${glist}</div><div class="sx-r"><h4>Timeline<small>Age ${age} to ${until} \u00b7 corpus at the end of each milestone year</small></h4>${tl}</div></div>`;
    return html;
  }
  function renderMilestones() {
    const host = $("ms");
    if (!host) return;
    if (!document.getElementById("fh-sx-css")) { const st = document.createElement("style"); st.id = "fh-sx-css"; st.textContent = SX_CSS; document.head.appendChild(st); }
    const r = result();
    if (!r.ok) { host.innerHTML = `<p class="fh-lede">${esc(r.status || "Complete your inputs to see milestones.")}</p>`; updatePill(null); return; }
    updatePill(null);
    const html = msMarkup(FH.v, r);
    host.innerHTML = typeof tr === "function" ? tr(html, 1) : html;
  }

  /* ---------- "How is this calculated?" pop-up (build 125) ----------
     Walks through the plan's own numbers, step by step, using the same engine calls the summary uses
     (plan, simulate, collegeCost, weddingCost), so every figure in the pop-up adds up to the Total row. */
  const stM = x => { const M0 = typeof cr === "function" ? cr : FHE.currency; return String(M0(x)).replace("\u20b9 ", "\u20b9"); };
  const hwX = x => (x < 0 ? "\u2212" : "") + String(FHE.currency(Math.abs(x))).replace("\u20b9 ", "\u20b9");
  const hwM = x => (x < 0 ? "\u2212" : "") + stM(Math.abs(x));

  function howHTML(v) {
    const r = FHE.calculate(v);
    if (!r.ok) return `<p class="hw-p">Complete your inputs first, then this explanation will show your numbers.</p>`;
    const age = Number(v.age), until = Number(v.until), N = until - age, roi = Number(v.roi), rt = roi / 100, y0 = new Date().getFullYear();
    const kids = Number(v.children) === 1 || Number(v.children) === 2 ? Number(v.children) : 0;
    const disc = y => (1 + rt) ** y, pc = x => (Math.round(x * 100) / 100) + "%";
    const sim = FHE.simulate(v), est = FHE.plan(v);
    let grossPV = 0, incPV = 0, intPV = 0;
    sim.rows.forEach(q => { grossPV += q.house / disc(q.y); incPV += q.income / disc(q.y); intPV += q.reserveYield / disc(q.y); });
    const tbl = (head, rows) => `<div class="hw-tw"><table class="hw-t"><thead><tr>${head.map((h, i) => `<th scope="col"${i ? ' class="hw-r"' : ""}>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(rw => rw === null
      ? `<tr class="hw-dots"><td colspan="${head.length}">\u2026 and so on for every year in between \u2026</td></tr>`
      : `<tr>${rw.map((c, i) => `<td${i ? ' class="hw-r"' : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    const pick = (arr, keep) => arr.length <= keep + 1 ? arr : arr.slice(0, keep).concat([null], arr.slice(-1));
    let n = 0;
    const step = (title, body, result) => `<section class="hw-st"><h4><span class="hw-n">${++n}</span>${title}</h4>${body}${result ? `<p class="hw-res">${result}</p>` : ""}</section>`;
    let h = `<div class="hw-key"><b>The big idea</b><p>"Required" is the money you would need <u>today</u> so that every bill in your plan, up to age ${until}, is paid. Bills in the future are bigger because of inflation, but money you invest keeps growing. So each future bill is <b>shrunk back to today's money</b> using your expected return of ${pc(roi)} a year.</p>` +
      `<p class="hw-ex">Example: \u20b9100 invested today becomes \u20b9${(100 * (1 + rt)).toFixed(2)} in one year. So a \u20b9${(100 * (1 + rt)).toFixed(2)} bill next year only needs \u20b9100 set aside today.</p></div>`;

    // 1. household
    const hrows = pick(sim.rows.map(q => [`Year ${q.y} \u00b7 age ${q.age} \u00b7 ${y0 + q.y}`, hwX(q.house), hwX(q.house / disc(q.y))]), 3);
    const reduce = Number(v.reducePercent) > 0 && Number(v.reduceAge) < until ? ` From age ${v.reduceAge}, spending drops by ${pc(Number(v.reducePercent))}, and that is already included.` : "";
    const streams = FHE.incomeStreams(v);
    let hb = `<p class="hw-p">You spend <b>${hwM(Number(v.monthly))}</b> a month (${hwM(Number(v.monthly) * 12)} a year) in today's prices. Prices rise <b>${pc(Number(v.houseInflation))}</b> a year, so each year's bill is a little bigger.${reduce} Each year's bill is then divided by (1 + ${pc(roi)}) once for every year away.</p>` +
      tbl(["Year", "That year's spending", "Worth in today's money"], hrows) +
      `<p class="hw-p">Adding up all ${N} years gives <b>${hwM(grossPV)}</b>.</p>`;
    const polS = (() => { try { return FHE.policyStreams(); } catch (e) { return []; } })();
    if (streams.length || polS.length) {
      hb += `<p class="hw-p">You also expect other income, which pays part of those bills:</p><ul class="hw-ul">` + streams.map(q => `<li>${esc(q.name ? q.name : streams.length > 1 ? "Income source " + q.k : "Other income")}: ${hwM(q.amount)} a year in today's money, ${q.fromY === q.toY ? "in " + q.fromY : "from " + q.fromY + " to " + q.toY}${q.g ? `, growing ${pc(q.g * 100)} a year` : ""}</li>`).join("") + polS.map(q => `<li>${esc(q.name || "Policy payouts")}: ${hwM(Object.keys(q.byYear || {}).reduce((t, y) => t + q.byYear[y], 0))} in all, ${q.fromY === q.toY ? "in " + q.fromY : "from " + q.fromY + " to " + q.toY}, in fixed rupees (not inflated)</li>`).join("") + `</ul>` +
        `<p class="hw-p">In today's money that income is worth <b>${hwM(incPV)}</b>, so it is taken off.</p>`;
    } else hb += `<p class="hw-p">No other income (rent, pension, part-time work) was added, so nothing is taken off.</p>`;
    h += step("Your household spending", hb, `${hwM(grossPV)}${streams.length || polS.length ? ` \u2212 ${hwM(incPV)}` : ""} = <b>Needs ${hwM(est.housePV)} today</b>`);

    // 2. earnings
    const es = FHE.earningSummary(v);
    if (es.on) {
      const A = est.endingSpendable, B = FHE.plan(v, true).endingSpendable, D = A - B, Y = D / disc(N);
      h += step("Your earnings before retirement", `<p class="hw-p">Until age ${es.retire} you earn <b>${hwM(Number(v.preEarn))}</b> a year. Each year your earnings pay that year's household spending first. Whatever is left is saved, grows at ${pc(Number(v.preRoi))} a year, and joins your corpus when you retire. That extra money means you need less today.</p>` +
        `<ul class="hw-ul"><li>Money left at age ${until} <b>with</b> your earnings: ${hwX(A)}</li><li>Money left at age ${until} <b>without</b> them: ${hwX(B)}</li><li>Difference: ${hwX(D)}</li></ul>` +
        `<p class="hw-p">That difference is a future amount, so it is shrunk to today's money: ${hwX(D)} \u00f7 (1 + ${pc(roi)})<sup>${N}</sup> = ${hwX(Y)}.</p>`,
        `Lowers what you need by ${hwM(Y)} (shown as <b>\u2212${hwM(Y)}</b>)`);
    }

    // 3. children
    for (let c = 1; c <= kids; c++) {
      const fy = Number(v["feeYears" + c]), fee = Number(v["annualFee" + c]), ei = Number(v.educationInflation), col = FHE.collegeCost(v, c);
      const wy = Number(v["weddingYears" + c]), wc = Number(v["weddingCost" + c]), wi = Number(v.weddingInflation), wd = FHE.weddingCost(v, c);
      let cb = "";
      if (fy > 0 && fee > 0) {
        const rows = [];
        for (let t = 1; t <= fy; t++) { const bill = fee * (1 + ei / 100) ** t; rows.push([`Year ${t} \u00b7 ${y0 + t - 1}`, hwX(bill), hwX(bill / disc(t))]); }
        cb += `<p class="hw-p"><b>Education.</b> College costs ${hwM(fee)} a year today for ${fy} more year${fy === 1 ? "" : "s"}. Fees rise ${pc(ei)} a year.</p>` + tbl(["Year", "Fee that year", "Worth in today's money"], pick(rows, 4)) +
          `<p class="hw-p">Adding the ${fy} year${fy === 1 ? "" : "s"}: <b>Needs ${hwM(col.present)} today</b>.</p>`;
      } else cb += `<p class="hw-p"><b>Education.</b> No college fees are left to pay, so this needs ${hwM(0)}.</p>`;
      if (wc > 0 && wy >= 0) {
        cb += `<p class="hw-p"><b>Wedding.</b> The budget is ${hwM(wc)} in today's money and the wedding is ${wy === 0 ? "now" : "in " + wy + " years (" + (y0 + wy) + ")"}. Wedding costs rise ${pc(wi)} a year, so it grows to ${hwM(wd.future)} (${hwX(wc)} \u00d7 (1 + ${pc(wi)})<sup>${wy}</sup>). Shrunk back to today: ${hwX(wd.future)} \u00f7 (1 + ${pc(roi)})<sup>${wy}</sup> = <b>Needs ${hwM(wd.present)} today</b>.</p>`;
      } else cb += `<p class="hw-p"><b>Wedding.</b> No wedding budget is set, so this needs ${hwM(0)}.</p>`;
      h += step(`Child ${c}: education and wedding`, cb, `Education ${hwM(col.present)} + wedding ${hwM(wd.present)} = <b>${hwM(col.present + wd.present)}</b>`);
    }

    // 4. reserve
    const R = Number(v.buffer) || 0, retPV = R / disc(N);
    h += step("Your emergency reserve", R > 0
      ? `<p class="hw-p">You keep <b>${hwM(R)}</b> aside for emergencies, earning ${pc(Number(v.bufferRoi) || 0)} a year. You do not spend it. It comes back to you at the end of the plan. So its real cost is only the money you give up by locking it away.</p>` +
        `<ul class="hw-ul"><li>The reserve itself: ${hwX(R)}</li><li>minus the interest it earns, in today's money: \u2212${hwX(intPV)}</li><li>minus the reserve coming back at age ${until}, in today's money: \u2212${hwX(retPV)}</li></ul>`
      : `<p class="hw-p">No emergency reserve is set, so this needs nothing.</p>`,
      `<b>Needs ${hwM(est.reservePV)} today</b>`);

    // 5. add up
    const rows = r.rows.filter(x => x.name !== "TOTAL");
    const surplus = r.available - r.needed;
    h += step("Add it all up", `<p class="hw-p">The part of your corpus that is not set aside for anything (the growth engine) has no bill to cover, so it needs nothing. Adding every need from the steps above:</p>` +
      tbl(["Item", "Needs today"], rows.map(x => [esc(x.name), hwM(x.needed)]).concat([[`<b>Total needed today (Required)</b>`, `<b>${hwM(r.needed)}</b>`]])) +
      `<p class="hw-p">You hold <b>${hwM(r.available)}</b> today. ${hwM(r.available)} \u2212 ${hwM(r.needed)} = <b>${surplus >= 0 ? "surplus" : "shortfall"} of ${hwM(Math.abs(surplus))}</b>.</p>`,
      surplus >= 0 ? `Your corpus is more than the plan needs today.` : `Your corpus is less than the plan needs today.`);
    h += `<p class="hw-fn">These are estimates based on the numbers you entered (spending, inflation and return rates). They are not financial advice.</p>`;
    return h;
  }

  function openHow() {
    const sv = savedState(), v = sv ? sv.v : FH.v, T = t => (typeof tr === "function" ? tr(t, 1) : t);
    if (!document.getElementById("fh-sx-css")) { const st = document.createElement("style"); st.id = "fh-sx-css"; st.textContent = SX_CSS; document.head.appendChild(st); }
    let dg = document.getElementById("fh-how");
    if (!dg) {
      dg = document.createElement("dialog"); dg.id = "fh-how"; dg.className = "fh-how"; dg.setAttribute("aria-labelledby", "fh-how-t");
      document.body.appendChild(dg);
      dg.addEventListener("click", e => { if (e.target === dg || (e.target.closest && e.target.closest("[data-hw-x]"))) dg.close(); });
    }
    dg.innerHTML = `<div class="hw-w"><header class="hw-h"><h3 id="fh-how-t">How is "Required" worked out?</h3><button type="button" class="hw-x vr-ib vr-ib-close" data-hw-x title="Close" aria-label="Close"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></header>` +
      `<div class="hw-b" tabindex="0">${T(howHTML(v))}</div><footer class="hw-f"><button type="button" class="hw-cl" data-hw-x>Got it</button></footer></div>`;
    if (typeof window.fhLogoBadge === "function") window.fhLogoBadge(dg);
    if (!dg.open) dg.showModal();
    const b = dg.querySelector(".hw-b"); if (b) b.scrollTop = 0;
  }
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-fh-how]")) { e.preventDefault(); openHow(); } });

  function updateFooter() {
    const list = steps(), i = list.indexOf(FH.step), last = i === list.length - 1, status = FH.sec === "status";
    if ($("back")) { $("back").hidden = !status; $("back").disabled = i <= 0; }
    if ($("draft")) $("draft").hidden = !status;
    if ($("next")) $("next").hidden = !(status && !last);
    if ($("finish")) { $("finish").hidden = !(status && last); $("finish").disabled = !!FH.saving; }
    if ($("edit")) $("edit").hidden = true;
    if ($("report")) $("report").hidden = true;
    if ($("dl")) $("dl").hidden = true;
    const tbar = root ? root.querySelector(".tb") : null; if (tbar) tbar.hidden = !status;
    if ($("bn")) $("bn").hidden = status;
    const he = $("hedit"); if (he) he.textContent = status ? "\ud83d\udcca Summary" : "\u270f\ufe0f Edit Plan";
    if (root) root.classList.toggle("fh-sumv", !status);
    hdrActs();
  }

  // Shows the right top-level section: the input steps (Check Retirement Status) or the results (Financial Freedom Summary).
  function applyView() {
    if (!["status", "summary", "milestones"].includes(FH.sec)) FH.sec = "summary";
    const status = FH.sec === "status";
    $("s-status").hidden = !status; $("s-summary").hidden = FH.sec !== "summary"; $("s-milestones").hidden = FH.sec !== "milestones";
    $$("#fh-bn button").forEach(b => {
      const on = b.dataset.fhTop === FH.sec;
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    if (status) { show(FH.step, { keepScroll: true }); updatePill(null); }
    else {
      if (FH.sec === "summary") renderSummarySection(); else renderMilestones();
      updateFooter();
      const d = root.closest("dialog"); if (d) d.scrollTop = 0;
    }
  }

  function show(step, opts) {
    const list = steps();
    if (!list.includes(step)) step = list[0];
    FH.step = step;
    const i = list.indexOf(step);
    $$(".fh-panel").forEach(p => { p.hidden = p.dataset.fhPanel !== step; });
    $$("#fh-nav button").forEach(b => {
      const on = b.dataset.fhStep === step;
      b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1;
      if (on) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
    });
    if ($("count")) $("count").textContent = `Step ${i + 1} of ${list.length}`;
    if ($("note")) $("note").hidden = true;
    if (step === "review") renderReview();
    updateFooter();
    const tabBtn = $("t-" + step);
    if (tabBtn && tabBtn.scrollIntoView) tabBtn.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (!opts || !opts.keepScroll) { const d = root && root.closest ? root.closest("dialog") : null; if (d) d.scrollTop = 0; }
    if (opts && opts.focusPanel && $("p-" + step)) $("p-" + step).focus({ preventScroll: true });
  }

  function refresh() { buildNav(); updateVisibility(); updateLive(); }

  function gotoIssue(issue) {
    FH.sec = "status";
    applyView();
    show(issue.step, { keepScroll: true });
    if (issue.step === "household" && issue.sub) FH.house = issue.sub;
    if (issue.step === "planning") FH.plan = issue.sub || "ready";
    { const m = /^inc[A-Za-z]+(\d+)$/.exec(issue.field || ""); if (m) { FH.incEdit = Number(m[1]); FH.incNew = 0; } }
    { const m = /^lump[A-Za-z]+(\d+)$/.exec(issue.field || ""); if (m) { FH.lumpEdit = Number(m[1]); FH.lumpNew = 0; } }   // open the row's editor so the field can take focus
    if ((issue.step === "college" || issue.step === "weddings") && issue.child) FH.sel[issue.step] = Number(issue.child);
    updateVisibility();
    clearErrs(); clearInvalid();
    setErr(issue.field, issue.message);
    const el = $(issue.field);
    if (el) { if (el.scrollIntoView) el.scrollIntoView({ block: "center" }); el.focus(); }
  }

  // Validates every step before `dest`, in order; sends the person to the first problem. Saves dirty drafts on transition.
  function tryAdvance(dest) {
    const list = steps(), from = list.indexOf(FH.step), to = list.indexOf(dest);
    if (to > from) {
      for (let i = 0; i < to; i++) {
        if (list[i] === "review") continue;
        const issues = FHE.validateStep(FH.v, list[i]);
        if (issues.length) { gotoIssue(issues[0]); return false; }
      }
    }
    clearErrs(); clearInvalid();
    persistDraft(dest);
    show(dest);
    return true;
  }

  function stepBack() {
    const list = steps(), prev = list[Math.max(list.indexOf(FH.step) - 1, 0)];
    persistDraft(prev);
    show(prev, { focusPanel: true });
  }

  function saveDraftExplicit() {
    if (FH.saving) return;
    FH.saving = true;
    try {
      const ok = persist(false, { status: "draft", step: FH.step });
      if (ok && typeof toast === "function") { try { toast("Draft saved. You can resume anytime."); } catch (e) { /* cosmetic */ } }
    } finally { FH.saving = false; }
  }

  // Generate Retirement Plan: validate, save completed plan, close dialog and open the Retirement Planner dashboard.
  function finish() {
    if (FH.saving) return;
    FH.saving = true;
    const fb = $("finish"); if (fb) fb.disabled = true;
    try {
      const issues = FHE.validateAll(FH.v);
      if (issues.length) { if (fb) fb.disabled = false; gotoIssue(issues[0]); return; }
      clearErrs(); clearInvalid();
      const ok = persist(true, { status: "completed", step: "review" });
      if (!ok) { if (fb) fb.disabled = false; return; }
      FH.mode = "done";
      RPT.tab = FH.smTab;
      if (typeof RP !== "undefined") RP.tab = "status";
      if (typeof UI !== "undefined") UI.tab = "Retirement planner";
      FH.skipCloseRender = true;
      const d = root && root.closest ? root.closest("dialog") : null;
      if (d && d.open && typeof d.close === "function") d.close();
      FH.skipCloseRender = false;
      try { if (typeof render === "function") { render(); window.scrollTo(0, 0); } } catch (e) { /* page refresh is cosmetic */ }
      if (typeof toast === "function") { try { toast("Retirement plan generated"); } catch (e) { /* cosmetic */ } }
    } catch (e) {
      if (fb) fb.disabled = false;
      showSaveErr("Could not complete plan generation. Please try again.");
    } finally {
      FH.saving = false;
    }
  }

  // Done (on the Financial Freedom Summary): validate, save, mark the final report, close; the report then shows on the page.
  function doneReport() {
    if (FH.saving) return;
    FH.saving = true;
    try {
      const issues = FHE.validateAll(FH.v);
      if (issues.length) { gotoIssue(issues[0]); return; }
      clearErrs(); clearInvalid();
      const ok = persist(true, { status: "completed", step: FH.step });
      if (!ok) return;
      FH.mode = "done";
      RPT.tab = FH.smTab;
      if (typeof RP !== "undefined") RP.tab = "status";
      if (typeof UI !== "undefined") UI.tab = "Retirement planner";
      FH.skipCloseRender = true;
      const d = root && root.closest ? root.closest("dialog") : null;
      if (d && d.open && typeof d.close === "function") d.close();
      FH.skipCloseRender = false;
      try { if (typeof render === "function") { render(); window.scrollTo(0, 0); } } catch (e) { /* page refresh is cosmetic */ }
      if (typeof toast === "function") { try { toast("Added to the Retirement Planner"); } catch (e) { /* cosmetic */ } }
    } catch (e) {
      showSaveErr("Failed to save plan. Please try again.");
    } finally {
      FH.saving = false;
    }
  }

  function editInputs() {
    if (FH.mode === "done") FH.step = "family";
    FH.sec = "status";
    applyView();
    if ($("p-" + FH.step)) $("p-" + FH.step).focus({ preventScroll: true });
  }

  function moveFocus(tabs, from, key) {
    const vis = tabs.filter(b => !b.hidden);
    let i = vis.indexOf(from);
    if (key === "ArrowRight") i = (i + 1) % vis.length;
    else if (key === "ArrowLeft") i = (i - 1 + vis.length) % vis.length;
    else if (key === "Home") i = 0; else if (key === "End") i = vis.length - 1;
    else return false;
    vis[i].focus();
    if (vis[i].scrollIntoView) vis[i].scrollIntoView({ block: "nearest", inline: "nearest" });
    return true;
  }

  function bind() {
    root.addEventListener("input", e => {
      const lumpId = e.target.dataset && e.target.dataset.fhLump;
      if (lumpId) {
        const match = /^(lump[A-Za-z]+)(\d+)$/.exec(lumpId);
        if (!match) return;
        const [, part, number] = match, id = part + number, value = e.target.value;
        FH.v[id] = part === "lumpAmount" ? value.replace(/,/g, "") : value;
        setErr(id, "");
        dirty();
        if (part === "lumpTreatment" && value === "spent") {
          FH.v["lumpRate" + number] = "0";
          const rate = $("lumpRate" + number); if (rate) rate.value = "0";
        }
        updateLumpRow(Number(number));
        return;
      }
      const id = e.target.dataset && e.target.dataset.fh;
      if (!id) return;
      FH.v[id] = e.target.value;
      const amtEl = $(id + "-amt"); if (amtEl) amtEl.textContent = amtText(e.target.value);
      setErr(id, "");
      dirty();
      if (FH.defAlloc && ALLOC_IDS.includes(id)) { FH.defAlloc = false; const cb = $("defalloc"); if (cb) cb.checked = false; }   // typing an amount takes over from the default
      if (id === "children") { refresh(); show("family", { keepScroll: true }); }
      else { autofillFromFamily(id); updateLive(); }
      if (FH.defAlloc && (id === "corpus" || id === "children")) applyDefaultAllocation();     // follow the corpus / number of children while ticked
    });
    root.addEventListener("change", e => {
      const lumpId = e.target.dataset && e.target.dataset.fhLump;
      if (lumpId) {
        const match = /^(lump[A-Za-z]+)(\d+)$/.exec(lumpId);
        if (!match) return;
        const [, part, number] = match, id = part + number;
        FH.v[id] = part === "lumpAmount" ? e.target.value.replace(/,/g, "") : e.target.value;
        if (part === "lumpTreatment" && e.target.value === "spent") {
          FH.v["lumpRate" + number] = "0";
          const rate = $("lumpRate" + number); if (rate) rate.value = "0";
        }
        setErr(id, "");
        dirty(); updateLumpRow(Number(number));
        return;
      }
      if (e.target && e.target.id === "fh-preon") {
        FH.v.preOn = e.target.checked ? "1" : "0";
        for (const i of ["preEarn", "preRoi", "retire"]) setErr(i, "");
        dirty();
        updateLive(); return;
      }
      if (e.target && e.target.id === "fh-incon") {
        FH.v.incomeOn = e.target.checked ? "1" : "0";
        if (e.target.checked) {                                          // first time on: stream 1 runs from now to the end of the plan
          const w = FHE.incomeWindow(FH.v);
          if (!FH.v.incFrom1) setField("incFrom1", w.from);
          if (!FH.v.incTo1) setField("incTo1", w.to);
        }
        for (let k = 1; k <= incCount(); k++) for (const pr of INC_PARTS) setErr(pr + k, "");
        FH.incUndo = null;
        if (e.target.checked && !Number(FH.v.incAmt1)) { FH.incEdit = 1; FH.incNew = 1; } else { FH.incEdit = 0; FH.incNew = 0; }   // a first, empty source opens its editor
        dirty();
        updateIncomeUI(); updateLive();
        if (FH.incEdit) { const el = $("incName1"); if (el) el.focus(); }
        return;
      }
      if (e.target && e.target.id === "fh-defalloc") { FH.defAlloc = e.target.checked; dirty(); if (FH.defAlloc) applyDefaultAllocation(); }
    });
    root.addEventListener("submit", e => e.preventDefault());
    root.addEventListener("click", e => {
      const hero = e.target.closest("[data-fh-hero]");
      if (hero) { editInputs(); return; }
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.fhTop) { FH.sec = b.dataset.fhTop; applyView(); }
      else if (b.dataset.fhFixStep) { gotoIssue({ step: b.dataset.fhFixStep, field: b.dataset.fhFixField, sub: b.dataset.fhFixSub, child: b.dataset.fhFixChild ? Number(b.dataset.fhFixChild) : null, message: (FHE.validateStep(FH.v, b.dataset.fhFixStep)[0] || {}).message || "Check this field." }); }
      else if (b.dataset.fhStep) tryAdvance(b.dataset.fhStep);
      else if (b.dataset.fhHouse) { FH.house = b.dataset.fhHouse; updateVisibility(); }
      else if (b.dataset.fhPlan) { FH.plan = b.dataset.fhPlan; updateVisibility(); }
      else if (b.id === "fh-incadd") addStream();
      else if (b.dataset.fhIncedit) editStream(Number(b.dataset.fhIncedit));
      else if (b.dataset.fhIncdel) deleteStream(Number(b.dataset.fhIncdel));
      else if (b.dataset.fhIncdone) finishStream(Number(b.dataset.fhIncdone));
      else if (b.dataset.fhInccancel) cancelStream(Number(b.dataset.fhInccancel));
      else if (b.id === "fh-incundo") undoDelete();
      else if (b.id === "fh-lumpadd") addLumpSum();
      else if (b.dataset.fhLumpEdit) editLump(Number(b.dataset.fhLumpEdit));
      else if (b.dataset.fhLumpDelete) deleteLumpSum(Number(b.dataset.fhLumpDelete));
      else if (b.dataset.fhLumpDone) finishLump(Number(b.dataset.fhLumpDone));
      else if (b.dataset.fhLumpCancel) cancelLump(Number(b.dataset.fhLumpCancel));
      else if (b.id === "fh-lumpundo") undoLumpDelete();
      else if (b.dataset.fhCt) { FH.sel[b.dataset.fhSec] = Number(b.dataset.fhCt); updateVisibility(); }
      else if (b.dataset.fhSx) { FH.smTab = b.dataset.fhSx; renderSummaryX(); const t = root.querySelector('[data-fh-sx="' + FH.smTab + '"]'); if (t) t.focus({ preventScroll: true }); }
      else if (b.id === "fh-hx") root.closest("dialog").close();
      else if (b.id === "fh-hedit") { if (FH.sec === "status") { FH.sec = "summary"; applyView(); } else editInputs(); }
      else if (b.dataset.fhEdit) editInputs();
      else if (b.id === "fh-sx-dl") downloadReport(FH.sec === "milestones" ? "milestones" : "summary");
      else if (b.id === "fh-sx-add") doneReport();
      else if (b.id === "fh-dl") downloadReport();
      else if (b.id === "fh-next") { const l = steps(); if (tryAdvance(l[Math.min(l.indexOf(FH.step) + 1, l.length - 1)]) && $("p-" + FH.step)) $("p-" + FH.step).focus({ preventScroll: true }); }
      else if (b.id === "fh-back") stepBack();
      else if (b.id === "fh-draft") saveDraftExplicit();
      else if (b.id === "fh-finish") finish();
      else if (b.id === "fh-edit") editInputs();
      else if (b.id === "fh-report") doneReport();
      else if (b.id === "fh-close") root.closest("dialog").close();
    });
    root.addEventListener("keydown", e => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("[data-fh-hero]")) { e.preventDefault(); editInputs(); return; }
      const t = e.target.closest && e.target.closest('[role="tab"]');
      if (!t) return;
      const tabs = Array.from(t.parentElement.querySelectorAll('[role="tab"]'));
      if (moveFocus(tabs, t, e.key)) e.preventDefault();
    });
  }

  /* ---------- printing (Ctrl+P): a clean copy in normal page flow, because a modal <dialog> cannot paginate ---------- */
  function buildPrintArea() {
    removePrintArea();
    if (!root || !root.isConnected || !document.documentElement.classList.contains("fh-on")) return;
    let src;
    fillDetail("sm-"); src = $("sm-detail");
    const pa = document.createElement("div");
    pa.id = "fh-pa";
    const h = document.createElement("h1"); h.textContent = "Retirement Planner · plan estimate";
    const when = document.createElement("p"); when.className = "fh-pa-date";
    when.textContent = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) +
      " · Amounts in ₹ · All returns and inflation rates are assumptions, not guarantees.";
    const copy = src.cloneNode(true);
    copy.hidden = false; copy.removeAttribute("id"); copy.removeAttribute("tabindex");
    copy.querySelectorAll("[id]").forEach(e => e.removeAttribute("id"));
    copy.querySelectorAll("details").forEach(d => { d.open = true; });
    pa.append(h, when, copy);
    document.body.appendChild(pa);
  }
  function removePrintArea() { const pa = document.getElementById("fh-pa"); if (pa) pa.remove(); }
  window.addEventListener("beforeprint", buildPrintArea);
  window.addEventListener("afterprint", removePrintArea);

  /* ---------- open in the shared dialog, like Add holding ---------- */
  /* ---------- the Retirement planner page: two sections; each opens the existing pop-up ---------- */
  /* Final report: laid out like the Dashboard (same dz-* components, scoped under #dsh). Presentation only:
     every figure comes from FHE.calculate / the engine helpers, nothing is recalculated here. */
  function reportHTML(v, t) {
    const r = FHE.calculate(v);
    if (!r.ok) return "";
    const M = typeof cr === "function" ? cr : FHE.currency;
    const sg = x => x < 0 ? `(${M(-x)})` : M(x);
    const year = new Date().getFullYear(), n = Number(v.children) === 1 || Number(v.children) === 2 ? Number(v.children) : 0;
    const until = Number(v.until), years = until - Number(v.age);
    const when = t ? new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";
    const cover = r.needed > 0 ? r.available / r.needed * 100 : 100;      // how much of the estimated need the corpus covers
    const ok = cover >= 100, mid = cover >= 75, bw = Math.max(0, Math.min(100, cover));
    const stt = ok ? ["Fully Funded", "dz-o"] : mid ? ["Within Reach", "dz-m"] : ["Shortfall", "dz-b"];
    const runs = r.plan.runout !== null, grow = FHE.growthEngine(v), inc = FHE.incomeSummary(v);
    const hz = FHE.horizonText(v).split(", ");
    const kpi = (g, ey, val, vcls, cap, ccls) => `<div class="dz-kpi" style="--g:${g}"><p class="dz-ey">${ey}</p><p class="dz-kv ${vcls || ""}">${esc(val)}</p><p class="dz-kc ${ccls || ""}">${esc(cap)}</p></div>`;
    const card = (ey, h, inner, tag, cls) => `<section class="dz-card${cls ? " " + cls : ""}"><div class="dz-ch"><div><p class="dz-ey">${ey}</p><h2>${h}</h2></div>${tag ? `<div class="dz-tag">${tag}</div>` : ""}</div>${inner}</section>`;

    const status = card("Executive Status", "Your financial freedom status",
      `<div class="dz-kp">` +
        kpi("var(--brand)", "Money Needed Today", M(r.needed), "", `Estimated over ${years} years`) +
        kpi("#10b981", "Money Available Today", M(r.available), "", "Total corpus today", "dz-o") +
        kpi(r.surplus >= 0 ? "#10b981" : "#f43f5e", r.surplus >= 0 ? "Surplus" : "Shortfall", sg(r.surplus), r.surplus >= 0 ? "dz-o" : "dz-b",
          r.surplus >= 0 ? "Corpus covers the estimated need" : "Corpus falls short of the estimated need", r.surplus >= 0 ? "dz-o" : "dz-b") +
      `</div>
<div class="dz-rm"><div class="dz-rmh"><div><p class="dz-ey">Funding Coverage</p><div class="dz-rms"><span class="dz-rsc">${cover.toFixed(1)}%</span><span class="dz-rst ${stt[1]}">${stt[0]}</span></div></div><div class="dz-gp ${runs ? "dz-w" : "dz-o"}"><span>${esc(r.runoutText)}</span></div></div>
<div class="dz-rb" role="progressbar" aria-label="Funding coverage" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${bw.toFixed(1)}"><i class="${ok ? "dz-o" : ""}" style="width:${bw}%"></i></div>
<div class="dz-rs"><span>Starting</span><span>50%</span><span>100% Fully funded</span></div></div>
<div class="dz-sum"><div><p class="dz-mini">Planning Period</p><p class="dz-sv">${esc(hz[0])}</p><p class="dz-sn">${esc(hz[1] || "")}</p></div>
<div><p class="dz-mini">Growth Engine</p><p class="dz-sv dz-o">${M(grow)}</p><p class="dz-sn">left over after allocations</p></div>
<div><p class="dz-mini">Money Runs Out</p><p class="dz-sv ${runs ? "dz-w" : "dz-o"}">${runs ? "Age " + r.plan.runout : "Not by " + until}</p><p class="dz-sn">${runs ? "first negative year-end balance" : "balance stays positive"}</p></div>
<div><p class="dz-mini">Other Regular Income</p><p class="dz-sv">${inc.has ? M(inc.amount) : "None"}</p><p class="dz-sn">${inc.has ? esc(inc.yearsText + ", growing " + inc.growthText) : "none entered"}</p></div></div>`);

    const insights = card("Projection Intelligence", "Funding insights",
      `<div class="dz-in"><article class="${r.surplus >= 0 ? "dz-g" : "dz-r"}"><p class="dz-ik">Funding position</p><p>${r.surplus >= 0
          ? `Your ${M(r.available)} covers the estimated ${M(r.needed)} need, leaving a surplus of ${M(r.surplus)}.`
          : `The estimated need of ${M(r.needed)} is ${M(-r.surplus)} more than your ${M(r.available)}.`}</p></article>
<article class="dz-p"><p class="dz-ik">Growth engine</p><p>${M(grow)} of your corpus is not set aside for a purpose and keeps growing at the assumed return.</p></article>
<article class="dz-a"><p class="dz-ik">Timing impact</p><p>${runs ? `The modeled spendable balance first turns negative around age ${r.plan.runout}.` : `The modeled spendable money stays positive through age ${until}.`}</p></article></div>`, "Auto-generated", n ? "" : "fh-wide");

    let ms = "";          // Family Milestones: education + wedding boxes for every child, in one compact row
    if (n) {
      let k = "";
      for (let c = 1; c <= n; c++) {
        const ew = eduWhen(v, c, year);
        k += kpi("#10b981", `Child ${c} · Education Completes`, ew.year, "dz-a", ew.age === "—" ? "" : ew.age === "Add age in Family" ? "Child age not entered" : `Child will be ${ew.age.toLowerCase()}`);
      }
      for (let c = 1; c <= n; c++) {
        const wy = FHE.weddingYear(v, c, year);
        k += kpi("var(--brand)", `Child ${c} · Wedding Year`, wy === null ? "—" : String(wy), "dz-a", `Budget at wedding date ${M(FHE.weddingCost(v, c).future)}`);
      }
      ms = card("Family Milestones", "Education and weddings", `<div class="dz-kp fh-ms">${k}</div>`);
    }

    const alloc = allocHTML(v, "");

    const rows = r.rows.map(x => { const g = x.setAside - x.needed; return `<tr${x.name === "TOTAL" ? ' class="fh-total"' : ""}><td>${esc(x.name)}</td><td>${FHE.currency(x.setAside)}</td><td>${FHE.currency(x.needed)}</td><td class="${g < 0 ? "dz-b" : "dz-o"}">${gap(g)}</td></tr>`; }).join("");
    const table = card("Funding Breakdown", "Purpose-by-purpose funding",
      `<div class="fh-tblw"><table><thead><tr><th scope="col">Purpose</th><th scope="col">Set aside</th><th scope="col">Needed today</th><th scope="col">Surplus / (gap)</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="dz-note">${esc(r.explanation)} All returns and inflation rates are assumptions and are not guaranteed.</p>
<div class="acts"><button type="button" data-fh-open="status">Edit inputs</button><button type="button" data-fh-open="summary">Open detailed summary</button></div>`);

    return `<div id="dsh" class="fh-dsh"><header class="dz-hero"><div class="dz-hl"><div role="navigation" aria-label="Breadcrumb" class="dz-bc"><span>Wealth Management</span><span aria-hidden="true">•</span><span>Retirement Planner</span></div><p>Your final financial freedom report: what you need today, how your money is funded and when it could run out, based on the assumptions you entered.</p></div><div class="dz-hr"><span class="dz-live"><i aria-hidden="true"></i>Final report</span>${when ? `<span class="dz-dt">Completed ${esc(when)}</span>` : ""}</div></header>
${status}${ptHTML(v)}${simHTML(v)}${insights}${ms}${alloc}${table}</div>`;
  }


  /* ---------- Plan Simulation: one slider (your age to 100) -> year-by-year table ----------
     View only: it reads the saved plan and changes nothing. */
  let simAge = null;
  const simM = x => (typeof cr === "function" ? cr : FHE.currency)(x);
  /* Shorthand money for small screens: ₹3.0 Cr, ₹1.8 L, ₹35 K (sign and /mo are added by the caller). */
  const sh = n => {
    const a = Math.abs(n), u = (k, d) => (typeof UN === "function" ? UN(k, d) : d);
    if (!Number.isFinite(a)) return "\u2014";
    const t = a >= 1e7 ? (a / 1e7).toFixed(1) + u("cr", " Cr") : a >= 1e5 ? (a / 1e5).toFixed(1) + u("l", " L") : a >= 1e3 ? Math.round(a / 1e3) + " K" : String(Math.round(a));
    return (n < 0 ? "\u2212" : "") + "\u20b9" + t;
  };
  const ensureSxCss = () => { if (!document.getElementById("fh-sx-css")) { const st = document.createElement("style"); st.id = "fh-sx-css"; st.textContent = SX_CSS; document.head.appendChild(st); } };
  const simTr = h => (typeof tr === "function" ? tr(h, 1) : h);
  /* Slider status at the chosen age: red = money runs out by then, orange = funded but a warning (plan not fully funded, or the balance is under one year of spending), green = all good. */
  const simSt = (v, age) => {
    try {
      const rows = FHE.schedule(v, age);
      if (rows.some(x => x.status !== "Funded")) return "bad";
      const r = FHE.calculate(v), cover = r.needed > 0 ? r.available / r.needed * 100 : 100, last = rows[rows.length - 1];
      if (cover < 100 || (rows.length > 1 && last.bal < last.out)) return "mid";
      return "ok";
    } catch (e) { return "ok"; }
  };
  /* Yearly expenses shown on the slider: what the plan spends in the year at the chosen age (household + college fees + weddings). The first age is the "today" row. */
  const simExpHTML = (v, age) => {
    try {
      const rows = FHE.schedule(v, age), r = rows[rows.length - 1], ex = Math.max(r.out, 0), hs = Math.min(Math.max(r.house, 0), ex), oth = Math.max(ex - hs, 0);
      return `<small>Yearly expenses at age ${age}${rows.length === 1 ? " (today)" : ""}</small><b>${sh(ex)}<em>/yr</em></b><small>Household ${sh(hs)}${oth > 0.5 ? ` \u00b7 College & weddings ${sh(oth)}` : ""} \u00b7 ${sh(ex / 12)}/mo</small>`;
    } catch (e) { return ""; }
  };
  const simFill = (val, mn, mx, v) => { const pc = mx > mn ? (val - mn) / (mx - mn) * 100 : 0, c = `var(--sl-${v ? simSt(v, val) : "ok"})`; return `linear-gradient(to right,${c} 0%,${c} ${pc}%,var(--bd) ${pc}%,var(--bd) 100%)`; };
  function simRange(v) {
    const age = Number(v.age), until = Number(v.until), max = Math.max(100, until);
    if (simAge === null || simAge < age || simAge > max) simAge = until;
    return { age, until, max };
  }
  function simTableHTML(v, to) {
    const rows = FHE.schedule(v, to);
    let ti = 0, to2 = 0;
    const body = rows.map(r => {
      ti += r.in; to2 += r.out;
      const cls = r.status === "Funded" ? "" : r.status === "Runs out" ? "sx-wa" : "sx-lo";
      return `<tr><td>${r.age}<small>${r.year}</small></td><td>${sh(r.in)}</td><td>${sh(r.out)}</td><td class="${cls}" title="Balance after this year: ${esc(simM(r.bal))}">${sh(r.bal)}<small>${r.status}</small></td></tr>`;
    }).join("");
    return `<div class="sx-tw rp2-tw"><table class="sx-t" aria-label="Year-by-year money in and out"><thead><tr><th scope="col">Age</th><th scope="col">In</th><th scope="col">Out</th><th scope="col">Left</th></tr></thead><tbody>${body}</tbody><tfoot><tr><td>Total</td><td>${sh(ti)}</td><td>${sh(to2)}</td><td></td></tr></tfoot></table></div>
<p class="sx-key">In = growth, other income and reserve interest (plus earnings and savings-fund interest while you are still earning). Out = household, college fees and weddings. Left = spendable money after that year, including the savings fund.</p>`;
  }
  function simHouseHTML(v, to) {
    const rows = FHE.schedule(v, to), last = rows[rows.length - 1];
    const annual = rows.length > 1 ? last.house : 12 * Number(v.monthly), total = rows.reduce((s, r) => s + r.house, 0);
    const out = rows.reduce((s, r) => s + r.out, 0), share = out > 0 ? total / out * 100 : 0;
    return `<div><small>Household at ${to}</small><b>${sh(annual / 12)}/mo</b></div><div><small>Total to ${to}</small><b>${sh(total)}</b></div><div><small>Share of spending</small><b>${share.toFixed(0)}%</b></div>`;
  }
  function simHTML(v) {
    const b = simRange(v);
    return `<section class="dz-card" id="fh-sim" aria-labelledby="fh-sim-h"><div class="dz-ch"><div><p class="dz-ey">Plan Simulation</p><h2 id="fh-sim-h">Adjust your goal assumptions</h2></div><span class="dz-tag dz-s">Interactive</span></div>
<div class="dz-ctl" style="grid-template-columns:1fr"><div class="dz-box"><div class="dz-bh"><label for="fh-ua" class="dz-ey">Show Plan Up To Age</label><output id="fh-ul" for="fh-ua" class="dz-pill" data-st="${simSt(v, simAge)}">Age ${simAge} · ${simAge - b.age} yrs</output></div><div class="stp"><button type="button" id="fh-um" aria-label="Decrease age by one year"${simAge <= b.age ? " disabled" : ""}>−</button><input id="fh-ua" type="range" min="${b.age}" max="${b.max}" step="1" value="${simAge}" data-st="${simSt(v, simAge)}" style="background:${simFill(simAge, b.age, b.max, v)}" aria-label="Show the plan up to this age"><button type="button" id="fh-up" aria-label="Increase age by one year"${simAge >= b.max ? " disabled" : ""}>+</button></div><div class="dz-rng"><span>${b.age} Yrs</span><span>Current: ${b.age}</span><span>${b.max} Yrs</span></div><div class="fh-exp" id="fh-exp" aria-live="polite">${simExpHTML(v, simAge)}</div></div></div>
<div id="fh-sim-tbl" aria-live="polite">${simTableHTML(v, simAge)}</div>
<div class="fh-hx" id="fh-sim-house" aria-live="polite">${simHouseHTML(v, simAge)}</div></section>`;
  }
  function simSet(a) {
    const sv = savedState();
    if (!sv) return;
    const b = simRange(sv.v);
    simAge = Math.min(b.max, Math.max(b.age, Math.round(a)));
    const $s = id => document.getElementById(id), ua = $s("fh-ua");
    if (!ua) return;
    const st0 = simSt(sv.v, simAge), pc = b.max > b.age ? (simAge - b.age) / (b.max - b.age) * 100 : 0;
    ua.value = simAge; ua.style.background = `linear-gradient(to right,var(--sl-${st0}) 0%,var(--sl-${st0}) ${pc}%,var(--bd) ${pc}%,var(--bd) 100%)`; ua.setAttribute("data-st", st0); const ul0 = $s("fh-ul"); if (ul0) ul0.setAttribute("data-st", st0);
    $s("fh-ul").textContent = `Age ${simAge} \u00b7 ${simAge - b.age} yrs`; const ex0 = $s("fh-exp"); if (ex0) ex0.innerHTML = simTr(simExpHTML(sv.v, simAge));
    $s("fh-um").disabled = simAge <= b.age; $s("fh-up").disabled = simAge >= b.max;
    const t = $s("fh-sim-tbl"), h = $s("fh-sim-house"), ys = $s("rp2-yy-s");
    if (t) t.innerHTML = simTr(simTableHTML(sv.v, simAge));
    if (h) h.innerHTML = simTr(simHouseHTML(sv.v, simAge));
    if (ys) ys.textContent = `to age ${simAge}`;
    document.querySelectorAll("[data-rp2-age]").forEach(c => c.setAttribute("aria-pressed", String(Number(c.dataset.rp2Age) === simAge)));
    allocRefresh(sv.v);
  }
  document.addEventListener("input", e => { if (e.target && e.target.id === "fh-ua") simSet(Number(e.target.value)); });
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("#fh-um,#fh-up");
    if (b && simAge !== null) simSet(simAge + (b.id === "fh-um" ? -1 : 1));
  });

  /* ---------- Fund Allocation: same donut + bars as the Dashboard's Asset Allocation, with Today / At age ----------
     "At age" follows the Plan Simulation slider. */
  let allocMode = "at";
  const ALLOC_COL = ["#1f6feb", "#2f9e44", "#d6336c", "#0d9488", "#8b5cf6", "#f08c00", "#868e96"];
  function allocHTML(v, cls) {
    simRange(v);
    const at = allocMode === "at", M = simM, age = Number(v.age);
    const items = FHE.bucketsAt(v, at ? simAge : null).map((x, i) => Object.assign({ c: ALLOC_COL[i % ALLOC_COL.length] }, x));
    const pos = items.filter(x => x.value > 0), neg = items.filter(x => x.value < -0.5), sp = pos.reduce((s, x) => s + x.value, 0);
    const total = items.reduce((s, x) => s + x.value, 0), pc = x => sp ? x / sp * 100 : 0;
    let acc = 0;
    const arcs = pos.map(x => { const s = pc(x.value), o = acc; acc += s; return `<circle cx="110" cy="110" r="82" fill="none" stroke="${x.c}" stroke-width="24" pathLength="100" stroke-dasharray="${Math.max(0, s - .4).toFixed(2)} ${(100 - Math.max(0, s - .4)).toFixed(2)}" stroke-dashoffset="${(-o).toFixed(2)}"><title>${esc(x.name)} ${s.toFixed(1)}%</title></circle>`; }).join("");
    const bars = pos.map(x => { const s = pc(x.value); return `<div><div class="dz-bt"><span class="dz-bn"><i style="background:${x.c}"></i>${esc(x.name)}</span><span class="dz-bp">${s.toFixed(1)}% <em>· ${M(x.value)}</em></span></div><div class="dz-bb" role="progressbar" aria-label="${esc(x.name)} share of total" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${s.toFixed(1)}"><i style="width:${s}%;background:${x.c}"></i></div></div>`; }).join("")
      + neg.map(x => `<div><div class="dz-bt"><span class="dz-bn"><i style="background:${x.c}"></i>${esc(x.name)}</span><span class="dz-bp dz-b">Shortfall <em>· (${M(-x.value)})</em></span></div><div class="dz-bb" aria-hidden="true"><i style="width:0"></i></div></div>`).join("");
    return `<section class="dz-card${cls ? " " + cls : ""}" id="fh-alloc" aria-labelledby="fh-alloc-h"><div class="dz-ch"><div><p class="dz-ey">Fund Allocation</p><h2 id="fh-alloc-h">Where your corpus is set aside</h2></div><div class="seg" role="group" aria-label="Show allocation for"><button type="button" data-fh-ab="now" aria-pressed="${!at}">Today</button><button type="button" data-fh-ab="at" aria-pressed="${at}">At age ${simAge}</button></div></div>
<div class="dz-al"><div class="dz-bars">${bars}</div>
<div class="dz-dn"><div class="dz-dw"><svg viewBox="0 0 220 220" role="img" aria-label="Corpus by purpose donut chart: ${pos.map(x => esc(x.name) + " " + pc(x.value).toFixed(0) + " percent").join(", ")}"><circle cx="110" cy="110" r="82" fill="none" stroke="var(--bd)" stroke-width="24"/>${total < -0.5 ? '<circle cx="110" cy="110" r="70" fill="#dc2626"/>' : ""}${arcs}</svg><div class="dz-dc${total < -0.5 ? " fh-neg" : ""}"><p class="dz-mini">${at ? "Projected" : "Today"}</p><p class="dz-dv">${M(total)}</p><p class="dz-sn">${at ? "at age " + simAge : "set aside today"}</p></div></div></div></div>
<p class="dz-fn">${at ? `Each purpose is carried to age ${simAge} with its own spending, fees and weddings at your assumed return. Move the Plan Simulation slider to change the age.` : "The amounts you set aside today, by purpose."}${neg.length ? " A shortfall means that purpose is underfunded by then." : ""}</p></section>`;
  }
  function allocRefresh(v) {
    const old = document.getElementById("fh-alloc");
    if (!old) return;
    const tmp = document.createElement("div"); tmp.innerHTML = simTr(allocHTML(v, ["fh-wide", "rp2-flat"].filter(c => old.classList.contains(c)).join(" ")));
    old.replaceWith(tmp.firstElementChild);
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-fh-ab]");
    if (!b) return;
    const sv = savedState();
    if (!sv) return;
    allocMode = b.dataset.fhAb === "now" ? "now" : "at";
    allocRefresh(sv.v);
  });

  /* ---------- Horizon Report (Reports tab): the whole Retirement plan, year by year ---------- */
  const hzNamedIncome = name => {
    const clean = String(name || "").trim().replace(/\s+income$/i, "").trim();
    if (/^rent$/i.test(clean)) return "Rental Income";
    if (/^agriculture$/i.test(clean)) return "Agriculture Income";
    const formatted = clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : "Other";
    return `${formatted} Income`;
  };
  function hzIncomeSources(v) {
    if (String(v.incomeOn) !== "1") return [];
    const count = Number(v.incomeCount);
    if (!Number.isSafeInteger(count) || count < 1) return [];
    const seen = new Map();
    return Array.from({ length: count }, (_, index) => {
      const k = index + 1, name = hzNamedIncome(v["incName" + k] || "Income Source " + k);
      const occurrences = (seen.get(name) || 0) + 1;
      seen.set(name, occurrences);
      return { k, label: name, occurrence: occurrences };
    });
  }
  function hzLumpSumSources(v) {
    const sources = FHE.lumpSumStreams(v).map(row => {
      const label = row.label ? `${row.label} Income` : `Lump Sum ${row.k} Income`;
      return { k: row.k, label };
    });
    const seen = new Map();
    return sources.map(source => {
      const occurrence = (seen.get(source.label) || 0) + 1;
      seen.set(source.label, occurrence);
      return Object.assign(source, { occurrence });
    });
  }
  function hzPolicySources() {
    const seen = new Map();
    const policies = FHE.policyStreams().map((stream, index) => {
      const name = String(stream.name || `Policy ${index + 1}`).replace(/^Policy:\s*/i, "").trim();
      const occurrences = (seen.get(name) || 0) + 1;
      seen.set(name, occurrences);
      return { k: stream.k, name, occurrence: occurrences };
    });
    const totals = new Map();
    policies.forEach(p => totals.set(p.name, (totals.get(p.name) || 0) + 1));
    return policies.map(p => ({ k: p.k, label: `${p.name} Payout${totals.get(p.name) > 1 ? ` ${p.occurrence}` : ""}` }));
  }
  function hzUniqueColumnLabels(groups) {
    const used = new Set(), occurrences = new Map();
    groups.forEach(group => group.cols.forEach(column => {
      const label = column.label;
      let n = occurrences.get(label) || 1, unique = label;
      while (used.has(unique)) unique = `${label} (${++n})`;
      occurrences.set(label, n);
      used.add(unique);
      column.label = unique;
    }));
    return groups;
  }
  function hzColumns(kids, earn, v) {
    const policies = (() => { try { return hzPolicySources(); } catch (e) { return []; } })();
    const sources = hzIncomeSources(v);
    const lumps = hzLumpSumSources(v);
    const incomeTotals = new Map();
    sources.forEach(s => incomeTotals.set(s.label, (incomeTotals.get(s.label) || 0) + 1));
    const lumpIncomeTotal = r => Object.values(r.lumpIncomeBySource || {}).reduce((total, amount) => total + amount, 0);
    const kid = (label, key, tone) => { const o = []; for (let c = 1; c <= kids; c++) o.push({ label: `Child ${c} ${label}`, get: r => r[key][c], zero: true, sum: tone === "expense", tone }); return o; };
    const g = [
      { title: "When", cols: [{ label: "Serial No", get: r => String(r.__i + 1), txt: 1, sno: 1 }, { label: "Year", get: r => String(r.year), txt: 1 }, { label: "Age at Year-End", get: r => String(r.age), txt: 1 },
        ...(earn ? [{ label: "Phase", get: r => r.phase, txt: 1 }] : []),
        { label: "Key Events", get: r => r.what, txt: 1, wide: 1 }] },
      { title: "Household living", cols: [{ label: "Monthly Household Expense", get: r => r.monthly, zero: true, tone: "expense" },
        { label: "Annual Household Expense", get: r => r.house, zero: true, sum: 1, tone: "expense" }] }
    ];
    if (kids) g.push({ title: "Kids — college & weddings", cols: kid("College Fees", "fee", "expense").concat(kid("Wedding Cost", "wed", "expense")) });
    g.push({ title: "Money out", cols: [{ label: "Total Expenses", get: r => r.spent, bold: 1, sum: 1, tone: "expense" },
      ...(lumps.length ? [{ label: "Lump Sums Spent", get: r => r.lumpSpent || 0, zero: true, sum: 1, tone: "expense" },
        { label: "Lump Sums Held Outside Corpus", get: r => r.lumpHeld || 0, zero: true, sum: 1, tone: "expense" }] : [])] });
    if (earn) g.push({ title: "Earning phase", cols: [
      { label: "Earnings Received", get: r => r.earn, zero: true, sum: 1, tone: "income" },
      { label: "Expenses Paid by Earnings & Savings", get: r => r.paidByEarn, zero: true, sum: 1, tone: "expense" },
      { label: "Expenses Paid from Corpus", get: r => r.fromCorpus, zero: true, sum: 1, tone: "expense" },
      { label: "Net Savings", get: r => r.netSaved, zero: true, sum: 1 },
      { label: "Savings fund at START", get: r => r.startS, zero: true },
      { label: "Savings Fund Interest", get: r => r.interestS, zero: true, sum: 1, tone: "income" },
      { label: "Savings fund at END", get: r => r.endS, zero: true },
      { label: "Savings Fund Added to Corpus", get: r => r.merged, zero: true, sum: 1, tone: "income" }] });
    g.push(
      { title: "Start", cols: [{ label: "Opening Corpus", get: r => r.start }] },
      { title: "Money coming in", cols: [{ label: "Investment Interest", get: r => r.interest, sum: 1, tone: "income" }, { label: "Emergency Fund Interest", get: r => r.reserveInterest, zero: true, sum: 1, tone: "income" },
        ...(sources.length ? sources.map(s => ({ label: `${s.label}${incomeTotals.get(s.label) > 1 ? ` ${s.occurrence}` : ""}`, get: r => r.incomeBySource && r.incomeBySource[s.k] || 0, zero: true, sum: 1, tone: "income" })) :
          [{ label: "Other Income", get: r => r.income - r.policy - lumpIncomeTotal(r), zero: true, sum: 1, tone: "income" }]),
        ...lumps.map(s => ({ label: `${s.label}${s.occurrence > 1 ? ` ${s.occurrence}` : ""}`, get: r => r.lumpIncomeBySource && r.lumpIncomeBySource[s.k] || 0, zero: true, sum: 1, tone: "income" })),
        ...(lumps.length ? [{ label: "Lump Sums Received", get: r => r.lumpReceived || 0, zero: true, sum: 1, tone: "income" },
          { label: "Lump Sum Principal Added to Closing Corpus", get: r => r.lumpAdded || 0, zero: true, sum: 1, tone: "income" }] : []),
        ...policies.map(p => ({ label: p.label, get: r => r.policyBySource && r.policyBySource[p.k] || 0, zero: true, sum: 1, tone: "income" })),
        { label: "Total Income", get: r => r.moneyIn, bold: 1, sum: 1, tone: "income" }] },
      { title: "End", cols: [{ label: "Closing Corpus", get: r => r.end, bold: 1 }, { label: "Funding Status", get: r => r.status, txt: 1, status: 1 }] });
    hzUniqueColumnLabels(g);
    return window.RCOLS && RCOLS.hzOrder ? RCOLS.hzOrder(g) : g;
  }
  const hzWhat = t => String(t) === "Regular year" ? esc(t) : String(t).split(" · ").map(e => `<span class="hz-ev">${esc(e)}</span>`).join(" · ");
  const hzMoney = (x, zero) => x === 0 && zero ? "—" : x < 0 ? `(${FHE.currency(-x)})` : FHE.currency(x);
  const hzEarn = v => FHE.earningYears(v) > 0;
  const hzKids = v => Number(v.children) === 1 || Number(v.children) === 2 ? Number(v.children) : 0;
  /* Column groups hidden on the Year-by-year report. Remembered per user in this browser, so they survive logout and login.
     The "When" group (S.No, Year, Age) always stays. */
  const HZ_PIN = "When";
  const hzVisible = (groups, hide) => groups.filter(g => g.title === HZ_PIN || !(hide || []).includes(g.title));
  const hzKey = () => "vr-hz-hide" + (typeof UK !== "undefined" && UK ? "-" + UK : "");
  const hzHide = () => {
    if (!Array.isArray(RP.hide)) { try { const a = JSON.parse(localStorage.getItem(hzKey()) || "[]"); RP.hide = Array.isArray(a) ? a.filter(x => typeof x === "string") : []; } catch (e) { RP.hide = []; } }
    return RP.hide;
  };
  const hzGroupNames = () => { try { const sv = savedState(); if (!sv || FHE.validateAll(sv.v).length) return []; return hzColumns(hzKids(sv.v), hzEarn(sv.v), sv.v).map(g => g.title).filter(t => t !== HZ_PIN); } catch (e) { return []; } };
  function hzColsDropdown(v, earn, allCols) {
    const all = (allCols || hzColumns(hzKids(v), earn, v)).filter(g => g.title !== HZ_PIN), hide = hzHide(), open = !!RP.cm;
    const shown = all.filter(g => !hide.includes(g.title)).length;
    const label = shown === all.length ? "All columns" : shown === 0 ? "Only year and age" : `${shown} of ${all.length} groups`;
    const chev = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    const items = all.map(g => `<label class="msd-i"><input type="checkbox" data-hzg="${esc(g.title)}"${hide.includes(g.title) ? "" : " checked"}><span>${esc(g.title)}</span><em>${g.cols.length}</em></label>`).join("");
    return `<div class="msd" data-hzcols><span class="msd-t">Columns</span><button type="button" class="msd-b" data-hzcb aria-haspopup="true" aria-expanded="${open}"><b>${label}</b>${chev}</button><div class="msd-p"${open ? "" : " hidden"} role="group" aria-label="Columns"><div class="msd-a"><button type="button" data-hzca="all">Select all</button><button type="button" data-hzca="none">Clear</button></div><div class="msd-l">${items}</div></div></div>`;
  }
  window.hzGroupTitles = () => { try { const sv = savedState(); if (!sv || FHE.validateAll(sv.v).length) return null; return hzColumns(hzKids(sv.v), hzEarn(sv.v), sv.v).map(x => x.title); } catch (e) { return null; } };
  function hzView() {
    const sv = savedState();
    if (!sv || FHE.validateAll(sv.v).length) return null;
    const v = sv.v, earn = hzEarn(v), allCols = hzColumns(hzKids(v), earn, v), vis = hzVisible(allCols, hzHide()), flat = [].concat(...vis.map(g => g.cols));
    const allRows = FHE.horizonReport(v).map((r, i) => (r.__i = i, r));
    let rows = allRows.slice();
    if (earn && (RP.ph === "Earning" || RP.ph === "Retired")) rows = rows.filter(r => r.phase === RP.ph);
    const q = String(RP.q || "").trim().toLowerCase().replace(/[₹,\s]/g, "");
    if (q) rows = rows.filter(r => flat.some(c => { if (c.sno) return false; const x = c.get(r); return (c.txt ? String(x) : hzMoney(x, c.zero) + " " + Math.round(x)).toLowerCase().replace(/[₹,\s()]/g, "").includes(q); }));
    const k = Number(RP.k);
    if (k >= 0 && flat[k]) {
      const g = flat[k].get, n = x => (isFinite(Number(x)) && String(x).trim() !== "" ? Number(x) : null);
      rows = rows.slice().sort((a, b) => { const x = g(a), y = g(b), nx = n(x), ny = n(y); return (nx !== null && ny !== null ? nx - ny : String(x).localeCompare(String(y))) * RP.d || a.__i - b.__i; });
    } else if (RP.d < 0) rows = rows.slice().reverse();
    return { v, flat, rows, allRows, cols: vis, allCols };
  }
  const hzC = x => { const a = Math.abs(x), n = a >= 1e7 ? (a / 1e7).toFixed(2) + " Cr" : a >= 1e5 ? (a / 1e5).toFixed(2) + " L" : null; return n ? (x < 0 ? "(₹" + n + ")" : "₹" + n) : hzMoney(x); };
  function hzPhaseBar(v, shown, allRows) {
    if (!hzEarn(v)) return "";
    const all = allRows || [], es = FHE.earningSummary(v), pre = all.filter(r => r.phase === "Earning"), sum = f => pre.reduce((t, r) => t + f(r), 0);
    const last = pre[pre.length - 1], M = x => hzC(x), c = (l, val) => `<div><small>${l}</small><b>${val}</b></div>`;
    return `<div class="mu" style="margin:6px 0 2px;font-size:12px">Pre-retirement plan: age ${es.from} to ${es.retire} (${es.years} year${es.years === 1 ? "" : "s"}), then retirement to ${es.until}. Use the phase filter to see one stage.</div>
<div class="hz-es">${c("Earnings over " + es.years + " yrs", M(sum(r => r.earn)))}${c("Spent over " + es.years + " yrs", M(sum(r => r.spent)))}${c("Paid from corpus", M(sum(r => r.fromCorpus)))}${c("Savings fund interest", M(sum(r => r.interestS)))}${c("Savings fund moved in", M(sum(r => r.merged)))}${c("Corpus at retirement", last ? M(last.end) : "—")}</div>`;
  }
  function hzTable(view) {
    const w = view || hzView();
    if (!w) return "";
    const { flat, rows } = w, sel = Number(RP.sel);
    if (!rows.length) return `<div class="mu" style="padding:14px">No rows match your search.</div>`;
    const h = flat.map((c, i) => { const on = Number(RP.k) === i; return `<th scope="col"${c.wide ? ' class="hz-w"' : ""} aria-sort="${on ? (RP.d > 0 ? "ascending" : "descending") : "none"}"><button type="button" data-hzk="${i}">${esc(c.label)}${on ? (RP.d > 0 ? " ▲" : " ▼") : ""}</button></th>`; }).join("");
    const fmtVal = (c, v) => (c.txt || c.status ? esc(v) : c.zero && v === 0 ? "—" : hzC(v));
    const retBlank = FHE.isBlank(w.v.retire), retNum = retBlank ? NaN : Number(w.v.retire);
    const isRet = r => !r.today && !retBlank && Number(r.age) === retNum ? " ret" : "";   // the year you retire: highlighted yellow
    const cell = (c, r, retCls) => {
      const v = c.get(r);
      const tone = c.tone ? ` hz-${c.tone}` : "";
      if (c.status) return `<td class="hz-s ${v === "Funded" ? "dz-o" : v === "Runs out" ? "dz-w" : "dz-b"}">${esc(v)}</td>`;
      if (c.txt) return `<td class="${c.wide ? "hz-w" : "hz-c"}${tone}">${c.wide ? hzWhat(v) : esc(v) + (c.label === "Age at Year-End" && retCls ? '<span class="rtg">Retired</span>' : "")}</td>`;
      return `<td class="${v < 0 ? "dz-b" : ""}${tone}" title="${esc(hzMoney(v, false))}">${fmtVal(c, v)}</td>`;
    };
    const body = rows.map(r => {
      const retCls = isRet(r), onCls = r.__i === sel ? " sel" : "";
      return `<tr data-hzr="${r.__i}" tabindex="0" class="${(onCls + retCls).trim()}">${flat.map(c => cell(c, r, retCls)).join("")}</tr>`;
    }).join("");
    const sumMap = new Map();
    const sum = c => { if (sumMap.has(c)) return sumMap.get(c); let t = 0; for (let j = 0; j < rows.length; j++) t += c.get(rows[j]); sumMap.set(c, t); return t; };
    const tot = `<tr class="hz-tot">${flat.map((c, i) => { if (i === 0) return '<td class="hz-c"></td>'; if (i === 1) return '<td class="hz-c">Total</td>'; if (!c.sum) return "<td></td>"; const s = sum(c); return `<td class="${c.tone ? `hz-${c.tone}` : ""}" title="${esc(hzMoney(s, false))}">${hzC(s)}</td>`; }).join("")}</tr>`;
    const skip = c => c.sno || c.wide || /^(Year|Age)/.test(c.label);
    const [cs, cy, ca] = [flat[0], flat[1], flat[2]], wide = flat.find(c => c.wide);
    // Phone cards: year, age and status up top, three key amounts, everything else under a tap-to-open "Breakdown".
    const byLabel = t => flat.find(c => c.label.indexOf(t) === 0), cSp = byLabel("Total Expenses"), cIn = byLabel("Total Income"), cEn = byLabel("Closing Corpus"), cSt = flat.find(c => c.status);
    const stCls = v => v === "Funded" ? "dz-o" : v === "Runs out" ? "dz-w" : "dz-b";
    const km = (l, x, neg, tone) => `<div><small>${l}</small><b class="${neg ? "dz-b" : tone ? `hz-${tone}` : ""}">${x}</b></div>`;
    const detailCols = flat.filter(c => !skip(c) && c !== cSp && c !== cIn && c !== cEn && c !== cSt);
    const cards = rows.map(r => {
      const retCls = isRet(r), onCls = r.__i === sel ? " sel" : "";
      const stVal = cSt ? cSt.get(r) : "", enVal = cEn ? cEn.get(r) : 0;
      return `<div class="hz-card${onCls}${retCls}" data-hzr="${r.__i}"><div class="hz-chd"><div class="hz-ct">${esc(cy.get(r))} \u00b7 Age ${esc(ca.get(r))}${retCls ? ' <span class="rtg">Retired</span>' : ""}</div>${cSt ? `<span class="hz-chip ${stCls(stVal)}">${esc(stVal)}</span>` : ""}</div>${wide ? `<div class="hz-cn">${hzWhat(wide.get(r))}</div>` : ""}
<div class="hz-km">${cSp ? km("Expenses", hzC(cSp.get(r)), false, "expense") : ""}${cIn ? km("Income", hzC(cIn.get(r)), false, "income") : ""}${cEn ? km("Closing Corpus", hzC(enVal), enVal < 0) : ""}</div>
<details class="hz-dt"><summary>Breakdown</summary>${detailCols.map(c => { const cv = c.get(r); return c.zero && cv === 0 ? "" : `<div class="hz-cr${c.bold ? " hz-b" : ""}"><span>${esc(c.label)}</span><span class="${cv < 0 ? "dz-b" : c.tone ? `hz-${c.tone}` : ""}">${fmtVal(c, cv)}</span></div>`; }).join("")}</details></div>`;
    }).join("")
      + `<div class="hz-card hz-ctot"><div class="hz-chd"><div class="hz-ct">Total</div></div><div class="hz-km">${cSp ? km("Expenses", hzC(sum(cSp)), false, "expense") : ""}${cIn ? km("Income", hzC(sum(cIn)), false, "income") : ""}</div><details class="hz-dt"><summary>Breakdown</summary>${flat.filter(c => c.sum && c !== cSp && c !== cIn).map(c => `<div class="hz-cr"><span>${esc(c.label)}</span><span class="${c.tone ? `hz-${c.tone}` : ""}">${hzC(sum(c))}</span></div>`).join("")}</details></div>`;
    return `<div class="hz-wrap"><table class="rt hz-t"><thead><tr>${h}</tr></thead><tbody>${body}</tbody><tfoot>${tot}</tfoot></table></div><div class="hz-cards">${cards}</div>`;
  }
  function hzFilters(v, allCols) {
    const earn = hzEarn(v), ph = [["all", "All years"], ["Earning", "Earning phase only"], ["Retired", "Retirement only"]];
    const phase = earn ? `<div class="msd"><span class="msd-t">Phase</span><select id="hzp" class="hz-ph" aria-label="Show phase">${ph.map(o => `<option value="${o[0]}"${(RP.ph || "all") === o[0] ? " selected" : ""}>${o[1]}</option>`).join("")}</select></div>` : "";
    return `<div class="msds hz-fr">${phase}${hzColsDropdown(v, earn, allCols)}</div>`;
  }
  window.hzReport = function () {
    const w = hzView();
    if (!w) return "";
    const opt = (val, cur, t) => `<option value="${val}"${String(cur) === String(val) ? " selected" : ""}>${t}</option>`;
    return `<div class="card"><div class="rph2" data-rpx><div class="rpt"><h2>Year-by-year plan</h2>${window.rptInfo("Click or tap a row to highlight it · click a column heading to sort · Freeze keeps the first columns in view while you scroll · amounts in ₹ Lakh / Crore (hover for the exact amount)", "About this table")}</div>${window.rptCsv ? window.rptCsv("hzcsv") : '<button type="button" id="hzcsv" class="vr-ib vr-ib-csv" title="Copy as CSV" aria-label="Copy as CSV"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg></button>'}</div>
${hzFilters(w.v, w.allCols)}
<div class="tb hz-tb"><input id="hzq" type="search" placeholder="Search year, age, amount…" aria-label="Search year by year plan" value="${esc(RP.q || "")}"><select id="hzs" aria-label="Sort by">${opt(-1, RP.k, "Sort: S.No")}${w.flat.map((c, i) => opt(i, RP.k, "Sort: " + esc(c.label))).join("")}</select><select id="fzs" aria-label="Freeze columns">${[["0", "Freeze: none"], ["2", "Freeze: Year"], ["3", "Freeze: Year + Ages"]].map(o => `<option value="${o[0]}"${(document.body.dataset.fz || "2") === o[0] ? " selected" : ""}>${o[1]}</option>`).join("")}</select><button type="button" id="hzd" aria-label="Toggle sort direction">${RP.d > 0 ? "▲" : "▼"}</button></div>
${hzPhaseBar(w.v, w.rows, w.allRows)}

<div id="hz-rows">${hzTable(w)}</div>
</div>`;
  };
  function hzRefresh() {
    const el = document.getElementById("hz-rows"), d = document.getElementById("hzd");
    if (el) el.innerHTML = hzTable();
    if (d) d.textContent = RP.d > 0 ? "▲" : "▼";
    const so = document.getElementById("hzs"), fz = document.getElementById("hzz");
    if (so) so.value = String(RP.k);
    if (fz) fz.value = String(RP.z);
  }
  document.addEventListener("input", e => { if (e.target && e.target.id === "hzq") { RP.q = e.target.value; hzRefresh(); } });
  document.addEventListener("change", e => {
    const t = e.target;
    if (t && t.id === "hzs") { RP.k = Number(t.value); hzRefresh(); }
    else if (t && t.id === "hzz") { RP.z = Number(t.value); hzRefresh(); }
    else if (t && t.id === "hzp") { RP.ph = t.value; hzRefresh(); }
  });
  document.addEventListener("click", e => {
    const t = e.target;
    if (!t.closest) return;
    if (t.closest("#hzd")) { RP.d = -RP.d; hzRefresh(); return; }
    const h = t.closest("[data-hzk]");
    if (h) { const i = Number(h.dataset.hzk); if (Number(RP.k) === i) RP.d = -RP.d; else { RP.k = i; RP.d = 1; } hzRefresh(); return; }
    const row = t.closest("#hz-rows [data-hzr]");
    if (row && !t.closest("button,a,input,select,summary,details")) {
      const i = Number(row.dataset.hzr), was = row.classList.contains("sel");
      document.querySelectorAll("#hz-rows .sel").forEach(x => x.classList.remove("sel"));
      RP.sel = was ? -1 : i;
      if (!was) document.querySelectorAll(`#hz-rows [data-hzr="${i}"]`).forEach(x => x.classList.add("sel"));
    }
  });
  document.addEventListener("keydown", e => { const x = e.target; if ((e.key === "Enter" || e.key === " ") && x && x.matches && x.matches("#hz-rows tr[data-hzr]")) { e.preventDefault(); x.click(); } });
  function hzRepaint() { const sec = document.querySelector(".hz-sec"); if (sec) sec.innerHTML = window.hzReport(); }
  function hzSetHide(list) {
    RP.hide = list; RP.k = -1; RP.d = 1;
    try { localStorage.setItem(hzKey(), JSON.stringify(list)); } catch (e) { /* storage unavailable: the choice lasts until reload */ }
    hzRepaint();
  }
  function hzMenu(open) {
    RP.cm = !!open;
    const b = document.querySelector("[data-hzcb]"); if (!b) return;
    b.setAttribute("aria-expanded", String(RP.cm));
    const p = b.parentNode.querySelector(".msd-p"); if (p) p.hidden = !RP.cm;
  }
  document.addEventListener("click", e => {
    const t = e.target; if (!t || !t.closest) return;
    if (t.closest("[data-hzcb]")) { hzMenu(!RP.cm); return; }
    const a = t.closest("[data-hzca]");
    if (a) { hzSetHide(a.dataset.hzca === "all" ? [] : hzGroupNames()); return; }
    if (RP.cm && !t.closest("[data-hzcols]")) hzMenu(false);
  });
  document.addEventListener("change", e => {
    const t = e.target; if (!t || !t.matches || !t.matches("[data-hzg]")) return;
    const g = t.dataset.hzg, off = new Set(hzHide());
    if (t.checked) off.delete(g); else off.add(g);
    hzSetHide(Array.from(off));
    const again = Array.from(document.querySelectorAll("[data-hzg]")).find(x => x.dataset.hzg === g);
    if (again) again.focus();
  });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape" || !RP.cm) return;
    hzMenu(false); e.stopPropagation();
    const b = document.querySelector("[data-hzcb]"); if (b) b.focus();
  }, true);
  function hzCSV() {
    const w = hzView(), q = x => '"' + String(x).replace(/"/g, '""') + '"';
    return [w.flat.map(c => q(c.label)).join(",")].concat(w.rows.map(r => w.flat.map(c => c.txt ? q(c.get(r)) : Math.round(c.get(r))).join(","))).join("\n");
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("#hzcsv,[data-hz-go]");
    if (!b) return;
    if (b.id === "hzcsv") {
      const csv = hzCSV();
      if (typeof text === "function") text("Year By Year Status CSV", csv);
      else if (navigator.clipboard) navigator.clipboard.writeText(csv).catch(() => {});
    } else if (typeof UI !== "undefined" && typeof render === "function") { UI.tab = "Retirement planner"; render(); }
  });

  /* Retirement planner sub-tabs, like Goal Planner's: Plan | Report (> Year by Year) */
  const RP = window.RPUI = window.RPUI || { tab: "status", rv: "clients", q: "", k: -1, d: 1, z: 0, sel: -1 };
  const rpBar = (id, label, items, cur) => `<div class="seg gpb rpb" role="group" aria-label="${label}">` + items.map(i => `<button type="button" data-rp="${id}:${i[0]}" aria-pressed="${i[0] === cur}">${i[1]}</button>`).join("") + `</div>`;
  document.addEventListener("click", e => {
    const x = e.target.closest && e.target.closest("[data-rp]");
    if (!x) return;
    const [k, v] = x.dataset.rp.split(":");
    RP[k === "tab" ? "tab" : "rv"] = v;
    if (typeof render === "function") { render(); window.scrollTo(0, 0); }
  });
  /* ---------- Retirement planner page (mobile-first): status -> target meter -> 4 metrics -> upcoming events -> explore + bottom bar ---------- */
  function rp2Nav(cur) {
    const it = (ic, label, attrs, on) => `<button type="button" ${attrs}${on ? ' aria-current="page"' : ""}><span aria-hidden="true">${ic}</span><span>${label}</span></button>`;
    return `<div class="rp2-nav" role="navigation" aria-label="Retirement Planner">` + it("\ud83d\udcca", "Summary", 'data-rp="tab:status"', cur === "status") +
      it("\u270f\ufe0f", "Edit Inputs", 'data-fh-open="status"', false) + it("\ud83c\udfaf", "Goals", 'data-fh-open="milestones"', false) +
      it("\ud83d\udcc4", "Reports", 'data-rp="tab:report"', cur === "report") + `</div>`;
  }
  function rp2Chips(v) {
    const b = simRange(v), m = new Map(), add = (a, l) => { if (Number.isFinite(a) && a >= b.age && a <= b.max && !m.has(a)) m.set(a, l); };
    add(b.age, "Today");
    if (!FHE.isBlank(v.retire)) add(Number(v.retire), `Retire ${Number(v.retire)}`);
    add(b.until, `Plan end ${b.until}`);
    [60, 65, 70, 75, 80, 85, 90, 100].forEach(a => add(a, `Age ${a}`));
    return Array.from(m.keys()).sort((x, y) => x - y).map(a => `<button type="button" data-rp2-age="${a}" aria-pressed="${a === simAge}">${esc(m.get(a))}</button>`).join("");
  }
  function rp2Body(sv) {
    const v = sv.v, r = FHE.calculate(v), b = simRange(v);
    ensureSxCss();
    const P = sxParts(v, r, true), year = new Date().getFullYear();
    const n = Number(v.children) === 1 || Number(v.children) === 2 ? Number(v.children) : 0;
    const cover = r.needed > 0 ? r.available / r.needed * 100 : 100;
    const st = cover >= 100 ? ["On Track", "ok"] : cover >= 75 ? ["Within Reach", "mid"] : ["Off Track", "bad"];
    const sgn = x => (x < 0 ? "\u2212" : "+") + sh(Math.abs(x));
    const runs = r.plan.runout !== null, mx = Math.max(100, cover);
    const when = sv.t ? new Date(sv.t).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "";
    const status = `<section class="rp2-st" aria-label="Plan status"><div class="rp2-sr"><span class="rp2-dot rp2-${st[1]}" aria-hidden="true"></span><b>${st[0]}</b><span class="rp2-am rp2-${st[1]}">(${sgn(r.surplus)})</span>${when ? `<small class="rp2-sv">${sv.rep ? "Final report" : "Saved"} \u00b7 ${esc(when)}</small>` : ""}</div><small>${runs ? `Money runs out around age ${r.plan.runout}` : `Money lasts beyond age ${b.until}`}</small></section>`;
    const meter = `<section class="rp2-mt" aria-label="Funding target"><div class="rp2-mh"><span>Funding target</span><b>${cover.toFixed(0)}% funded</b></div>
<div class="rp2-bar rp2-${st[1]}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, cover).toFixed(0)}"><i style="width:${(cover / mx * 100).toFixed(1)}%"></i><s style="left:${(100 / mx * 100).toFixed(1)}%"></s></div>
<div class="rp2-ms"><span>${sh(r.available)} corpus</span><span>${sh(r.needed)} needed</span></div></section>`;

    const monthly = Number(v.monthly), sch = FHE.schedule(v, b.until), endHouse = sch.length > 1 ? sch[sch.length - 1].house / 12 : monthly;
    const passive = (Number(v.income) || 0) / 12 + Number(v.buffer) * Number(v.bufferRoi) / 100 / 12;
    const kr = r.rows.filter(x => x.name.indexOf("Child") === 0), kSet = kr.reduce((t, x) => t + x.setAside, 0), kNeed = kr.reduce((t, x) => t + x.needed, 0);
    const tile = (open, label, val, sub, cls) => `<button type="button" class="rp2-tile" data-rp2-open="${open}"><small>${label}</small><b class="${cls || ""}">${val}</b><small>${sub}</small></button>`;
    const tiles = `<section class="rp2-grid" aria-label="Key numbers">` +
      tile("yy", "Monthly need", `${sh(monthly)}/mo`, `${sh(endHouse)}/mo by ${b.until}`) +
      tile("yy", "Passive income", `${sh(passive)}/mo`, "income + reserve interest") +
      tile("kids", "Kids goals", n ? sh(kSet) : "None", n ? `needs ${sh(kNeed)} today` : "no children included") +
      tile("fund", "Net surplus", sgn(r.surplus), "corpus minus need", r.surplus >= 0 ? "sx-hi" : "sx-lo") + `</section>`;

    const evs = planEvents(v).slice(0, 4);
    const events = `<section aria-label="Upcoming events"><h3 class="rp2-h">Upcoming events</h3>` + (evs.length ? `<ul class="rp2-ev">` + evs.map(e => `<li><span class="rp2-ey"><b>${e.year}</b><small>Age ${e.age}</small></span><span>${esc(e.what)}</span></li>`).join("") + `</ul>` : `<p class="sx-empty">No upcoming events.</p>`) +
      `<button type="button" class="rp2-more" data-fh-open="milestones">All goals and timeline \u2192</button></section>`;

    const fundRows = r.rows.map(x => { const g = x.setAside - x.needed, tot = x.name === "TOTAL"; return `<tr${tot ? ' class="rp2-tot"' : ""}><td>${esc(tot ? "Total" : x.name)}</td><td>${sh(x.setAside)}</td><td>${sh(x.needed)}</td><td class="${tot && x.needed === undefined ? "" : g < -0.5 ? "sx-lo" : "sx-hi"}">${tot ? sgn(r.surplus) : (g < 0 ? "\u2212" : "+") + sh(Math.abs(g))}</td></tr>`; }).join("");
    const acc = (id, title, sub, body, open) => `<details class="rp2-ac" id="rp2-ac-${id}"${open ? " open" : ""}><summary><span>${title}</span><small${id === "yy" ? ' id="rp2-yy-s"' : ""}>${sub}</small></summary><div class="rp2-ab">${body}</div></details>`;
    const stSim = simSt(v, simAge), pcSim = b.max > b.age ? (simAge - b.age) / (b.max - b.age) * 100 : 0;
    const slider = `<div class="rp2-sl"><button type="button" id="fh-um" aria-label="Decrease age by one year"${simAge <= b.age ? " disabled" : ""}>\u2212</button><input id="fh-ua" type="range" min="${b.age}" max="${b.max}" step="1" value="${simAge}" data-st="${stSim}" style="background:linear-gradient(to right,var(--sl-${stSim}) 0%,var(--sl-${stSim}) ${pcSim}%,var(--bd) ${pcSim}%,var(--bd) 100%)" aria-label="Show the plan up to this age"><button type="button" id="fh-up" aria-label="Increase age by one year"${simAge >= b.max ? " disabled" : ""}>+</button></div><output id="fh-ul" for="fh-ua" class="rp2-ol" data-st="${stSim}">Age ${simAge} \u00b7 ${simAge - b.age} yrs</output><div class="fh-exp" id="fh-exp" aria-live="polite">${simExpHTML(v, simAge)}</div>`;
    const explore = `<section aria-label="Explore the plan"><h3 class="rp2-h">Explore</h3><div class="rp2-chips" role="group" aria-label="Show plan up to age">${rp2Chips(v)}</div>${slider}
${acc("yy", "Year by year", `to age ${simAge}`, `<div id="fh-sim-tbl" aria-live="polite">${simTableHTML(v, simAge)}</div><div class="rp2-hs" id="fh-sim-house" aria-live="polite">${simHouseHTML(v, simAge)}</div>`)}
${acc("kids", "Kids goals", n ? `${sh(kSet)} set aside` : "none", P.kids)}
${acc("fund", "Funding breakdown", `${sgn(r.surplus)}`, `<div class="sx-tw"><table class="sx-t"><thead><tr><th scope="col">Purpose</th><th scope="col">Set aside</th><th scope="col">Need now</th><th scope="col">Gap</th></tr></thead><tbody>${fundRows}</tbody></table></div><p class="sx-key">${esc(r.explanation)}</p>`)}
${acc("alloc", "Fund allocation", "today and by age", `<div id="dsh" class="fh-dsh rp2-dsh">${allocHTML(v, "rp2-flat")}</div>`)}</section>`;
    return `<div class="sx rp2">${status}${meter}${ptHTML(v)}${tiles}${events}${explore}</div>`;
  }
  /* ---------- Client profiles (build 79) ----------
     S.fhp = { active: "<id>", profiles: { "<id>": { name, v, t, rep, created } } } holds one full retirement plan per person.
     S.fh stays the ACTIVE person's plan (a mirror), so every existing view, calculation and the cloud sync keep working unchanged.
     Saving a plan writes it to the active profile; switching copies that profile into S.fh and reloads the planner. */
  const FHP_MAX = 30;
  const fhpSlug = n => String(n).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24) || "client";
  const fhpName = n => String(n == null ? "" : n).replace(/\s+/g, " ").trim().slice(0, 30);
  function fhpDefaultName() {
    try { const m = S.members && S.members[0], nm = m && fhpName(m.name); if (nm && nm.toLowerCase() !== "self") return nm; } catch (e) { /* use the fallback */ }
    return "My plan";
  }
  function fhpNewValues() {                       // a complete plan with the app's default retirement values
    const d = {}; for (const f of FHE.FIELDS) d[f.id] = String(f.initial);
    const a = FHE.defaultAllocation(Number(d.corpus), 2) || {};
    for (const k of Object.keys(a)) d[k] = String(a[k]);
    return d;
  }
  const fhpAutoPlaceholder = p => !!(p && p.auto && !p.v && (!p.plans || !Object.keys(p.plans).length));
  function fhpNextPlanId(plans) {
    let i = 1;
    while (("plan-" + i) in Object.prototype || Object.prototype.hasOwnProperty.call(plans, "plan-" + i)) i++;
    return "plan-" + i;
  }
  function fhpEnsurePlans(pr) {
    if (pr.plans && typeof pr.plans === "object" && Object.keys(pr.plans).length) return pr.plans;
    pr.plans = {};
    if (pr.v) {
      const done = FHE.validateAll(pr.v).length === 0;
      pr.plans["plan-1"] = {
        name: "Retirement Plan 1",
        v: Object.assign({}, pr.v),
        t: pr.t || Date.now(),
        rep: pr.rep ? 1 : 0,
        step: done ? "review" : "family",
        status: done ? "completed" : "draft",
        created: pr.created || pr.t || Date.now()
      };
      pr.activePlan = "plan-1";
    }
    return pr.plans;
  }
  function fhpClientPlans(pr) {
    if (!pr || typeof pr !== "object") return [];
    if (pr.plans && typeof pr.plans === "object") {
      const keys = Object.keys(pr.plans);
      if (keys.length) {
        const ap = pr.activePlan && Object.prototype.hasOwnProperty.call(pr.plans, pr.activePlan) ? pr.activePlan : keys[0];
        return keys.map((pid, idx) => {
          const pl = pr.plans[pid];
          return {
            id: pid,
            name: (pl && pl.name) || ("Retirement Plan " + (idx + 1)),
            v: pl && pl.v ? pl.v : null,
            t: (pl && pl.t) || 0,
            rep: pl && pl.rep ? 1 : 0,
            step: (pl && pl.step) || "family",
            status: pl && pl.status === "completed" ? "completed" : "draft",
            created: (pl && pl.created) || 0,
            active: pid === ap
          };
        });
      }
    }
    if (pr.v) {
      const done = FHE.validateAll(pr.v).length === 0;
      return [{ id: "plan-1", name: "Retirement Plan 1", v: pr.v, t: pr.t || 0, rep: pr.rep ? 1 : 0, step: done ? "review" : "family", status: done ? "completed" : "draft", created: pr.created || pr.t || 0, active: true }];
    }
    return [];
  }
  function fhpActivePlanMeta(pr) {
    const list = fhpClientPlans(pr);
    return list.find(x => x.active) || list[0] || null;
  }
  function fhpEnsure() {
    if (typeof S === "undefined" || !S) return null;
    let P = S.fhp;
    if (!P || typeof P !== "object" || !P.profiles || !Object.keys(P.profiles).length) {
      const nm = fhpDefaultName(), id = fhpSlug(nm);
      const cur = S.fh && S.fh.v ? { v: Object.assign({}, S.fh.v), t: S.fh.t || 0, rep: S.fh.rep ? 1 : 0 } : { v: null, t: 0, rep: 0, auto: 1 };
      P = S.fhp = { active: id, profiles: { [id]: Object.assign({ name: nm, created: Date.now() }, cur) } };
    }
    if (!Object.prototype.hasOwnProperty.call(P.profiles, P.active)) P.active = Object.keys(P.profiles)[0];
    return P;
  }
  function fhpStore(opts) {                           // the saved plan (S.fh) goes into the active profile & multi-plan store
    const P = fhpEnsure();
    if (!P || !S.fh) return;
    const cid = (opts && opts.clientId && P.profiles[opts.clientId]) ? opts.clientId : P.active;
    const pr = P.profiles[cid];
    if (!pr) return;
    delete pr.auto;
    const t = (opts && opts.t) || S.fh.t || Date.now();
    const rep = S.fh.rep ? 1 : 0;
    const useMulti = !!(opts && (opts.isNewPlan || opts.status === "draft" || opts.planName || (pr.plans && Object.keys(pr.plans).length) || FH.planId));
    if (useMulti) {
      const plans = fhpEnsurePlans(pr);
      let pid = (opts && opts.isNewPlan)
        ? ((FH.planId && plans[FH.planId]) ? FH.planId : fhpNextPlanId(plans))
        : ((FH.planId && plans[FH.planId]) ? FH.planId : (pr.activePlan && plans[pr.activePlan] ? pr.activePlan : fhpNextPlanId(plans)));
      const prev = plans[pid];
      const count = Object.keys(plans).length;
      const defaultName = prev && prev.name ? prev.name : ("Retirement Plan " + (count + (prev ? 0 : 1)));
      const pName = String((opts && opts.planName) || defaultName).replace(/\s+/g, " ").trim().slice(0, 40) || defaultName;
      plans[pid] = {
        name: pName,
        v: Object.assign({}, S.fh.v),
        t,
        rep,
        step: (opts && opts.step) || FH.step || "family",
        status: (opts && opts.status === "draft") ? "draft" : "completed",
        created: (prev && prev.created) || t
      };
      pr.activePlan = pid;
      FH.planId = pid;
      P.active = cid;
    }
    pr.v = Object.assign({}, S.fh.v);
    pr.t = t;
    pr.rep = rep;
  }
  const fhpList = () => { const P = fhpEnsure(); return P ? Object.keys(P.profiles).map(id => Object.assign({ id, active: id === P.active }, P.profiles[id])) : []; };
  const fhpRealClients = () => fhpList().filter(p => !fhpAutoPlaceholder(p));
  /* Handed to the Policies module (VRPolicy.plannerClients / policiesFor), like window.gppClientList for the Goal Planner. Calling it also creates
     the first retirement profile when the planner has not been opened yet, so Policies can share payouts with it and the planner counts them. */
  window.fhpClientList = () => fhpList().map(p => ({ id: p.id, name: p.name }));
  const fhpUniqueId = (name, P) => { let base = fhpSlug(name), id = base, i = 2; while (id in Object.prototype || Object.prototype.hasOwnProperty.call(P.profiles, id)) id = base.slice(0, 20) + "-" + i++; return id; };
  const fhpTaken = (name, P, exceptId) => Object.keys(P.profiles).some(id => id !== exceptId && !fhpAutoPlaceholder(P.profiles[id]) && P.profiles[id].name.toLowerCase() === name.toLowerCase());

  let fhpDrawerOpen = false, fhpCloseTimer = 0, fhpCmpSel = [], fhpCmpMode = false, fhpDetOpen = {}, fhpQuery = "", fhpReturnFocusId = "fhp-sel";
  let fhpInMutation = false, fhpInlineVer = 0, fhpOpenKebab = null, fhpRepositionRaf = 0;

  function fhpResetWizardBuffers() {
    FH.v = null; FH.step = "family"; FH.house = "expenses"; FH.plan = "ready";
    FH.incEdit = 0; FH.incNew = 0; FH.incUndo = null; FH.lumpEdit = 0; FH.lumpNew = 0; FH.lumpUndo = null;
    FH.sel = { college: 1, weddings: 1 }; FH.sig = ""; FH.mode = "wizard"; FH.doneAt = 0; FH.lumpRange = "";
    FH.dirty = false; FH.freshPlan = false; FH.pendingNewPlan = null;
  }
  function fhpSelectPlan(clientId, planId, toPlan) {
    const P = fhpEnsure();
    if (!P || !Object.prototype.hasOwnProperty.call(P.profiles, clientId)) return false;
    const pr = P.profiles[clientId];
    const plans = fhpEnsurePlans(pr);
    if (!plans[planId]) return false;
    P.active = clientId;
    pr.activePlan = planId;
    const pl = plans[planId];
    pr.v = pl.v ? Object.assign({}, pl.v) : null;
    pr.t = pl.t || 0;
    pr.rep = pl.rep ? 1 : 0;
    delete pr.auto;
    S.fh = pr.v ? { v: Object.assign({}, pr.v), t: pr.t, rep: pr.rep } : null;
    if (typeof save === "function") save();
    fhpResetWizardBuffers();
    FH.planId = planId;
    FH.step = pl.step || "family";
    memo = { key: "", r: null }; simAge = null; RPT.tab = null;
    hpReset();
    syncFromState();
    FH.step = pl.step || "family";
    if (toPlan) RP.tab = "status";
    fhpInlineVer++;
    if (typeof render === "function") render();
    return true;
  }
  function fhpSwitch(id, toPlan) {
    const P = fhpEnsure();
    if (!P || !Object.prototype.hasOwnProperty.call(P.profiles, id)) return false;
    P.active = id;
    const q = P.profiles[id];
    const actMeta = fhpActivePlanMeta(q);
    if (actMeta && actMeta.v) {
      q.v = Object.assign({}, actMeta.v);
      q.t = actMeta.t || q.t || 0;
      q.rep = actMeta.rep ? 1 : 0;
    }
    S.fh = q.v ? { v: Object.assign({}, q.v), t: q.t || 0, rep: q.rep ? 1 : 0 } : null;
    if (typeof save === "function") save();
    fhpResetWizardBuffers();
    FH.planId = actMeta ? actMeta.id : (q.activePlan || null);
    memo = { key: "", r: null }; simAge = null; RPT.tab = null;
    hpReset();
    syncFromState();
    if (actMeta && actMeta.step && actMeta.status === "draft") FH.step = actMeta.step;
    if (toPlan) RP.tab = "status";
    fhpInlineVer++;
    if (typeof render === "function") render();
    return true;
  }
  function fhpCreateClientOnly(name) {
    const P = fhpEnsure(), nm = fhpName(name);
    if (!P) return { err: "Could not add the client." };
    if (!nm) return { err: "Enter a client name." };
    const realKeys = Object.keys(P.profiles).filter(k => !fhpAutoPlaceholder(P.profiles[k]));
    if (realKeys.length >= FHP_MAX) return { err: `You can keep up to ${FHP_MAX} clients.` };
    if (fhpTaken(nm, P)) return { err: "A client with this name already exists." };
    const allKeys = Object.keys(P.profiles);
    if (allKeys.length === 1 && fhpAutoPlaceholder(P.profiles[allKeys[0]])) delete P.profiles[allKeys[0]];
    const id = fhpUniqueId(nm, P);
    P.profiles[id] = { name: nm, v: null, t: 0, rep: 0, created: Date.now() };
    P.active = id;
    S.fh = null;
    if (typeof save === "function") save();
    fhpInlineVer++;
    return { err: "", id, name: nm };
  }
  function fhpAdd(name) {
    const r = fhpCreateClientOnly(name);
    if (r.err) return r.err;
    fhpSwitch(r.id, true);
    return "";
  }
  function fhpRename(id, name) {
    const P = fhpEnsure(), nm = fhpName(name);
    if (!P || !P.profiles[id]) return "Could not rename.";
    if (!nm) return "Enter a name.";
    if (fhpTaken(nm, P, id)) return "A person with this name already exists.";
    P.profiles[id].name = nm;
    delete P.profiles[id].auto;
    fhpInlineVer++;
    if (typeof save === "function") save(); if (typeof render === "function") render();
    return "";
  }
  function fhpDuplicate(id) {
    const P = fhpEnsure();
    if (!P || !P.profiles[id] || Object.keys(P.profiles).length >= FHP_MAX) return null;
    const src = P.profiles[id]; let nm = fhpName(src.name + " (copy)"), i = 2;
    while (fhpTaken(nm, P)) nm = fhpName(src.name).slice(0, 24) + " (copy " + i++ + ")";
    const nid = fhpUniqueId(nm, P);
    const rec = { name: nm, v: src.v ? Object.assign({}, src.v) : null, t: src.t || 0, rep: src.rep ? 1 : 0, hold: src.hold ? JSON.parse(JSON.stringify(src.hold)) : undefined, created: Date.now() };
    if (src.plans) { rec.plans = JSON.parse(JSON.stringify(src.plans)); rec.activePlan = src.activePlan; }
    P.profiles[nid] = rec;
    fhpInlineVer++;
    if (typeof save === "function") save();
    fhpInMutation = true;
    try { if (typeof render === "function") render(); } finally { fhpInMutation = false; }
    fhpSyncOpenViews();
    return nm;
  }
  function fhpDelete(id) {
    const P = fhpEnsure();
    if (!P || !P.profiles[id] || Object.keys(P.profiles).length < 2) return null;
    const snap = P.profiles[id], wasActive = P.active === id;
    delete P.profiles[id];
    fhpCmpSel = fhpCmpSel.filter(x => x !== id);
    delete fhpDetOpen[id];
    fhpInlineVer++;
    fhpInMutation = true;
    try {
      if (wasActive) fhpSwitch(Object.keys(P.profiles)[0], false);
      else { if (typeof save === "function") save(); if (typeof render === "function") render(); }
    } finally { fhpInMutation = false; }
    fhpSyncOpenViews();
    return { id, snap, wasActive };
  }
  function fhpRestore(x) {
    const P = fhpEnsure(); if (!P || !x || P.profiles[x.id]) return;
    P.profiles[x.id] = x.snap;
    fhpInlineVer++;
    fhpInMutation = true;
    try {
      if (x.wasActive) fhpSwitch(x.id, false);
      else { if (typeof save === "function") save(); if (typeof render === "function") render(); }
    } finally { fhpInMutation = false; }
    fhpSyncOpenViews();
  }

  /* Sample clients for validation: five complete plans that cover different situations. Adds only the names that are not there yet. */
  const FHP_SAMPLES = [
    { name: "Shishir", o: { age: 48, children: 2, childAge1: 17, classToday1: 12, weddingAge1: 28, childAge2: 14, classToday2: 9, weddingAge2: 28, retire: 55, until: 74, corpus: 30000000, monthly: 112000, preEarn: 2000000, feeYears1: 4, feeYears2: 7, weddingYears1: 11, weddingYears2: 14 } },
    { name: "Deepak", o: { age: 45, children: 1, childAge1: 10, classToday1: 5, weddingAge1: 27, retire: 60, until: 85, corpus: 10000000, roi: 9, monthly: 90000, preEarn: 1600000, preRoi: 6, feeYears1: 11, annualFee1: 300000, weddingYears1: 17, weddingCost1: 2500000 } },
    { name: "Dharam", o: { age: 58, children: 0, retire: 60, until: 90, corpus: 50000000, monthly: 150000, preEarn: 3000000, inc: { amt: 600000, growth: 4, years: 15 }, reduceAge: 75, reducePercent: 20 } },
    { name: "Meera", o: { age: 40, children: 2, childAge1: 12, classToday1: 7, weddingAge1: 26, childAge2: 8, classToday2: 3, weddingAge2: 26, retire: 55, until: 85, corpus: 12000000, monthly: 75000, preEarn: 1800000, houseInflation: 6, feeYears1: 9, feeYears2: 13, weddingYears1: 14, weddingYears2: 18 } },
    { name: "Arjun", o: { age: 62, children: 1, childAge1: 26, classToday1: 12, weddingAge1: 30, retire: 62, preOn: 0, until: 88, corpus: 40000000, monthly: 120000, inc: { amt: 600000, growth: 0, years: 26 }, feeYears1: 0, annualFee1: 0, weddingYears1: 4 } }
  ];
  function fhpLoadSamples() {
    const P = fhpEnsure(); if (!P) return 0;
    let added = 0;
    for (const sm of FHP_SAMPLES) {
      if (Object.keys(P.profiles).length >= FHP_MAX || fhpTaken(sm.name, P)) continue;
      const v = {}; for (const f of FHE.FIELDS) v[f.id] = String(f.initial);
      Object.assign(v, Object.fromEntries(Object.entries(sm.o).filter(([k]) => k !== "inc").map(([k, x]) => [k, String(x)])));
      if (sm.o.inc) { const w = FHE.incomeWindow({ age: "0", until: String(sm.o.inc.years) }); Object.assign(v, { incomeOn: "1", incomeCount: "1", incName1: "Rent", incAmt1: String(sm.o.inc.amt), incGrowth1: String(sm.o.inc.growth), incFrom1: w.from, incTo1: w.to }); }
      const a = FHE.defaultAllocation(Number(v.corpus), Number(v.children)) || {};
      for (const k of Object.keys(a)) if (!(k in sm.o)) v[k] = String(a[k]);
      if (FHE.validateAll(v).length) continue;                    // never store an incomplete sample
      const allKeys = Object.keys(P.profiles);
      if (allKeys.length === 1 && fhpAutoPlaceholder(P.profiles[allKeys[0]])) delete P.profiles[allKeys[0]];
      const sid = fhpUniqueId(sm.name, P);
      P.profiles[sid] = { name: sm.name, v, t: Date.now(), rep: 0, created: Date.now() };
      if (!P.profiles[P.active]) P.active = sid;
      added++;
    }
    if (!added) return 0;
    fhpInlineVer++;
    if (typeof save === "function") save();
    fhpInMutation = true;
    try { if (typeof render === "function") render(); } finally { fhpInMutation = false; }
    fhpSyncOpenViews();
    return added;
  }

  /* top bar: client switcher + "+ Add Person" (shown on the Retirement Planner screens) */
  window.fhpBar = function () {
    const el = document.getElementById("fhp"); if (!el) return;
    if (typeof UI !== "undefined" && (UI.tab === "Dashboard" || (UI.tab === "Holdings" && UI.hv == null && (!document.querySelector || document.querySelector("#m .hp-head"))) || (UI.tab === "Reports" && (!UI.rv || UI.rv === "year") && document.querySelector && document.querySelector("#m .ap-head"))) && typeof window.gppDashClient === "function") { el.hidden = true; el.innerHTML = ""; return; }
    if (typeof GP !== "undefined" && typeof UI !== "undefined" && GP.includes(UI.tab) && typeof window.gppBarHTML === "function") { el.hidden = false; el.innerHTML = window.gppBarHTML(true); return; }
    if (typeof UI !== "undefined" && UI.tab === "Retirement planner" && (RP.tab === "start" || RP.tab !== "report")) {
      fhpEnsure();
      if (RP.tab === "start" || String((fhpList().find(p => p.active) || { name: "" }).name || "").trim()) { el.hidden = true; el.innerHTML = ""; return; }
    }
    const on = typeof UI !== "undefined" && (UI.tab === "Retirement planner" || UI.tab === "RP Reports");
    const P = on ? fhpEnsure() : null;
    el.hidden = !P; if (!P) return;
    el.innerHTML = fhpBarHTML(true);
  };
  /* the same control: in the top bar (id fhp-sel) and, on phones where the top bar has no room, at the top of the page */
  /* ---- Current Corpus from Goal Planner holdings: "View holdings" link on the Current Corpus field.
     The holdings of the Goal Planner client with the same name are listed with check boxes; the ticked ones add up to Current Corpus.
     Read-only for the Goal Planner. The ticked ids are kept on the Retirement client (S.fhp.profiles[id].hold), inside the existing saved state. ---- */
  const HP = { open: false };
  const hpM = x => { const M0 = typeof cr === "function" ? cr : FHE.currency; return String(M0(x)).replace("\u20b9 ", "\u20b9"); };
  function hpHead(id, label) {
    return `<div class="fh-hrow"><label for="${id}">${label}</label><button type="button" class="fh-hlink" data-fh-hold="toggle" aria-expanded="false" aria-controls="fh-hold">View holdings</button></div>`;
  }
  function hpState() {
    const P = fhpEnsure(); if (!P) return null;
    const pr = P.profiles[P.active], L = typeof window.gppHoldingList === "function" ? window.gppHoldingList() : [];
    const h = pr.hold && typeof pr.hold === "object" ? pr.hold : {}, nm = String(pr.name || "").trim().toLowerCase();
    const cl = (h.gp ? L.find(c => c.id === h.gp) : null) || L.find(c => String(c.name).trim().toLowerCase() === nm) || null;
    const ids = cl && h.gp === cl.id && Array.isArray(h.ids) ? h.ids.map(String) : [];
    return { pr, L, cl, ids };
  }
  const hpTotal = (cl, ids) => cl.items.reduce((t, i) => t + (ids.includes(i.id) ? i.val : 0), 0);
  function hpSave(st, ids) { st.pr.hold = { gp: st.cl.id, ids: ids.slice() }; if (typeof save === "function") save(); }
  function hpApply(total) {                       // same steps as typing a new value into the Current Corpus box
    setField("corpus", Math.round(total));
    const a = $("corpus-amt"); if (a) a.textContent = amtText(FH.v.corpus);
    dirty();
    updateLive();
    if (FH.defAlloc) applyDefaultAllocation();
  }
  function hpRender() {
    const box = document.getElementById("fh-hold"), btn = document.querySelector('[data-fh-hold="toggle"]');
    if (btn) { btn.setAttribute("aria-expanded", String(HP.open)); btn.textContent = HP.open ? "Hide holdings" : "View holdings"; }
    if (!box) return;
    box.hidden = !HP.open; if (!HP.open) return;
    const st = hpState(); if (!st) { box.innerHTML = ""; return; }
    const pick = st.L.length > 1 || (st.L.length && !st.cl) ? `<label class="fh-hpk">Goal Planner client <select id="fh-hold-pick">${st.cl ? "" : '<option value="">Choose a client</option>'}${st.L.map(c => `<option value="${esc(c.id)}"${st.cl && c.id === st.cl.id ? " selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>` : "";
    let body;
    if (!st.L.length) body = `<p class="fh-hmsg">No Goal Planner clients were found.</p>`;
    else if (!st.cl) body = `<p class="fh-hmsg">No Goal Planner client is named \u201c${esc(st.pr.name)}\u201d. Choose the client above.</p>`;
    else if (!st.cl.items.length) body = `<p class="fh-hmsg">${esc(st.cl.name)} has no holdings in the Goal Planner yet.</p>`;
    else {
      const on = new Set(st.ids), all = st.cl.items.every(i => on.has(i.id)), tot = hpTotal(st.cl, st.ids), cur = Number(FH.v.corpus), n = st.cl.items.filter(i => on.has(i.id)).length;
      const rows = st.cl.items.map(i => `<tr><td><input type="checkbox" class="fh-hold-cb" data-hid="${esc(i.id)}" aria-label="Include ${esc(i.name)}"${on.has(i.id) ? " checked" : ""}></td><td>${esc(i.name)}</td><td>${esc(i.cat)}</td><td class="fh-n" title="\u20b9 ${Math.round(i.val).toLocaleString("en-IN")}">${hpM(i.val)}</td></tr>`).join("");
      const differs = n > 0 && Math.round(cur) !== Math.round(tot);
      body = `<div class="fh-htw"><table class="fh-ht"><thead><tr><th><input type="checkbox" id="fh-hold-all" aria-label="Select all holdings"${all ? " checked" : ""}></th><th>Holding</th><th>Category</th><th class="fh-n">Current value</th></tr></thead><tbody>${rows}</tbody></table></div>` +
        `<div class="fh-hf"><span>${n} of ${st.cl.items.length} selected \u00b7 <b>${hpM(tot)}</b></span>${differs ? `<button type="button" class="fh-happly" data-fh-hold="apply">Use ${hpM(tot)} as Current Corpus</button>` : n ? `<span>Current Corpus matches</span>` : ""}</div>` +
        `<small class="hh">Today\u2019s values from the Goal Planner. Ticking a holding sets Current Corpus to the selected total; you can still type over the box. Nothing in the Goal Planner is changed.</small>`;
    }
    box.innerHTML = pick + body;
  }
  function hpReset() { HP.open = false; hpRender(); }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-fh-hold]"); if (!b) return;
    if (b.dataset.fhHold === "toggle") { HP.open = !HP.open; hpRender(); }
    else if (b.dataset.fhHold === "apply") { const st = hpState(); if (st && st.cl) hpApply(hpTotal(st.cl, st.ids)); hpRender(); }
  });
  document.addEventListener("change", e => {
    const t = e.target; if (!t) return;
    const cb = !!(t.classList && t.classList.contains("fh-hold-cb")), all = t.id === "fh-hold-all", pick = t.id === "fh-hold-pick";
    if (!cb && !all && !pick) return;
    const st = hpState(); if (!st) return;
    const box = document.getElementById("fh-hold"), hid = cb ? t.dataset.hid : null;
    if (pick) {
      const c = st.L.find(x => x.id === t.value);
      if (c) { st.pr.hold = { gp: c.id, ids: [] }; if (typeof save === "function") save(); }
      hpRender(); const p = document.getElementById("fh-hold-pick"); if (p) p.focus(); return;
    }
    if (!st.cl || !box) return;
    const ids = all ? (t.checked ? st.cl.items.map(i => i.id) : []) : Array.from(box.querySelectorAll(".fh-hold-cb:checked")).map(x => x.dataset.hid);
    hpSave(st, ids); hpApply(hpTotal(st.cl, ids)); hpRender();
    const again = all ? document.getElementById("fh-hold-all") : Array.from(box.querySelectorAll(".fh-hold-cb")).find(x => x.dataset.hid === hid);
    if (again) again.focus();
  });
  document.addEventListener("input", e => { if (HP.open && e.target && e.target.id === "fh-corpus") hpRender(); });   // typing over the box refreshes the "matches" line
  (function () {
    if (document.getElementById("fh-hold-css")) return;
    const s = document.createElement("style"); s.id = "fh-hold-css";
    s.textContent = `.fh-hrow{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.fh-hlink{background:none;border:0;padding:0;font:inherit;font-size:12px;color:var(--ac,#0f766e);text-decoration:underline;cursor:pointer;width:auto}
.fh-hold{margin-top:8px;border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:8px;padding:12px}
.fh-hold[hidden]{display:none}
.lgsv{display:flex;align-items:center;gap:8px;font-size:13px;margin:2px 0 8px;cursor:pointer}
.lgsv input{width:16px;min-width:16px;height:16px;margin:0;padding:0}
.fhp-g .fhp-sv{grid-column:1/-1}
.hf1:has(>.fh-hold:not([hidden])){grid-column:1/-1}
.fh-hpk{display:flex;gap:8px;align-items:center;font-size:12px;margin-bottom:8px}
.fh-hpk select{width:auto;max-width:100%}
.fh-htw{max-height:240px;overflow:auto}
.fh-ht{width:100%;min-width:0!important;border-collapse:collapse;font-size:13px}
.fh-ht td,.fh-ht th{white-space:normal}
.fh-ht th,.fh-ht td{padding:6px 6px;text-align:left;border-bottom:1px solid color-mix(in srgb,currentColor 12%,transparent)}
.fh-ht .fh-n{text-align:right;white-space:nowrap!important;width:auto;min-width:0}
.fh-ht th:first-child,.fh-ht td:first-child{width:28px;min-width:0;padding-left:4px;padding-right:4px}
.fh-ht input[type=checkbox]{width:16px;min-width:16px;height:16px;padding:0;margin:0}
.fh-hf{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px;font-size:13px;flex-wrap:wrap}
.fh-happly{width:auto;padding:4px 10px;font-size:12px;cursor:pointer}
.fh-hmsg{margin:0;font-size:13px}`;
    document.head.appendChild(s);
  })();

  const FHP_MINC = 2, FHP_MAXC = 5;
  const FHP_METRICS_CACHE = new Map();
  const FHP_DATE_FMT = typeof Intl !== "undefined" && typeof Intl.DateTimeFormat === "function"
    ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : null;
  const FHP_DATE_CACHE = new Map();
  function fhpFmtDate(ts) {
    if (!ts) return "\u2014";
    const hit = FHP_DATE_CACHE.get(ts);
    if (hit !== undefined) return hit;
    const d = new Date(ts);
    const s = FHP_DATE_FMT ? FHP_DATE_FMT.format(d) : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    if (FHP_DATE_CACHE.size >= 64) FHP_DATE_CACHE.delete(FHP_DATE_CACHE.keys().next().value);
    FHP_DATE_CACHE.set(ts, s);
    return s;
  }
  const fhpTr = key => typeof tr === "function" ? tr(key) : key;
  const fhpDisplayName = n => {
    const s = String(n == null ? "" : n).trim();
    if (!s) return "";
    if (/[_-]/.test(s) && !/\s/.test(s)) return s.split(/[_-]+/).filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    return s;
  };
  const fhpMoney = x => { const M0 = typeof cr === "function" ? cr : FHE.currency; return String(M0(x)).replace("\u20b9 ", "\u20b9"); };
  const fhpPc1 = x => (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, "") + "%";

  function fhpPolicySig() {
    if (typeof S === "undefined" || !S) return "";
    if (S.polFh === false) return "off";
    if (!S.polClients && (!S.policies || !S.policies.length)) return "";
    try { return JSON.stringify(S.polClients || null) + "|" + JSON.stringify(S.policies || null); } catch (e) { return ""; }
  }
  function fhpMetrics(p, polSig) {
    if (!p || !p.v) return null;
    const pol = polSig !== undefined ? polSig : fhpPolicySig();
    const lang = typeof S !== "undefined" && S && S.lang ? S.lang : "";
    const sig = p.id + "|" + (p.activePlan || "") + "|" + lang + "|" + pol + "|" + JSON.stringify(p.v);
    const hit = FHP_METRICS_CACHE.get(p.id);
    if (hit && hit.sig === sig) {
      FHP_METRICS_CACHE.delete(p.id);
      FHP_METRICS_CACHE.set(p.id, hit);
      return hit.val;
    }
    const P = fhpEnsure(), prevActive = P ? P.active : null;
    if (P && prevActive !== p.id) P.active = p.id;
    try {
      const r = FHE.calculate(p.v);
      let val;
      if (r && r.issues && r.issues.length) {
        val = { valid: false, ok: false };
      } else {
        const earnSum = FHE.earningSummary(p.v);
        const until = Number(p.v.until), age = Number(p.v.age), retire = !FHE.isBlank(p.v.retire) ? Number(p.v.retire) : null;
        if (r && r.ok) {
          const pct = r.needed > 0 ? r.available / r.needed * 100 : (r.available > 0 ? 100 : null);
          val = {
            valid: true, ok: true,
            available: r.available, needed: r.needed, surplus: r.surplus, pct,
            runout: r.runout,
            lastUntilAge: r.runout ? r.runout - 1 : until,
            lastUntilText: r.runout ? fhpTr("Age") + " " + (r.runout - 1) : fhpTr("Age") + " " + until + "+",
            monthly: Number(p.v.monthly || 0), roi: Number(p.v.roi || 0),
            growth: FHE.growthEngine(p.v), earnSum, age, retire, until
          };
        } else {
          val = { valid: true, ok: false, age, retire, until, earnSum };
        }
      }
      if (FHP_METRICS_CACHE.has(p.id)) FHP_METRICS_CACHE.delete(p.id);
      else if (FHP_METRICS_CACHE.size >= 40) FHP_METRICS_CACHE.delete(FHP_METRICS_CACHE.keys().next().value);
      FHP_METRICS_CACHE.set(p.id, { sig, val });
      return val;
    } catch (e) {
      return { valid: true, ok: false };
    } finally {
      if (P && prevActive !== null && P.active !== prevActive) P.active = prevActive;
    }
  }
  function fhpRowData(p, polSig) {
    const m = fhpMetrics(p, polSig), ok = !!(m && m.valid && m.ok), hasPlan = !!(p && p.v);
    const upd = fhpFmtDate(p && p.t);
    return {
      p, m, hasPlan, valid: !!(m && m.valid), ok, onTrack: !!(ok && m.surplus >= 0),
      available: ok ? m.available : 0, needed: ok ? m.needed : 0, surplus: ok ? m.surplus : null,
      pct: ok ? m.pct : null, runout: ok ? m.runout : null,
      lastUntilAge: ok ? m.lastUntilAge : null, lastUntilText: ok ? m.lastUntilText : "\u2014",
      monthly: ok ? m.monthly : null, roi: ok ? m.roi : null, growth: ok ? m.growth : null,
      earnSum: m && m.earnSum ? m.earnSum : null, age: m && m.age != null ? m.age : (p && p.v && !FHE.isBlank(p.v.age) ? Number(p.v.age) : null),
      retire: m && m.retire != null ? m.retire : (p && p.v && !FHE.isBlank(p.v.retire) ? Number(p.v.retire) : null),
      until: m && m.until != null ? m.until : (p && p.v && !FHE.isBlank(p.v.until) ? Number(p.v.until) : null),
      upd
    };
  }
  function fhpStatusOf(r) {
    if (!r.hasPlan) return { cls: "", label: fhpTr("Incomplete") };
    if (!r.valid || !r.ok) return { cls: " is-bad", label: fhpTr("Check inputs") };
    return r.onTrack ? { cls: " is-ok", label: fhpTr("On track") } : { cls: " is-bad", label: fhpTr("Shortfall") };
  }
  function fhpBestId(rows) {
    let b = null;
    rows.forEach(r => {
      if (!r.ok) return;
      const rp = r.pct == null ? -1 : r.pct;
      const bp = b ? (b.pct == null ? -1 : b.pct) : -Infinity;
      if (!b || rp > bp + 1e-9 || (Math.abs(rp - bp) <= 1e-9 && (r.surplus > b.surplus + 1e-6 || (Math.abs(r.surplus - b.surplus) <= 1e-6 && r.available > b.available)))) {
        b = r;
      }
    });
    return b ? b.p.id : null;
  }
  function fhpPruneSel(rows) {
    const validIds = new Set(rows.filter(r => r.ok).map(r => r.p.id));
    fhpCmpSel = fhpCmpSel.filter(id => validIds.has(id)).slice(0, FHP_MAXC);
    if (fhpCmpSel.length < FHP_MINC) fhpCmpMode = false;
  }
  function fhpProgressBar(pct, onTrack) {
    const w = Math.max(0, Math.min(100, pct || 0));
    return `<div class="gpp-progress${onTrack ? " is-ok" : ""}" role="progressbar" aria-label="${esc(fhpTr("Funded progress"))}" aria-valuenow="${Math.round(w)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${w}%"></span></div>`;
  }
  function fhpMenuHTML(p) {
    return `<details class="gpp-kebab fhp-kebab"><summary aria-label="${esc(fhpTr("Client actions"))}" title="${esc(fhpTr("Client actions"))}"><span aria-hidden="true">\u22ee</span></summary><div class="gpp-menu" role="menu"><button type="button" role="menuitem" data-fhp="switch:${esc(p.id)}">${esc(fhpTr("Open plan"))}</button><button type="button" role="menuitem" data-fhp="dup:${esc(p.id)}">${esc(fhpTr("Duplicate"))}</button></div></details>`;
  }
  function fhpActionsHTML(p, total) {
    const reason = p.active ? fhpTr("You can't delete the active client") : total < 2 ? fhpTr("You can't delete the only client") : "";
    const open = !!fhpDetOpen[p.id];
    const reasonId = `fhp-delete-reason-${esc(p.id)}`;
    return `<div class="gpp-acts"><button type="button" class="gpp-act" data-fhp="det:${esc(p.id)}" aria-expanded="${open}">${esc(fhpTr("Details"))}</button><button type="button" class="gpp-act" data-fhp="ren:${esc(p.id)}">${esc(fhpTr("Rename"))}</button><button type="button" class="gpp-act gpp-act-del" data-fhp="del:${esc(p.id)}"${reason ? ` disabled title="${esc(reason)}" aria-describedby="${reasonId}"` : ""}>${esc(fhpTr("Delete"))}</button>${reason ? `<span class="gpp-sr" id="${reasonId}">${esc(reason)}</span>` : ""}${fhpMenuHTML(p)}</div>`;
  }
  function fhpDetailHTML(r) {
    const M = fhpMoney, c = (k, v) => `<div><small>${esc(fhpTr(k))}</small><b>${esc(v)}</b></div>`;
    if (!r.ok) {
      const msg = !r.hasPlan ? fhpTr("No saved plan yet. Open the plan and finish the steps.") : fhpTr("Some inputs need attention before projections can be calculated.");
      return `${c("Last updated", r.upd) ? `<div class="gpp-detail-grid">${c("Last updated", r.upd)}</div>` : ""}<p class="gpp-no-holdings">${esc(msg)}</p>`;
    }
    const earnText = r.earnSum && r.earnSum.on ? `${r.earnSum.years} ${fhpTr("yrs")} (${M(r.earnSum.earn)}/${fhpTr("yr")}) \u2192 ${r.earnSum.retiredYears} ${fhpTr("yrs retired")}` : fhpTr("Off");
    return `<div class="gpp-detail-grid">${c("Age \u2192 retire \u2192 plan ends", `${r.age} \u2192 ${r.retire || "\u2014"} \u2192 ${r.until}`)}${c("Corpus today", M(r.available))}${c("Needed today", M(r.needed))}${c(r.onTrack ? "Surplus" : "Shortfall", M(Math.abs(r.surplus)))}${c("Funded", r.pct == null ? "\u2014" : fhpPc1(r.pct))}${c("Lasts until", r.lastUntilText)}${c("Monthly expenses", M(r.monthly) + "/mo")}${c("Growth engine", M(r.growth))}${c("Earning phase", earnText)}${c("Last updated", r.upd)}</div>`;
  }
  function fhpTableHTML(rows, best) {
    const maxed = fhpCmpSel.length >= FHP_MAXC, total = rows.length;
    const body = rows.map(r => {
      const p = r.p, dn = fhpDisplayName(p.name), sel = fhpCmpSel.indexOf(p.id) > -1, dis = !r.ok || (!sel && maxed), open = !!fhpDetOpen[p.id];
      const chkTitle = !r.ok ? fhpTr("Complete the plan to compare") : dis ? fhpTr("You can compare up to 5 plans") : "";
      const st = fhpStatusOf(r);
      const name = `<button type="button" class="fhp-plan-link" data-fhp="switch:${esc(p.id)}" aria-label="${esc(fhpTr("Open plan") + " " + dn)}" title="${esc(dn)}">${esc(dn)}</button>${p.active ? `<span class="fhp-chip fhp-act">${esc(fhpTr("Active"))}</span>` : ""}${p.id === best ? `<span class="gpp-best-tag" title="${esc(fhpTr("Best performing plan"))}">\u2605 ${esc(fhpTr("Best"))}</span>` : ""}`;
      const fundedCell = r.ok && r.pct != null ? `<div class="gpp-prog-wrap"><span class="gpp-pct">${esc(fhpPc1(r.pct))}</span>${fhpProgressBar(r.pct, r.onTrack)}</div>` : `\u2014`;
      return `<tr class="gpp-row${p.active ? " is-active" : ""}${sel ? " is-selected" : ""}" data-fhp-card="${esc(p.id)}" data-fhp-card-name="${esc(dn.toLowerCase())}">`
        + `<td class="gpp-c-sel" data-label=""><input type="checkbox" class="gpp-chk" data-fhp-sel="${esc(p.id)}"${r.ok ? "" : ' data-fhp-incomplete="1"'} aria-label="${esc(fhpTr("Select") + " " + dn)}"${sel ? " checked" : ""}${dis ? ` disabled title="${esc(chkTitle)}"` : ""}></td>`
        + `<td class="gpp-c-name" data-label="${esc(fhpTr("Plan Name"))}">${name}</td>`
        + `<td data-label="${esc(fhpTr("Status"))}"><span class="gpp-status${st.cls}">${esc(st.label)}</span></td>`
        + `<td class="num" data-label="${esc(fhpTr("Corpus Today"))}">${r.ok ? esc(fhpMoney(r.available)) : "\u2014"}</td>`
        + `<td class="num" data-label="${esc(fhpTr("Needed Today"))}">${r.ok ? esc(fhpMoney(r.needed)) : "\u2014"}</td>`
        + `<td class="gpp-c-prog" data-label="${esc(fhpTr("Funded"))} (%)">${fundedCell}</td>`
        + `<td data-label="${esc(fhpTr("Lasts Until"))}">${r.ok ? esc(r.lastUntilText) : "\u2014"}</td>`
        + `<td class="gpp-c-act" data-label="">${fhpActionsHTML(p, total)}</td></tr>`
        + (open ? `<tr class="gpp-detail-row" data-fhp-card-detail="${esc(p.id)}"><td colspan="8">${fhpDetailHTML(r)}</td></tr>` : "");
    }).join("");
    return `<div class="gpp-table-wrap"><table class="gpp-table" data-fhp-table><caption class="gpp-sr">${esc(fhpTr("Clients and plans"))}</caption><thead><tr><th class="gpp-c-sel" scope="col"><span class="gpp-sr">${esc(fhpTr("Select"))}</span></th><th scope="col">${esc(fhpTr("Plan Name"))}</th><th scope="col">${esc(fhpTr("Status"))}</th><th scope="col" class="num">${esc(fhpTr("Corpus Today"))}</th><th scope="col" class="num">${esc(fhpTr("Needed Today"))}</th><th scope="col">${esc(fhpTr("Funded"))} (%)</th><th scope="col">${esc(fhpTr("Lasts Until"))}</th><th scope="col">${esc(fhpTr("Actions"))}</th></tr></thead><tbody>${body}</tbody></table></div>`;
  }
  function fhpCmpDefs() {
    return [
      ["Corpus Today", r => r.ok ? fhpMoney(r.available) : "\u2014", r => r.ok ? r.available : null, 1],
      ["Needed Today", r => r.ok ? fhpMoney(r.needed) : "\u2014", r => r.ok ? r.needed : null, 0],
      ["Surplus / Shortfall", r => r.ok ? (r.onTrack ? "+" : "\u2212") + fhpMoney(Math.abs(r.surplus)) : "\u2014", r => r.ok ? r.surplus : null, 1, r => r.ok ? fhpTr(r.onTrack ? "Surplus" : "Shortfall") : ""],
      ["Funded %", r => r.ok && r.pct != null ? fhpPc1(r.pct) : "\u2014", r => r.ok ? r.pct : null, 1],
      ["Lasts Until", r => r.ok ? r.lastUntilText : "\u2014", r => r.ok ? r.lastUntilAge : null, 1],
      ["Monthly Expenses", r => r.monthly != null ? fhpMoney(r.monthly) + "/mo" : "\u2014", r => r.monthly, 0],
      ["Expected Return", r => r.roi != null ? fhpPc1(r.roi) + " p.a." : "\u2014", r => r.roi, 1],
      ["Growth Engine", r => r.growth != null ? fhpMoney(r.growth) : "\u2014", r => r.growth, 1],
      ["Retirement Age", r => r.retire != null ? String(r.retire) : "\u2014", r => r.retire, 0],
      ["Planning Horizon", r => r.age != null && r.until != null ? `${r.age} \u2192 ${r.until}` : "\u2014", () => null, 0]
    ];
  }
  function fhpCompareHTML(rows) {
    const byId = new Map(rows.map(r => [r.p.id, r]));
    const sel = fhpCmpSel.map(id => byId.get(id)).filter(r => r && r.ok);
    if (sel.length < FHP_MINC) { fhpCmpMode = false; return ""; }
    const best = fhpBestId(sel), bestRow = sel.find(r => r.p.id === best);
    const head = sel.map(r => {
      const st = fhpStatusOf(r);
      return `<th scope="col" class="${r.p.id === best ? "is-best" : ""}"><span class="gpp-cmp-name">${esc(fhpDisplayName(r.p.name))}</span>${r.p.id === best ? `<span class="gpp-best-tag">\u2605 ${esc(fhpTr("Best performing"))}</span>` : ""}<span class="gpp-status${st.cls}">${esc(st.label)}</span></th>`;
    }).join("");
    const rowsH = fhpCmpDefs().map(d => {
      const vals = sel.map(r => d[2](r)), ok = vals.filter(v => v != null && isFinite(v));
      const top = d[3] && ok.length > 1 ? Math.max.apply(null, ok) : null;
      const tie = top != null && ok.every(v => Math.abs(v - top) < 1e-9);
      return `<tr><th scope="row">${esc(fhpTr(d[0]))}</th>${sel.map((r, i) => {
        const v = vals[i], isTop = top != null && !tie && v != null && Math.abs(v - top) < 1e-9, sub = d[4] ? d[4](r) : "";
        const cls = (r.p.id === best ? "is-best-col " : "") + (isTop ? "is-top " : "") + (d[0] === "Surplus / Shortfall" && r.ok ? (r.onTrack ? "is-pos " : "is-neg ") : "");
        let inner = esc(d[1](r));
        if (d[0] === "Funded %" && r.ok && r.pct != null) inner += fhpProgressBar(r.pct, r.onTrack);
        return `<td class="${cls}" data-label="${esc(fhpDisplayName(r.p.name))}"><b>${inner}</b>${sub ? `<small>${esc(sub)}</small>` : ""}${isTop ? `<span class="gpp-top-mark" title="${esc(fhpTr("Best value in this row"))}">\u2605</span>` : ""}</td>`;
      }).join("")}</tr>`;
    }).join("");
    const info = typeof window.rptInfo === "function" ? window.rptInfo("\u2605 " + fhpTr("marks the best value in each row. Funded % = Corpus Today \u00f7 Needed Today. Surplus / Shortfall = Corpus Today \u2212 Needed Today. Lasts Until shows the modeled age before spendable funds deplete."), fhpTr("About this comparison")) : "";
    const banner = bestRow ? `<div class="gpp-best-banner" role="status"><span class="gpp-best-ico" aria-hidden="true">\u2605</span><div><b>${esc(fhpDisplayName(bestRow.p.name))}</b> ${esc(fhpTr("is the best performing plan"))} \u2014 ${bestRow.pct != null ? esc(fhpPc1(bestRow.pct)) + " " + esc(fhpTr("funded")) + ", " : ""}${esc(fhpTr(bestRow.onTrack ? "surplus" : "shortfall"))} ${esc(fhpMoney(Math.abs(bestRow.surplus)))}, ${esc(fhpTr("lasts until"))} ${esc(bestRow.lastUntilText)}.</div></div>` : "";
    return `<section class="gpp-compare" data-fhp-compare aria-label="${esc(fhpTr("Plan comparison"))}"><div class="gpp-cmp-bar"><button type="button" class="gpp-act" data-fhp="cmpback">\u2190 ${esc(fhpTr("Back to clients"))}</button><h3>${esc(fhpTr("Compare plans"))} <span class="gpp-count">${sel.length}</span></h3>${info}</div>${banner}<div class="gpp-table-wrap"><table class="gpp-cmp-table" data-fhp-cmp-table><thead><tr><th scope="col" class="gpp-cmp-corner">${esc(fhpTr("Metric"))}</th>${head}</tr></thead><tbody>${rowsH}</tbody></table></div></section>`;
  }
  function fhpToolbarHTML(n) {
    const ready = n >= FHP_MINC, hint = n < FHP_MINC ? fhpTr("Select 2\u20135 plans to compare") : n > FHP_MAXC ? "" : n + " " + fhpTr("selected");
    return `<div class="gpp-toolbar"><label class="gpp-search"><span>${esc(fhpTr("Search clients"))}</span><input type="search" data-fhp-search aria-label="${esc(fhpTr("Search clients"))}" value="${esc(fhpQuery)}"></label><div class="gpp-tb-right"><span class="gpp-sel-hint" aria-live="polite">${esc(hint)}</span>${n ? `<button type="button" class="gpp-act" data-fhp="cmpclear">${esc(fhpTr("Clear"))}</button>` : ""}<button type="button" class="gpp-compare-btn" data-fhp="compare"${ready ? "" : " disabled"}>${esc(fhpTr("Compare"))}${n ? ` (${n})` : ""}</button></div></div>`;
  }
  function fhpClientsContentHTML(rows) {
    if (!rows.length) return `<p class="gpp-empty">${esc(fhpTr("Add your first client"))}</p>`;
    const showCmp = fhpCmpMode && fhpCmpSel.length >= FHP_MINC;
    if (!showCmp) fhpCmpMode = false;
    if (showCmp) return fhpCompareHTML(rows);
    const best = fhpBestId(rows);
    return fhpToolbarHTML(fhpCmpSel.length) + fhpTableHTML(rows, best) + `<p class="gpp-none" data-fhp-none hidden>${esc(fhpTr("No clients match your search."))}</p>`;
  }
  function fhpFooterButtonsHTML() {
    return `<div class="fhp-drawer-footer-row"><button type="button" class="gpp-act fhp-sample-btn" data-fhp="samples">${esc(fhpTr("Load 5 sample clients"))}</button><button type="button" class="gpp-add-client" data-fhp="add"><span aria-hidden="true">+</span>${esc(fhpTr("Add person"))}</button></div>`;
  }
  window.fhpDrawerHTML = function () {
    const L = fhpList(), polSig = fhpPolicySig(), rows = L.map(p => fhpRowData(p, polSig));
    fhpPruneSel(rows);
    if (!L.length) fhpDrawerOpen = true;
    const main = fhpClientsContentHTML(rows);
    return `<div class="gpp-overlay" id="fhp-drawer-overlay" data-fhp-overlay${fhpDrawerOpen ? "" : " hidden"}><section class="gpp-drawer gpp-drawer-wide" id="fhp-drawer" role="dialog" aria-modal="true" aria-labelledby="fhp-drawer-title" tabindex="-1"><header class="gpp-drawer-header"><h2 id="fhp-drawer-title">${esc(fhpTr("Clients"))}</h2><button type="button" class="gpp-close vr-ib vr-ib-close" data-fhp-close title="${esc(fhpTr("Close"))}" aria-label="${esc(fhpTr("Close"))}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></header><div class="gpp-client-list" data-fhp-client-list>${main}</div><footer class="gpp-drawer-footer">${fhpFooterButtonsHTML()}</footer></section></div>`;
  };
  function fhpGetPortal() {
    if (typeof document === "undefined" || !document.getElementById) return null;
    let portal = document.getElementById("fhp-drawer-portal");
    if (!portal && document.createElement && document.body && typeof document.body.appendChild === "function") {
      portal = document.createElement("div");
      portal.id = "fhp-drawer-portal";
      document.body.appendChild(portal);
    }
    return portal;
  }
  function fhpSetPortalHTML(portal) {
    if (!portal) return false;
    const html = window.fhpDrawerHTML();
    portal.__fhpLazy = false;
    if (portal.__fhpHtml !== html) {
      portal.__fhpHtml = html;
      portal.innerHTML = html;
      fhpOpenKebab = null;
      return true;
    }
    return false;
  }
  function fhpEnsurePortalLazy(top) {
    const portal = fhpGetPortal();
    if (!portal) return null;
    if (fhpDrawerOpen) {
      if (top !== false && !fhpInMutation) fhpSetPortalHTML(portal);
    } else {
      portal.__fhpLazy = true;
    }
    return portal;
  }
  function fhpApplyFilter(scope, freshlyRendered) {
    const rootEl = scope || (typeof document !== "undefined" ? document : null);
    if (!rootEl || !rootEl.querySelectorAll) return;
    const q = fhpQuery.trim().toLowerCase();
    if (freshlyRendered && !q) return;
    const rows = rootEl.querySelectorAll("[data-fhp-card]");
    let detMap = null;
    const hasOpenDet = Object.keys(fhpDetOpen).some(k => fhpDetOpen[k]);
    let shown = 0;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const hit = !q || String(row.dataset && row.dataset.fhpCardName || "").includes(q);
      if (row.hidden !== !hit) row.hidden = !hit;
      if (hit) shown++;
      if (hasOpenDet) {
        const cid = row.dataset && row.dataset.fhpCard;
        let d = null;
        const nxt = row.nextElementSibling;
        if (nxt !== undefined) {
          if (nxt && nxt.dataset && nxt.dataset.fhpCardDetail === cid) d = nxt;
        } else {
          if (!detMap) {
            detMap = new Map();
            const dets = rootEl.querySelectorAll("[data-fhp-card-detail]");
            if (dets && dets.length) {
              for (let j = 0; j < dets.length; j++) detMap.set(dets[j].dataset && dets[j].dataset.fhpCardDetail, dets[j]);
            }
          }
          d = detMap.get(cid) || (rootEl.querySelector ? rootEl.querySelector(`[data-fhp-card-detail="${cid}"]`) : null);
        }
        if (d && d.hidden !== !hit) d.hidden = !hit;
      }
    }
    const n = rootEl.querySelector ? rootEl.querySelector("[data-fhp-none]") : null;
    if (n) {
      const hideNone = shown > 0 || !q;
      if (n.hidden !== hideNone) n.hidden = hideNone;
    }
  }
  function fhpSetExpanded(open) {
    if (typeof document === "undefined" || !document.querySelectorAll) return;
    document.querySelectorAll("[data-fhp-drawer-trigger]").forEach(t => {
      if (typeof t.setAttribute === "function") t.setAttribute("aria-expanded", String(open));
    });
  }
  function fhpOpenDrawer(triggerId) {
    clearTimeout(fhpCloseTimer);
    fhpDrawerOpen = true;
    if (triggerId) fhpReturnFocusId = triggerId;
    const portal = fhpGetPortal();
    let rebuilt = false;
    if (portal && (portal.__fhpLazy || portal.__fhpHtml == null)) rebuilt = fhpSetPortalHTML(portal);
    fhpApplyFilter(portal, rebuilt);
    const overlay = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-overlay") : null;
    if (overlay) {
      if (overlay.classList && overlay.classList.remove) overlay.classList.remove("gpp-closing");
      overlay.hidden = false;
    }
    fhpSetExpanded(true);
    const drawer = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer") : null;
    const target = (drawer && drawer.querySelector && (drawer.querySelector("[data-fhp-search]") || drawer.querySelector("[data-fhp-close]"))) || null;
    if (target && typeof target.focus === "function") target.focus();
  }
  function fhpCloseDrawer(returnFocus, immediate) {
    fhpDrawerOpen = false;
    fhpOpenKebab = null;
    const overlay = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-overlay") : null;
    if (overlay) {
      const reduced = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (overlay.classList && overlay.classList.toggle) overlay.classList.toggle("gpp-closing", !immediate && !reduced);
      if (immediate || reduced) overlay.hidden = true;
      else {
        clearTimeout(fhpCloseTimer);
        fhpCloseTimer = setTimeout(() => {
          if (!fhpDrawerOpen) {
            overlay.hidden = true;
            if (overlay.classList && overlay.classList.remove) overlay.classList.remove("gpp-closing");
          }
        }, 180);
      }
    }
    fhpSetExpanded(false);
    if (returnFocus && typeof document !== "undefined") {
      const t = (fhpReturnFocusId && document.getElementById && document.getElementById(fhpReturnFocusId)) ||
        (document.querySelector && document.querySelector("[data-fhp-drawer-trigger]"));
      if (t && typeof t.focus === "function") t.focus();
    }
  }
  if (typeof window !== "undefined") {
    window.fhpCloseDrawer = function (returnFocus, immediate) {
      if (fhpDrawerOpen) fhpCloseDrawer(returnFocus, immediate);
    };
  }
  function fhpRedrawDrawer() {
    const portal = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-portal") : null;
    if (!portal) return;
    const list0 = portal.querySelector ? portal.querySelector("[data-fhp-client-list]") : null;
    const top = list0 ? list0.scrollTop : 0;
    const rebuilt = fhpSetPortalHTML(portal);
    if (rebuilt) {
      const l = portal.querySelector ? portal.querySelector("[data-fhp-client-list]") : null;
      if (l) l.scrollTop = top;
    }
    fhpApplyFilter(portal, rebuilt);
  }
  function fhpRedrawInline() {
    const box = typeof document !== "undefined" && document.querySelector ? document.querySelector("[data-fhp-inline]") : null;
    if (!box) return;
    const html = fhpInlineInnerHTML();
    let rebuilt = false;
    if (box.__fhpHtml !== html) {
      box.__fhpHtml = html;
      box.innerHTML = html;
      if (box.dataset) box.dataset.fhpV = String(fhpInlineVer);
      fhpOpenKebab = null;
      rebuilt = true;
    }
    fhpApplyFilter(box, rebuilt);
  }
  function fhpSyncOpenViews() {
    if (fhpDrawerOpen) fhpRedrawDrawer();
    else {
      const portal = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-portal") : null;
      if (portal) portal.__fhpLazy = true;
    }
    const inline = typeof document !== "undefined" && document.querySelector ? document.querySelector("[data-fhp-inline]") : null;
    if (inline) {
      if (inline.dataset && inline.dataset.fhpV === String(fhpInlineVer)) {
        if (fhpQuery.trim()) fhpApplyFilter(inline, false);
      } else {
        fhpRedrawInline();
      }
    }
  }
  function fhpSwitchAndClose(id, toPlan) {
    const P = fhpEnsure();
    if (!P || !Object.prototype.hasOwnProperty.call(P.profiles, id)) return false;
    const wasOpen = fhpDrawerOpen;
    const portal = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-portal") : null;
    fhpCloseDrawer(false, true);
    if (portal) portal.__fhpLazy = true;
    if (!fhpSwitch(id, toPlan !== false)) return false;
    if (typeof window !== "undefined" && typeof window.scrollTo === "function") window.scrollTo(0, 0);
    if (wasOpen && typeof document !== "undefined") {
      const t = (fhpReturnFocusId && document.getElementById && document.getElementById(fhpReturnFocusId)) ||
        (document.querySelector && document.querySelector("[data-fhp-drawer-trigger]"));
      if (t) {
        if (typeof t.setAttribute === "function") t.setAttribute("aria-expanded", "false");
        if (typeof t.focus === "function") t.focus();
      }
    }
    const ap = fhpEnsure(), switched = (ap && ap.profiles[id]) || P.profiles[id];
    if (typeof toast === "function" && switched) toast(fhpTr("Switched to") + " " + fhpDisplayName(switched.name));
    return true;
  }
  function fhpBarHTML(top) {
    const id = top ? "fhp-sel" : "fhp-sel-m", clients = fhpList(), active = clients.find(p => p.active);
    const label = active ? fhpDisplayName(active.name) : fhpTr("Add person\u2026");
    fhpEnsurePortalLazy(top);
    const T = value => esc(fhpTr(value));
    return `<span class="fhp-l" id="${id}-label">${T("Client")}</span><button type="button" class="client-trigger fhp-client-trigger" id="${id}" data-fhp-drawer-trigger aria-expanded="${fhpDrawerOpen}" aria-controls="fhp-drawer" title="${esc(label)}" aria-label="${T("Client")}: ${esc(label)}"><span class="client-trigger-value" id="${id}-value">${esc(label)}</span><svg class="client-chevron" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m3 6 5 5 5-5"/></svg></button>`;
  }
  function fhpNameDialog(mode, id) {
    const P = fhpEnsure(), cur = mode === "ren" && P.profiles[id] ? P.profiles[id].name : "";
    dg.className = "";
    dg.innerHTML = `<h2>${mode === "ren" ? "Rename person" : "Add person"}</h2><form id="fhp-f" novalidate data-mode="${mode}" data-id="${esc(id || "")}"><p class="fh-note">${mode === "ren" ? "Change the name shown in the client list." : "Opens the Start Your Retirement Plan page for this person. The steps start from the default retirement values and you can change every input."}</p><label for="fhp-n">Name</label><input id="fhp-n" maxlength="30" autocomplete="off" placeholder="e.g. Deepak" value="${esc(cur)}"><div class="fh-err" id="fhp-e" role="alert"></div><div class="tb"><button type="button" id="fhp-x">Cancel</button><button type="submit" class="p">${mode === "ren" ? "Save" : "Create"}</button></div></form>`;
    dg.showModal();
    const i = document.getElementById("fhp-n"); if (i) { i.focus(); i.select(); }
  }
  let fhpAddReturnFocus = null;
  dg.addEventListener("close", () => {
    if (!fhpAddReturnFocus) return;
    const id = fhpAddReturnFocus; fhpAddReturnFocus = null;
    const trigger = document.getElementById(id); if (trigger) trigger.focus();
  });
  document.addEventListener("submit", e => {
    const f = e.target && e.target.id === "fhp-f" ? e.target : null; if (!f) return;
    e.preventDefault();
    const name = document.getElementById("fhp-n").value, err = f.dataset.mode === "ren" ? fhpRename(f.dataset.id, name) : fhpAdd(name);
    if (err) { document.getElementById("fhp-e").textContent = err; return; }
    dg.close(); if (typeof toast === "function") toast(f.dataset.mode === "ren" ? "Renamed" : `${fhpName(name)} added`);
  });
  function fhpPlaceMenu(d) {
    if (!d || !d.querySelector) return;
    const sum = d.querySelector("summary"), menu = d.querySelector(".gpp-menu");
    if (!sum || !menu || typeof sum.getBoundingClientRect !== "function") return;
    menu.style.visibility = "hidden"; menu.style.position = "fixed"; menu.style.right = "auto"; menu.style.left = "0px"; menu.style.top = "0px";
    const r = sum.getBoundingClientRect(), w = menu.offsetWidth || 190, h = menu.offsetHeight || 88;
    const vw = (typeof window !== "undefined" && window.innerWidth) || (document.documentElement && document.documentElement.clientWidth) || 1024;
    const vh = (typeof window !== "undefined" && window.innerHeight) || (document.documentElement && document.documentElement.clientHeight) || 768;
    let top = r.bottom + 4; if (top + h > vh - 8 && r.top - 4 - h >= 8) top = r.top - 4 - h;
    top = Math.max(8, Math.min(top, vh - h - 8));
    let left = r.right - w; left = Math.max(8, Math.min(left, vw - w - 8));
    menu.style.top = top + "px"; menu.style.left = left + "px"; menu.style.visibility = "";
  }
  function fhpCloseMenus(except) {
    if (fhpOpenKebab && fhpOpenKebab !== except && fhpOpenKebab.removeAttribute) {
      fhpOpenKebab.removeAttribute("open");
      if (!except) fhpOpenKebab = null;
    }
    if (!except) {
      if (!fhpOpenKebab) return;
      fhpOpenKebab = null;
    }
    if (typeof document === "undefined" || !document.querySelectorAll) return;
    document.querySelectorAll("details.fhp-kebab[open]").forEach(d => { if (d !== except && d.removeAttribute) d.removeAttribute("open"); });
  }
  document.addEventListener("toggle", e => {
    const d = e.target;
    if (!d || !d.matches || !d.matches("details.fhp-kebab")) return;
    if (d.open) { fhpOpenKebab = d; fhpCloseMenus(d); fhpPlaceMenu(d); }
    else if (fhpOpenKebab === d) { fhpOpenKebab = null; }
  }, true);
  function fhpRepositionMenuNow() {
    fhpRepositionRaf = 0;
    const o = fhpOpenKebab;
    if (!o || !o.open || o.isConnected === false) { fhpOpenKebab = null; return; }
    fhpPlaceMenu(o);
  }
  function fhpRepositionMenu() {
    if (!fhpOpenKebab) return;
    if (typeof requestAnimationFrame === "function") {
      if (!fhpRepositionRaf) fhpRepositionRaf = requestAnimationFrame(fhpRepositionMenuNow);
    } else {
      fhpRepositionMenuNow();
    }
  }
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") window.addEventListener("resize", fhpRepositionMenu);
  document.addEventListener("scroll", fhpRepositionMenu, true);

  document.addEventListener("keydown", e => {
    if (!fhpDrawerOpen) {
      if (e.key !== "Escape") return;
      const om = (fhpOpenKebab && fhpOpenKebab.open) ? fhpOpenKebab : (typeof document !== "undefined" && document.querySelector ? document.querySelector("details.fhp-kebab[open]") : null);
      if (om) { e.preventDefault(); const sm = om.querySelector && om.querySelector("summary"); if (om.removeAttribute) om.removeAttribute("open"); fhpOpenKebab = null; if (sm && sm.focus) sm.focus(); }
      return;
    }
    const overlay = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-overlay") : null;
    if (!overlay || overlay.hidden) {
      if (e.key === "Escape") {
        const om = (fhpOpenKebab && fhpOpenKebab.open) ? fhpOpenKebab : (typeof document !== "undefined" && document.querySelector ? document.querySelector("details.fhp-kebab[open]") : null);
        if (om) { e.preventDefault(); const sm = om.querySelector && om.querySelector("summary"); if (om.removeAttribute) om.removeAttribute("open"); fhpOpenKebab = null; if (sm && sm.focus) sm.focus(); }
      }
      return;
    }
    const dialog = document.getElementById("fhp-drawer"); if (!dialog) return;
    if (e.key === "Escape") {
      const om = (fhpOpenKebab && fhpOpenKebab.open) ? fhpOpenKebab : (dialog.querySelector && dialog.querySelector("details.fhp-kebab[open]"));
      if (om) { e.preventDefault(); const sm = om.querySelector && om.querySelector("summary"); if (om.removeAttribute) om.removeAttribute("open"); fhpOpenKebab = null; if (sm && sm.focus) sm.focus(); return; }
      e.preventDefault(); fhpCloseDrawer(true); return;
    }
    if (e.key !== "Tab") return;
    const focusable = Array.from(dialog.querySelectorAll ? dialog.querySelectorAll("button:not(:disabled),input:not(:disabled),summary") : []).filter(x => !x.closest || !x.closest("details:not([open])"));
    if (!focusable.length) { e.preventDefault(); if (dialog.focus) dialog.focus(); return; }
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); if (last.focus) last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); if (first.focus) first.focus(); }
  });

  document.addEventListener("click", e => {
    if (fhpOpenKebab && e.target && e.target.closest) {
      const kb = e.target.closest("details.fhp-kebab");
      if (!kb || e.target.closest(".gpp-menu button")) fhpCloseMenus(null);
    }
    const trigger = e.target && e.target.closest && e.target.closest("[data-fhp-drawer-trigger]");
    if (trigger) {
      if (fhpDrawerOpen) fhpCloseDrawer(false); else fhpOpenDrawer(trigger.id || null);
      return;
    }
    if (e.target && e.target.matches && e.target.matches("[data-fhp-overlay]")) { fhpCloseDrawer(true); return; }
    if (e.target && e.target.closest && e.target.closest("[data-fhp-close]")) { fhpCloseDrawer(true); return; }
    const card = e.target && e.target.closest && e.target.closest("[data-fhp-card]");
    if (card && !e.target.closest("button,summary,details,input,label,.gpp-c-sel,.gpp-c-act")) {
      fhpSwitchAndClose(card.dataset.fhpCard, true);
      return;
    }
    if (e.target && e.target.id === "fhp-x") { dg.close(); return; }
    const b = e.target && e.target.closest && e.target.closest("[data-fhp]"); if (!b) return;
    const [act, id] = b.dataset.fhp.split(":"), P = fhpEnsure(); if (!P) return;
    const inDrawer = !!(b.closest && b.closest("#fhp-drawer-portal"));
    const redrawTarget = () => { if (inDrawer || fhpDrawerOpen) fhpRedrawDrawer(); if (document.querySelector && document.querySelector("[data-fhp-inline]")) fhpRedrawInline(); };
    if (act === "add") {
      if (Object.keys(P.profiles).length >= FHP_MAX) { if (typeof toast === "function") toast(`Maximum ${FHP_MAX} family members`); return; }
      fhpAddReturnFocus = fhpDrawerOpen ? (fhpReturnFocusId || "fhp-sel") : (b.dataset.fhpPickerAdd || null);
      if (fhpDrawerOpen) fhpCloseDrawer(false, true);
      fhpNameDialog("add");
    } else if (act === "compare") {
      const L = fhpList(), polSig = fhpPolicySig(), rows = L.map(p => fhpRowData(p, polSig));
      fhpPruneSel(rows);
      if (fhpCmpSel.length >= FHP_MINC && fhpCmpSel.length <= FHP_MAXC) { fhpCmpMode = true; redrawTarget(); }
      else if (typeof toast === "function") toast(fhpTr("Select 2\u20135 plans to compare"));
    } else if (act === "cmpback") {
      fhpCmpMode = false; redrawTarget();
    } else if (act === "cmpclear") {
      fhpCmpSel = []; fhpCmpMode = false; redrawTarget();
    } else if (act === "det") {
      fhpDetOpen[id] = !fhpDetOpen[id]; redrawTarget();
    } else if (act === "ren") {
      fhpAddReturnFocus = fhpDrawerOpen ? (fhpReturnFocusId || "fhp-sel") : null;
      if (fhpDrawerOpen) fhpCloseDrawer(false, true);
      fhpNameDialog("ren", id);
    } else if (act === "samples") {
      const n = fhpLoadSamples();
      if (typeof toast === "function") toast(n ? `Added ${n} sample client${n === 1 ? "" : "s"}` : "Sample clients are already here");
    } else if (act === "switch") {
      fhpSwitchAndClose(id, true);
    } else if (act === "dup") {
      const nm = fhpDuplicate(id);
      if (nm && typeof toast === "function") toast(`Duplicated as ${nm}`);
    } else if (act === "del") {
      const count = Object.keys(P.profiles).length;
      if (count < 2) { if (typeof toast === "function") toast(fhpTr("You can't delete the only client")); return; }
      if (P.active === id) { if (typeof toast === "function") toast(fhpTr("You can't delete the active client")); return; }
      confirmBox(`Delete \u201c${fhpDisplayName(P.profiles[id].name)}\u201d and their saved retirement plan? This cannot be undone.`, () => {
        const x = fhpDelete(id); if (x && typeof toast === "function") toast(`Deleted ${fhpDisplayName(x.snap.name)}`, () => fhpRestore(x));
      });
    }
  });

  function fhpUpdateSelectionInScope(scope) {
    if (!scope || !scope.querySelector || !scope.querySelectorAll) return false;
    const cmpBtn = scope.querySelector('[data-fhp="compare"]');
    const selHint = scope.querySelector(".gpp-sel-hint");
    if (!cmpBtn || !selHint) return false;
    const n = fhpCmpSel.length, maxed = n >= FHP_MAXC, ready = n >= FHP_MINC;
    selHint.textContent = n < FHP_MINC ? fhpTr("Select 2\u20135 plans to compare") : n > FHP_MAXC ? "" : n + " " + fhpTr("selected");
    cmpBtn.disabled = !ready;
    cmpBtn.textContent = fhpTr("Compare") + (n ? ` (${n})` : "");
    let clrBtn = scope.querySelector('[data-fhp="cmpclear"]');
    if (n && !clrBtn && cmpBtn.parentNode && typeof document !== "undefined" && document.createElement) {
      clrBtn = document.createElement("button");
      clrBtn.type = "button";
      clrBtn.className = "gpp-act";
      if (clrBtn.setAttribute) clrBtn.setAttribute("data-fhp", "cmpclear");
      else clrBtn.dataset = { fhp: "cmpclear" };
      clrBtn.textContent = fhpTr("Clear");
      cmpBtn.parentNode.insertBefore(clrBtn, cmpBtn);
    } else if (!n && clrBtn && clrBtn.parentNode) {
      clrBtn.parentNode.removeChild(clrBtn);
    }
    const maxMsg = fhpTr("You can compare up to 5 plans");
    const incMsg = fhpTr("Complete the plan to compare");
    scope.querySelectorAll("[data-fhp-sel]").forEach(cb => {
      const cid = cb.dataset && cb.dataset.fhpSel;
      const isSel = fhpCmpSel.indexOf(cid) > -1;
      const inc = !!(cb.dataset && cb.dataset.fhpIncomplete === "1");
      const dis = inc || (!isSel && maxed);
      cb.checked = isSel;
      cb.disabled = dis;
      if (inc) cb.title = incMsg;
      else if (dis) cb.title = maxMsg;
      else if (cb.removeAttribute) cb.removeAttribute("title");
      else cb.title = "";
      const row = cb.closest && cb.closest("[data-fhp-card]");
      if (row && row.classList && row.classList.toggle) row.classList.toggle("is-selected", isSel);
    });
    scope.__fhpHtml = "";
    return true;
  }

  document.addEventListener("change", e => {
    const c = e.target && e.target.matches && e.target.matches("[data-fhp-sel]") ? e.target : null; if (!c) return;
    const id = c.dataset.fhpSel, at = fhpCmpSel.indexOf(id);
    if (c.checked) {
      if (at < 0) {
        if (fhpCmpSel.length >= FHP_MAXC) { c.checked = false; if (typeof toast === "function") toast(fhpTr("You can compare up to 5 plans")); return; }
        fhpCmpSel.push(id);
      }
    } else if (at > -1) {
      fhpCmpSel.splice(at, 1);
    }
    const inDrawer = !!(c.closest && c.closest("#fhp-drawer-portal"));
    const portal = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-portal") : null;
    const inline = typeof document !== "undefined" && document.querySelector ? document.querySelector("[data-fhp-inline]") : null;
    let needRefocus = false;
    if ((inDrawer || fhpDrawerOpen) && portal) {
      if (!fhpUpdateSelectionInScope(portal)) { fhpRedrawDrawer(); if (inDrawer) needRefocus = true; }
    }
    if (inline) {
      if (!fhpUpdateSelectionInScope(inline)) { fhpRedrawInline(); if (!inDrawer) needRefocus = true; }
    }
    if (needRefocus) {
      const scope = inDrawer ? portal : inline;
      const again = scope && scope.querySelector ? scope.querySelector(`[data-fhp-sel="${id}"]`) : null;
      if (again && again.focus) again.focus();
    }
  });

  document.addEventListener("input", e => {
    if (!e.target || !e.target.matches || !e.target.matches("[data-fhp-search]")) return;
    fhpQuery = e.target.value;
    const scope = (e.target.closest && (e.target.closest("#fhp-drawer-portal") || e.target.closest("[data-fhp-inline]"))) || document;
    fhpApplyFilter(scope, false);
  });

  window.fhpCompareState = function () { return { selected: fhpCmpSel.slice(), comparing: fhpCmpMode }; };

  function fhpInlineInnerHTML() {
    const L = fhpList(), polSig = fhpPolicySig(), rows = L.map(p => fhpRowData(p, polSig));
    fhpPruneSel(rows);
    return `${fhpClientsContentHTML(rows)}<div class="fhp-inline-footer">${fhpFooterButtonsHTML()}<p class="fhp-sm"><span>Shishir, Deepak, Dharam, Meera and Arjun, each with a complete plan, for testing. Names already in the list are skipped.</span></p></div>`;
  }
  /* Reports > Clients: unified table + comparison view */
  function fhpCards() {
    return `<section class="fhp-inline-clients" data-fhp-inline data-fhp-v="${fhpInlineVer}" aria-label="${esc(fhpTr("Clients and plans"))}">${fhpInlineInnerHTML()}</section>`;
  }

  /* A welcoming header for the client: initials badge, "prepared for", the name in large type and a one-line summary of the plan. Shared by both planners. */
  function clientHeroHTML(name, bits, eyebrow, wide) {
    const nm = String(name || "").trim(); if (!nm) return "";
    const ini = nm.split(/\s+/).filter(Boolean).slice(0, 2).map(w => Array.from(w)[0].toUpperCase()).join("");
    const sub = (bits || []).filter(Boolean);
    return `<header class="fhp-hero${wide ? " wide" : ""}" aria-label="${esc(eyebrow || "Plan prepared for")} ${esc(nm)}"><span class="fhp-av" aria-hidden="true">${esc(ini)}</span><div class="fhp-ht"><span class="fhp-eb">${esc(eyebrow || "Plan prepared for")}</span><h2 class="fhp-nm">${esc(nm)}</h2>${sub.length ? `<span class="fhp-sub">${sub.join(" \u00b7 ")}</span>` : ""}</div></header>`;
  }
  window.clientHeroHTML = clientHeroHTML;
  /* Retirement planner title: the same compact banner as the Goal Planner dashboard (small initials badge, "prepared for", name and the plan line on one row) */
  function rpBannerHTML(name, bits) {
    const nm = String(name || "").trim(); if (!nm) return "";
    const ini = nm.split(/\s+/).filter(Boolean).slice(0, 2).map(w => Array.from(w)[0].toUpperCase()).join("");
    const sub = (bits || []).filter(Boolean), eb = "Retirement plan prepared for";
    const P = fhpEnsure(), activePr = P && P.profiles[P.active];
    const plans = activePr ? fhpClientPlans(activePr) : [], actPlan = activePr ? fhpActivePlanMeta(activePr) : null;
    const planCtrl = plans.length > 1
      ? `<label class="rp-plan-bar"><span class="fhp-l">Plan</span><select id="rp-plan-sel" aria-label="Active retirement plan">${plans.map(pl => `<option value="${esc(pl.id)}"${pl.active ? " selected" : ""}>${esc(pl.name)}${pl.status === "draft" ? " (Draft)" : ""}</option>`).join("")}</select></label>`
      : (actPlan && plans.length === 1 ? `<span class="rp-plan-pill">${esc(actPlan.name)}${actPlan.status === "draft" ? " \u00b7 Draft" : ""}</span>` : "");
    return `<header class="rp-ban" aria-label="${eb} ${esc(nm)}"><div class="dz-who"><span class="fhp-av sm" aria-hidden="true">${esc(ini)}</span><div class="fhp-ht"><span class="fhp-eb">${eb}</span><div class="dz-nr"><h2 class="fhp-nm sm">${esc(nm)}</h2>${sub.length ? `<span class="fhp-sub">${sub.join(" \u00b7 ")}</span>` : ""}</div></div></div><div class="rp-ban-client">${planCtrl}${fhpBarHTML(true)}</div></header>`;
  }
  function clientHero(name, v) {
    const bits = [];
    if (v && !FHE.isBlank(v.age)) {
      bits.push(`Age ${esc(v.age)}`);
      if (!FHE.isBlank(v.retire)) bits.push(`retiring at ${esc(v.retire)}`);
      if (!FHE.isBlank(v.until)) bits.push(`planned to ${esc(v.until)}`);
    }
    return rpBannerHTML(name, bits);
  }

  /* ---------- Start Your Retirement Plan guided flow (RP.tab === "start") ---------- */
  const rpStart = { clientId: null, newMode: false, err: "", planErr: "", q: "" };
  window.fhpStartPrepare = function () {
    rpStart.clientId = null;
    rpStart.newMode = false;
    rpStart.err = "";
    rpStart.planErr = "";
    rpStart.q = "";
  };
  function rpStartPlanCardHTML(clientId, pl) {
    const isDraft = pl.status === "draft" || !pl.v || FHE.validateAll(pl.v).length > 0;
    const M0 = typeof cr === "function" ? cr : FHE.currency, M = x => String(M0(x)).replace("\u20b9 ", "\u20b9");
    const stepText = pl.step ? stepLabel(pl.step) : "Basic Details";
    const meta = [];
    if (pl.v && !FHE.isBlank(pl.v.age)) meta.push(`Age ${esc(pl.v.age)}` + (!FHE.isBlank(pl.v.retire) ? ` \u2192 ${esc(pl.v.retire)}` : ""));
    if (pl.v && !FHE.isBlank(pl.v.corpus)) meta.push(`Corpus ${esc(M(Number(pl.v.corpus) || 0))}`);
    if (pl.t) meta.push(`Updated ${esc(fhpFmtDate(pl.t))}`);
    return `<article class="rp-start-pcard${pl.active ? " is-active" : ""}">` +
      `<div class="rp-start-phd"><div><b>${esc(pl.name)}</b>` +
      `<span class="rp-start-badge ${isDraft ? "is-draft" : "is-done"}">${isDraft ? `Draft \u00b7 ${esc(stepText)}` : "Completed"}</span></div>` +
      `${meta.length ? `<p class="rp-start-pmeta">${meta.join(" \u00b7 ")}</p>` : ""}</div>` +
      `<div class="rp-start-pact">` +
      `<button type="button" class="p" data-rp-start-continue="${esc(pl.id)}" data-rp-start-cid="${esc(clientId)}">Continue Existing Plan</button>` +
      `${!isDraft ? `<button type="button" data-rp-start-dash="${esc(pl.id)}" data-rp-start-cid="${esc(clientId)}">View Dashboard</button>` : ""}` +
      `</div></article>`;
  }
  function rpStartPageHTML() {
    const P = fhpEnsure(), real = fhpRealClients();
    if (rpStart.clientId && (!P || !P.profiles[rpStart.clientId])) rpStart.clientId = null;

    if (rpStart.clientId) {
      const pr = P.profiles[rpStart.clientId], nm = fhpDisplayName(pr.name), plans = fhpClientPlans(pr);
      const ini = nm.split(/\s+/).filter(Boolean).slice(0, 2).map(w => Array.from(w)[0].toUpperCase()).join("");
      if (!plans.length) {
        return `<div class="fh-page rp-start-page"><section class="card rp-start-card">` +
          `<div class="rp-start-head"><button type="button" class="rp-start-back" data-rp-start="back">\u2190 Back to clients</button>` +
          `<div class="rp-start-who"><span class="fhp-av sm" aria-hidden="true">${esc(ini)}</span><div><span class="fhp-eb">Selected client</span><h2>${esc(nm)}</h2></div></div></div>` +
          `<p class="rp-start-lede">No retirement plan exists for ${esc(nm)} yet. Start the guided retirement planning wizard to build their plan.</p>` +
          `<div class="rp-start-actions"><button type="button" class="p" data-rp-start-begin="${esc(rpStart.clientId)}">Start Retirement Planning Wizard</button></div></section>${rp2Nav("start")}</div>`;
      }
      const nextNum = plans.length + 1;
      return `<div class="fh-page rp-start-page">` +
        `<div class="rp-start-topcard"><button type="button" class="rp-start-back" data-rp-start="back">\u2190 Choose another client</button>` +
        `<div class="rp-start-who"><span class="fhp-av sm" aria-hidden="true">${esc(ini)}</span><div><span class="fhp-eb">Client selected \u00b7 ${plans.length} existing plan${plans.length === 1 ? "" : "s"}</span><h2>${esc(nm)}</h2></div></div></div>` +
        `<div class="rp-start-split">` +
        `<section class="card rp-start-card" aria-labelledby="rp-st-cont"><p class="dz-ey">Option 1</p><h3 id="rp-st-cont">Continue Existing Plan</h3>` +
        `<p class="rp-start-lede">Resume a saved or in-progress retirement plan with all saved information loaded.</p>` +
        `<div class="rp-start-plist">${plans.map(pl => rpStartPlanCardHTML(rpStart.clientId, pl)).join("")}</div></section>` +
        `<section class="card rp-start-card" aria-labelledby="rp-st-newp"><p class="dz-ey">Option 2</p><h3 id="rp-st-newp">Create Another Plan</h3>` +
        `<p class="rp-start-lede">Start a separate retirement plan for ${esc(nm)} without overwriting or changing existing plans.</p>` +
        `<form id="rp-start-pform" data-cid="${esc(rpStart.clientId)}" novalidate>` +
        `<label for="rp-start-pname">Plan Name</label>` +
        `<input id="rp-start-pname" maxlength="40" autocomplete="off" placeholder="e.g. Retirement Plan ${nextNum}" value="Retirement Plan ${nextNum}">` +
        `<div class="fh-err" id="rp-start-perr" role="alert"${rpStart.planErr ? "" : " hidden"}>${esc(rpStart.planErr)}</div>` +
        `<button type="submit" class="p" id="rp-start-create-plan">Create Another Plan</button></form></section>` +
        `</div>${rp2Nav("start")}</div>`;
    }

    if (!real.length) {
      return `<div class="fh-page rp-start-page"><section class="card rp-start-card rp-start-empty" aria-labelledby="rp-st-h">` +
        `<p class="dz-ey">Start Your Retirement Plan \u00b7 Step 1</p>` +
        `<h2 id="rp-st-h">Create your first client</h2>` +
        `<p class="rp-start-lede">No clients exist yet. Create a client profile to begin the guided retirement planning wizard.</p>` +
        `<form id="rp-start-newform" novalidate>` +
        `<label for="rp-start-cname">Client Name</label>` +
        `<input id="rp-start-cname" maxlength="30" autocomplete="off" placeholder="e.g. Rahul Sharma">` +
        `<div class="fh-err" id="rp-start-cerr" role="alert"${rpStart.err ? "" : " hidden"}>${esc(rpStart.err)}</div>` +
        `<button type="submit" class="p" id="rp-start-create-btn">Create Client &amp; Start Plan</button></form></section>${rp2Nav("start")}</div>`;
    }

    const ql = rpStart.q.trim().toLowerCase();
    const M0 = typeof cr === "function" ? cr : FHE.currency, M = x => String(M0(x)).replace("\u20b9 ", "\u20b9");
    let shownCount = 0;
    const cards = real.map(c => {
      const nm = fhpDisplayName(c.name), plans = fhpClientPlans(c), act = plans.find(p => p.active) || plans[0] || null;
      const ini = nm.split(/\s+/).filter(Boolean).slice(0, 2).map(w => Array.from(w)[0].toUpperCase()).join("");
      const hit = !ql || nm.toLowerCase().includes(ql) || c.name.toLowerCase().includes(ql);
      if (hit) shownCount++;
      const sub = !plans.length
        ? "No retirement plan yet"
        : `${plans.length} plan${plans.length === 1 ? "" : "s"}` +
          (act && act.v && !FHE.isBlank(act.v.age) ? ` \u00b7 Age ${esc(act.v.age)}` + (!FHE.isBlank(act.v.retire) ? `\u2192${esc(act.v.retire)}` : "") : "") +
          (act && act.v && !FHE.isBlank(act.v.corpus) ? ` \u00b7 ${esc(M(Number(act.v.corpus) || 0))}` : "");
      return `<article class="rp-start-client${c.active ? " is-active" : ""}" data-rp-start-name="${esc((nm + " " + c.name).toLowerCase())}"${hit ? "" : " hidden"}>` +
        `<div class="rp-start-cwho"><span class="fhp-av sm" aria-hidden="true">${esc(ini)}</span><div><b>${esc(nm)}${c.active ? ' <span class="rp-start-cur">Active</span>' : ""}</b><small>${sub}</small></div></div>` +
        `<button type="button" class="p" data-rp-start-client="${esc(c.id)}">Select Client</button></article>`;
    }).join("");

    return `<div class="fh-page rp-start-page">` +
      `<section class="card rp-start-card" aria-labelledby="rp-st-list">` +
      `<div class="rp-start-hdr"><div><p class="dz-ey">Start Your Retirement Plan</p><h2 id="rp-st-list">Select a Client</h2>` +
      `<p class="rp-start-lede">Choose an existing client to continue a plan or create a new one.</p></div>` +
      `<button type="button" data-rp-start="toggle-new" aria-expanded="${rpStart.newMode}">${rpStart.newMode ? "Cancel" : "+ Add New Client"}</button></div>` +
      `${rpStart.newMode ? `<form id="rp-start-newform" class="rp-start-inline" novalidate><label for="rp-start-cname">New Client Name</label><div class="rp-start-row"><input id="rp-start-cname" maxlength="30" autocomplete="off" placeholder="e.g. Ananya Rao"><button type="submit" class="p" id="rp-start-create-btn">Create &amp; Start</button></div><div class="fh-err" id="rp-start-cerr" role="alert"${rpStart.err ? "" : " hidden"}>${esc(rpStart.err)}</div></form>` : ""}` +
      `${real.length > 4 ? `<div class="rp-start-search"><input type="search" id="rp-start-q" data-rp-start-q placeholder="Search clients\u2026" aria-label="Search clients" value="${esc(rpStart.q)}"></div>` : ""}` +
      `<div class="rp-start-grid">${cards}</div>` +
      `<p class="rp-start-lede" data-rp-start-none${shownCount ? " hidden" : ""}>No clients match your search.</p>` +
      `</section>${rp2Nav("start")}</div>`;
  }

  document.addEventListener("change", e => {
    if (e.target && e.target.id === "rp-plan-sel") {
      const P = fhpEnsure();
      if (P) fhpSelectPlan(P.active, e.target.value, true);
    }
  });
  document.addEventListener("input", e => {
    if (e.target && e.target.matches && e.target.matches("[data-rp-start-q]")) {
      rpStart.q = e.target.value;
      const ql = rpStart.q.trim().toLowerCase();
      const scope = (e.target.closest && e.target.closest(".rp-start-page")) || document;
      let shown = 0;
      if (scope && scope.querySelectorAll) {
        scope.querySelectorAll(".rp-start-client").forEach(card => {
          const nm = String(card.getAttribute("data-rp-start-name") || "");
          const hit = !ql || nm.includes(ql);
          if (card.hidden !== !hit) card.hidden = !hit;
          if (hit) shown++;
        });
        const noneEl = scope.querySelector("[data-rp-start-none]");
        if (noneEl) noneEl.hidden = shown > 0;
      }
    }
  });
  document.addEventListener("submit", e => {
    const nf = e.target && e.target.id === "rp-start-newform" ? e.target : null;
    if (nf) {
      e.preventDefault();
      const inp = document.getElementById("rp-start-cname");
      const r = fhpCreateClientOnly(inp ? inp.value : "");
      if (r.err) {
        rpStart.err = r.err;
        const errEl = document.getElementById("rp-start-cerr");
        if (errEl) { errEl.textContent = r.err; errEl.hidden = false; }
        return;
      }
      rpStart.err = ""; rpStart.newMode = false; rpStart.clientId = null;
      fhpResetWizardBuffers();
      FH.planId = null;
      FH.pendingNewPlan = { clientId: r.id, name: "Retirement Plan 1" };
      if (typeof render === "function") render();
      fhOpen("status", { freshPlan: true });
      return;
    }
    const pf = e.target && e.target.id === "rp-start-pform" ? e.target : null;
    if (pf) {
      e.preventDefault();
      const cid = pf.dataset.cid, P = fhpEnsure(), pr = P && P.profiles[cid];
      if (!pr) return;
      const inp = document.getElementById("rp-start-pname"), plans = fhpClientPlans(pr);
      const rawName = String(inp ? inp.value : "").replace(/\s+/g, " ").trim().slice(0, 40) || ("Retirement Plan " + (plans.length + 1));
      if (plans.some(pl => pl.name.toLowerCase() === rawName.toLowerCase())) {
        rpStart.planErr = "A plan with this name already exists for this client.";
        const pe = document.getElementById("rp-start-perr");
        if (pe) { pe.textContent = rpStart.planErr; pe.hidden = false; }
        return;
      }
      rpStart.planErr = "";
      P.active = cid;
      fhpResetWizardBuffers();
      FH.planId = null;
      FH.pendingNewPlan = { clientId: cid, name: rawName };
      fhOpen("status", { freshPlan: true });
    }
  });
  document.addEventListener("click", e => {
    const sc = e.target.closest && e.target.closest("[data-rp-start-client]");
    if (sc) {
      const cid = sc.dataset.rpStartClient, P = fhpEnsure(), pr = P && P.profiles[cid];
      if (!pr) return;
      const plans = fhpClientPlans(pr);
      rpStart.err = ""; rpStart.planErr = "";
      if (!plans.length) {
        P.active = cid; S.fh = null;
        if (typeof save === "function") save();
        fhpResetWizardBuffers();
        FH.planId = null;
        FH.pendingNewPlan = { clientId: cid, name: "Retirement Plan 1" };
        fhOpen("status", { freshPlan: true });
      } else {
        rpStart.clientId = cid;
        if (typeof render === "function") render();
      }
      return;
    }
    const bg = e.target.closest && e.target.closest("[data-rp-start-begin]");
    if (bg) {
      const cid = bg.dataset.rpStartBegin, P = fhpEnsure();
      if (!P || !P.profiles[cid]) return;
      P.active = cid; S.fh = null;
      if (typeof save === "function") save();
      fhpResetWizardBuffers();
      FH.planId = null;
      FH.pendingNewPlan = { clientId: cid, name: "Retirement Plan 1" };
      fhOpen("status", { freshPlan: true });
      return;
    }
    const ct = e.target.closest && e.target.closest("[data-rp-start-continue]");
    if (ct) {
      const pid = ct.dataset.rpStartContinue, cid = ct.dataset.rpStartCid, P = fhpEnsure(), pr = P && P.profiles[cid];
      if (!pr) return;
      const plans = fhpEnsurePlans(pr), pl = plans[pid];
      if (!pl) return;
      P.active = cid; pr.activePlan = pid;
      pr.v = pl.v ? Object.assign({}, pl.v) : null; pr.t = pl.t || 0; pr.rep = pl.rep ? 1 : 0;
      S.fh = pr.v ? { v: Object.assign({}, pr.v), t: pr.t, rep: pr.rep } : null;
      if (typeof save === "function") save();
      fhpResetWizardBuffers();
      FH.planId = pid;
      FH.pendingNewPlan = null;
      fhOpen("status", { step: pl.step || "family" });
      return;
    }
    const ds = e.target.closest && e.target.closest("[data-rp-start-dash]");
    if (ds) {
      fhpSelectPlan(ds.dataset.rpStartCid, ds.dataset.rpStartDash, true);
      if (typeof window !== "undefined" && typeof window.scrollTo === "function") window.scrollTo(0, 0);
      return;
    }
    const act = e.target.closest && e.target.closest("[data-rp-start]");
    if (act) {
      if (act.dataset.rpStart === "back") { rpStart.clientId = null; rpStart.planErr = ""; }
      else if (act.dataset.rpStart === "toggle-new") { rpStart.newMode = !rpStart.newMode; rpStart.err = ""; }
      if (typeof render === "function") render();
    }
  });

  window.fhPage = function () {
    if (RP.tab === "start") {
      ensureSxCss();
      return rpStartPageHTML();
    }
    const sv = savedState(), ok = !!(sv && FHE.validateAll(sv.v).length === 0);
    const cur = (fhpList().find(p => p.active) || { name: "" }).name;
    if (RP.tab === "report") {
      const view = RP.rv === "yy" ? "yy" : "clients";
      const sub = `<div class="seg" role="group" aria-label="Report type"><button type="button" data-rp="rv:clients" aria-pressed="${view === "clients"}">Clients</button><button type="button" data-rp="rv:yy" aria-pressed="${view === "yy"}">Year by Year</button></div>`;
      const none = `<div class="card em">No saved retirement plan yet. Open <b>Edit Inputs</b> below, answer the steps and press <b>Finish</b>.</div>`;
      const mb = `<div class="fhp fhp-m">${fhpBarHTML(false)}</div>`;
      if (view === "clients") return `<div class="fh-page rp2-pagew">${mb}<div class="rph"><div>${window.rptHead("Clients", "Every saved retirement plan. Switch to a plan to see its summary, goals and cash flow.")}</div><div class="rpr">${sub}</div></div>${fhpCards()}${rp2Nav("report")}</div>`;
      return `<div class="fh-page rp2-pagew">${mb}<div class="rph"><div>${window.rptHead("Year By Year Status", cur + " \u00b7 retirement plan, year by year: money out, money coming in, and the money left at the end of each year.")}</div><div class="rpr">${sub}</div></div>${ok ? `<div class="hz-sec">${window.hzReport()}</div>` : none}${rp2Nav("report")}</div>`;
    }
    const none = rp2Welcome();
    ensureSxCss();
    return `<div class="fh-page rp2-page">${String(cur || "").trim() ? "" : `<div class="fhp fhp-m">${fhpBarHTML(false)}</div>`}${clientHero(cur, sv && sv.v)}${ok ? `<div class="rptv" id="rptv">${rptInner()}</div>` : none}${rp2Nav("status")}</div>`;
  };

  document.addEventListener("click", e => {
    const c = e.target.closest && e.target.closest("[data-rp2-age]");
    if (c) { simSet(Number(c.dataset.rp2Age)); return; }
    const o = e.target.closest && e.target.closest("[data-rp2-open]");
    if (o) { const d = document.getElementById("rp2-ac-" + o.dataset.rp2Open); if (d) { d.open = true; if (d.scrollIntoView) d.scrollIntoView({ behavior: "smooth", block: "start" }); } }
  });

  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-fh-open]");
    if (b) fhOpen(b.dataset.fhOpen);
  });

  function fhOpen(sec, opts) {
    const dg = document.getElementById("dg");
    if (!dg || dg.open) return;
    if (opts && opts.freshPlan) {
      initValues();
      FH.mode = "wizard";
      FH.step = "family";
      FH.dirty = false;
      FH.freshPlan = true;
      FH.sig = "";
      memo = { key: "", r: null };
    } else {
      syncFromState();
      if (opts && opts.step) { FH.step = opts.step; FH.mode = "wizard"; }
    }
    FH.sec = sec === "summary" ? "summary" : sec === "milestones" ? "milestones" : "status";
    dg.className = "";
    dg.innerHTML = markup();
    dg.classList.add("hf", "fh");
    dg.setAttribute("aria-labelledby", "fh-title");
    root = dg.querySelector("#fh");
    bind();
    refresh();
    applyView();
    document.documentElement.classList.add("fh-on");
    dg.addEventListener("close", () => {
      dg.classList.remove("fh"); dg.removeAttribute("aria-labelledby");
      document.documentElement.classList.remove("fh-on");
      if (!FH.skipCloseRender) {
        persistDraft(FH.step);
        try {
          if (typeof UI !== "undefined" && (UI.tab === "Retirement planner" || UI.tab === "RP Reports") && typeof render === "function") {
            if (UI.tab === "RP Reports") UI.tab = "Retirement planner";
            RPT.tab = FH.smTab; render();
          }
        } catch (e) { /* page refresh is cosmetic */ }
      }
      FH.skipCloseRender = false;
    }, { once: true });
    dg.showModal();
    const first = FH.sec === "summary" ? $("s-summary") : FH.sec === "milestones" ? $("s-milestones") : (root.querySelector(".fh-panel:not([hidden]) input:not([type=hidden]), .fh-panel:not([hidden]) select") || $("p-" + FH.step));
    if (first) first.focus({ preventScroll: true });
  }
  window.fhOpen = fhOpen;
})();
