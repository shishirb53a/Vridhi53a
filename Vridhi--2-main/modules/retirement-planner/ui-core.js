
/* Retirement planner · pop-up (UI only). All maths lives in FreedomHorizon (engine).
   Opens in the shared <dialog id="dg"> like Add holding (same `hf` classes). Two top-level sections:
     1. Plan    - the input steps: Family, Planning Period, Money Buckets, Household, College, Weddings
     2. Summary - the calculated results
   Finish validates and saves, then opens the summary. Only one calculation exists (see result()). */
(function () {
  "use strict";
  const NS = (window.__RPUI_NS = window.__RPUI_NS || {});
  const CORE = (NS.CORE = { root: null, memo: { key: "", r: null }, simAge: null });
  const fhpStore = (...a) => NS.fhpStore(...a);

  const FHE = window.FreedomHorizon;
  const esc = s => String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* Working copy of the inputs lives in FH.v. It is persisted only by Finish, inside Vriddhi's own state
     object (S.fh) via the app's save(), so it follows the same per-user storage and cloud sync as holdings. */
  const FH = { v: null, step: "family", house: "expenses", plan: "ready", incEdit: 0, incNew: 0, incUndo: null, lumpEdit: 0, lumpNew: 0, lumpUndo: null, sel: { college: 1, weddings: 1 }, sig: "",
    sec: "status", mode: "wizard", doneAt: 0, defAlloc: false, smTab: "buckets", lumpRange: "" };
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
  /* root lives on CORE.root */
  const $ = id => CORE.root ? CORE.root.querySelector("#fh-" + id) : null;
  const $$ = sel => CORE.root ? Array.from(CORE.root.querySelectorAll(sel)) : [];
  const kids = () => { const n = Number(FH.v.children); return n === 1 || n === 2 ? n : 0; };
  const steps = () => FHE.stepsFor(kids());
  const stepLabel = name => FHE.STEP_LABELS[name] || name;

  // One calculation per input state, shared by every view (wizard Result, status summary, detailed summary).
  /* memo lives on CORE.memo */
  function result() {
    /* Policy payouts come from the Policies module, not from FH.v: include them in the key, otherwise linking or editing a policy
       after the first calculation keeps returning the old (policy-less) result. */
    let pk = "";
    try { pk = JSON.stringify(FHE.policyStreams().map(q => [q.k, q.name, q.byYear])); } catch (e) { pk = ""; }
    const key = JSON.stringify(FH.v) + "|" + pk;
    if (CORE.memo.key !== key) CORE.memo = { key, r: FHE.calculate(FH.v) };
    return CORE.memo.r;
  }

  /* ---------- persistence (Vriddhi's S + save() pattern) ---------- */
  const savedState = () => { try { const f = typeof S !== "undefined" && S && S.fh; return f && f.v ? f : null; } catch (e) { return null; } };
  function persist(rep) {
    if (typeof S === "undefined") return;
    S.fh = { v: Object.assign({}, FH.v), t: Date.now(), rep: rep ? 1 : (S.fh && S.fh.rep ? 1 : 0) };
    fhpStore();
    if (typeof save === "function") save();
    FH.doneAt = S.fh.t;
  }
  function applySaved(sv) {
    initValues();
    for (const k of Object.keys(FH.v)) if (k in sv.v) FH.v[k] = String(sv.v[k]);
    for (const c of [1, 2]) {                                    // plans saved before these boxes existed
      if (!("classToday" + c in sv.v)) FH.v["classToday" + c] = String(Math.min(12, Math.max(1, 12 - (Number(FH.v["feeYears" + c]) - NS.COLLEGE_YEARS))));
    }
    if (!("incomeOn" in sv.v) && Number(sv.v.income) > 0 && Number(sv.v.incomeYears) > 0) {      // saved before the income streams: one stream, this month for that many years
      const w = FHE.incomeWindow({ age: "0", until: String(Math.round(Number(sv.v.incomeYears))) });
      Object.assign(FH.v, { incomeOn: "1", incomeCount: "1", incAmt1: String(sv.v.income), incGrowth1: String(sv.v.incomeGrowth == null ? 2 : sv.v.incomeGrowth), incFrom1: w.from, incTo1: w.to });
    }
    ensureIncomeValues();
    ensureLumpSumValues();
    if (!("preOn" in sv.v)) FH.v.preOn = "0";                   // plans saved before the earning phase existed keep working unchanged
    CORE.memo = { key: "", r: null };
    if (FHE.validateAll(FH.v).length === 0) { FH.mode = "done"; FH.doneAt = sv.t || 0; }
    else { FH.mode = "wizard"; FH.step = "family"; }
  }
  function syncFromState() {
    const sv = savedState();
    if (!FH.v) { initValues(); if (sv) applySaved(sv); return; }
    if (FH.mode === "done") {               // not mid-edit: follow whatever is saved (including another device)
      if (sv) applySaved(sv);
      else { initValues(); FH.mode = "wizard"; FH.step = "family"; CORE.memo = { key: "", r: null }; }
    }
  }


  Object.assign(NS, {
    FHE, esc, FH, ALLOC_IDS, amtText, eduWhen, wedAge,
    $, $$, kids, steps, stepLabel, result, savedState, persist, syncFromState
  });
})();
