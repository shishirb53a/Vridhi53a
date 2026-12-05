/* Retirement Planner UI — Client profiles store, CRUD, fhpBar & corpus holdings picker (extracted from ui.js) */
(function () {
  "use strict";
  const NS = window.__RPUI_NS;
  const {
    CORE, FHE, esc, FH, amtText, $, syncFromState,
    setField, applyDefaultAllocation, dirty, updateLive, RPT, RP
  } = NS;
  const FHP = (NS.FHP = {
    drawerOpen: false, closeTimer: 0, cmpSel: [], cmpMode: false, detOpen: {},
    query: "", returnFocusId: "fhp-sel", inMutation: false, inlineVer: 0, openKebab: null, repositionRaf: 0
  });
  const fhpEnsurePortalLazy = (...a) => NS.fhpEnsurePortalLazy && NS.fhpEnsurePortalLazy(...a);
  const fhpSyncOpenViews = (...a) => NS.fhpSyncOpenViews(...a);
  const fhpBarHTML = (...a) => NS.fhpBarHTML(...a);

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
  function fhpEnsure() {
    if (typeof S === "undefined" || !S) return null;
    let P = S.fhp;
    if (!P || typeof P !== "object" || !P.profiles || !Object.keys(P.profiles).length) {
      const nm = fhpDefaultName(), id = fhpSlug(nm);
      const cur = S.fh && S.fh.v ? { v: Object.assign({}, S.fh.v), t: S.fh.t || 0, rep: S.fh.rep ? 1 : 0 } : { v: null, t: 0, rep: 0 };
      P = S.fhp = { active: id, profiles: { [id]: Object.assign({ name: nm, created: Date.now() }, cur) } };
    }
    if (!Object.prototype.hasOwnProperty.call(P.profiles, P.active)) P.active = Object.keys(P.profiles)[0];
    return P;
  }
  function fhpStore() {                           // the saved plan (S.fh) goes into the active profile
    const P = fhpEnsure();
    if (!P || !S.fh) return;
    const pr = P.profiles[P.active];
    if (!pr) return;
    pr.v = Object.assign({}, S.fh.v);
    pr.t = S.fh.t;
    pr.rep = S.fh.rep ? 1 : 0;
  }
  const fhpList = () => { const P = fhpEnsure(); return P ? Object.keys(P.profiles).map(id => Object.assign({ id, active: id === P.active }, P.profiles[id])) : []; };
  /* Handed to the Policies module (VRPolicy.plannerClients / policiesFor), like window.gppClientList for the Goal Planner. Calling it also creates
     the first retirement profile when the planner has not been opened yet, so Policies can share payouts with it and the planner counts them. */
  window.fhpClientList = () => fhpList().map(p => ({ id: p.id, name: p.name }));
  const fhpUniqueId = (name, P) => { let base = fhpSlug(name), id = base, i = 2; while (id in Object.prototype || Object.prototype.hasOwnProperty.call(P.profiles, id)) id = base.slice(0, 20) + "-" + i++; return id; };
  const fhpTaken = (name, P, exceptId) => Object.keys(P.profiles).some(id => id !== exceptId && P.profiles[id].name.toLowerCase() === name.toLowerCase());

  /* fhpDrawerOpen..fhpReturnFocusId live on FHP */
  /* fhpInMutation..fhpRepositionRaf live on FHP */

  function fhpResetWizardBuffers() {
    FH.v = null; FH.step = "family"; FH.house = "expenses"; FH.plan = "ready";
    FH.incEdit = 0; FH.incNew = 0; FH.incUndo = null; FH.lumpEdit = 0; FH.lumpNew = 0; FH.lumpUndo = null;
    FH.sel = { college: 1, weddings: 1 }; FH.sig = ""; FH.mode = "wizard"; FH.doneAt = 0; FH.lumpRange = "";
  }
  function fhpReadOnly() {
    const a = typeof window !== "undefined" ? window.VR_ACCESS : null;
    return !!(typeof window !== "undefined" && window.VR_PROD && window.VRSB && a && !a.error && (a.permissions || []).indexOf("write_data") < 0);
  }
  function fhpSwitch(id, toPlan) {
    const P = fhpEnsure();
    if (!P || !Object.prototype.hasOwnProperty.call(P.profiles, id)) return false;
    P.active = id;
    const q = P.profiles[id];
    S.fh = q.v ? { v: Object.assign({}, q.v), t: q.t || 0, rep: q.rep ? 1 : 0 } : null;
    if (fhpReadOnly()) {
      if (typeof window !== "undefined") window.__vrReportCalcCache = null;
    } else if (typeof save === "function") {
      save();
    }
    fhpResetWizardBuffers();
    CORE.memo = { key: "", r: null }; CORE.simAge = null; RPT.tab = null;
    RP.sel = -1;
    hpReset();
    syncFromState();
    if (toPlan) {
      RP.tab = "status";
      if (typeof UI !== "undefined" && UI.tab === "RP Reports") UI.tab = "Retirement planner";
    }
    FHP.inlineVer++;
    if (typeof render === "function") render();
    return true;
  }
  function fhpAdd(name) {
    const P = fhpEnsure(), nm = fhpName(name);
    if (!P) return "Could not add the client.";
    if (!nm) return "Enter a client name.";
    if (Object.keys(P.profiles).length >= FHP_MAX) return `You can keep up to ${FHP_MAX} clients.`;
    if (fhpTaken(nm, P)) return "A client with this name already exists.";
    const id = fhpUniqueId(nm, P);
    P.profiles[id] = { name: nm, v: null, t: 0, rep: 0, created: Date.now() };
    fhpSwitch(id, true);
    return "";
  }
  function fhpRename(id, name) {
    const P = fhpEnsure(), nm = fhpName(name);
    if (!P || !P.profiles[id]) return "Could not rename.";
    if (!nm) return "Enter a name.";
    if (fhpTaken(nm, P, id)) return "A person with this name already exists.";
    P.profiles[id].name = nm;
    FHP.inlineVer++;
    if (typeof save === "function") save(); if (typeof render === "function") render();
    return "";
  }
  function fhpDuplicate(id) {
    const P = fhpEnsure();
    if (!P || !P.profiles[id] || Object.keys(P.profiles).length >= FHP_MAX) return null;
    const src = P.profiles[id]; let nm = fhpName(src.name + " (copy)"), i = 2;
    while (fhpTaken(nm, P)) nm = fhpName(src.name).slice(0, 24) + " (copy " + i++ + ")";
    const nid = fhpUniqueId(nm, P);
    P.profiles[nid] = { name: nm, v: src.v ? Object.assign({}, src.v) : null, t: src.t || 0, rep: src.rep ? 1 : 0, hold: src.hold ? JSON.parse(JSON.stringify(src.hold)) : undefined, created: Date.now() };
    FHP.inlineVer++;
    if (typeof save === "function") save();
    FHP.inMutation = true;
    try { if (typeof render === "function") render(); } finally { FHP.inMutation = false; }
    fhpSyncOpenViews();
    return nm;
  }
  function fhpDelete(id) {
    const P = fhpEnsure();
    if (!P || !P.profiles[id] || Object.keys(P.profiles).length < 2) return null;
    const snap = P.profiles[id], wasActive = P.active === id;
    delete P.profiles[id];
    FHP.cmpSel = FHP.cmpSel.filter(x => x !== id);
    delete FHP.detOpen[id];
    FHP.inlineVer++;
    FHP.inMutation = true;
    try {
      if (wasActive) fhpSwitch(Object.keys(P.profiles)[0], false);
      else { if (typeof save === "function") save(); if (typeof render === "function") render(); }
    } finally { FHP.inMutation = false; }
    fhpSyncOpenViews();
    return { id, snap, wasActive };
  }
  function fhpRestore(x) {
    const P = fhpEnsure(); if (!P || !x || P.profiles[x.id]) return;
    P.profiles[x.id] = x.snap;
    FHP.inlineVer++;
    FHP.inMutation = true;
    try {
      if (x.wasActive) fhpSwitch(x.id, false);
      else { if (typeof save === "function") save(); if (typeof render === "function") render(); }
    } finally { FHP.inMutation = false; }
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
      const sid = fhpUniqueId(sm.name, P);
      P.profiles[sid] = { name: sm.name, v, t: Date.now(), rep: 0, created: Date.now() };
      if (!P.profiles[P.active]) P.active = sid;
      added++;
    }
    if (!added) return 0;
    FHP.inlineVer++;
    if (typeof save === "function") save();
    FHP.inMutation = true;
    try { if (typeof render === "function") render(); } finally { FHP.inMutation = false; }
    fhpSyncOpenViews();
    return added;
  }

  /* top bar: client switcher + "+ Add Person" (shown on the Retirement Planner screens) */
  window.fhpBar = function () {
    const el = document.getElementById("fhp"); if (!el) return;
    if (document.querySelector && document.querySelector("#m .vr-rpt-client")) {
      if (typeof UI !== "undefined" && (UI.tab === "Retirement planner" || UI.tab === "RP Reports")) {
        fhpEnsure();
        if (typeof fhpEnsurePortalLazy === "function") fhpEnsurePortalLazy(true);
      }
      el.hidden = true; el.innerHTML = ""; return;
    }
    if (typeof UI !== "undefined" && (UI.tab === "Dashboard" || (UI.tab === "Holdings" && UI.hv == null && (!document.querySelector || document.querySelector("#m .hp-head"))) || (UI.tab === "Reports" && (!UI.rv || UI.rv === "year") && document.querySelector && document.querySelector("#m .ap-head"))) && typeof window.gppDashClient === "function") { el.hidden = true; el.innerHTML = ""; return; }
    if (typeof GP !== "undefined" && typeof UI !== "undefined" && GP.includes(UI.tab) && typeof window.gppBarHTML === "function") { el.hidden = false; el.innerHTML = window.gppBarHTML(true); return; }
    if (typeof UI !== "undefined" && UI.tab === "Retirement planner" && typeof RP !== "undefined" && RP && RP.tab === "report" && RP.rv !== "yy") {
      fhpEnsure();
      fhpEnsurePortalLazy(true);
      el.hidden = true; el.innerHTML = ""; return;
    }
    if (typeof UI !== "undefined" && UI.tab === "Retirement planner" && typeof RP !== "undefined" && RP && RP.tab !== "report") {
      fhpEnsure();
      if (String((fhpList().find(p => p.active) || { name: "" }).name || "").trim()) { el.hidden = true; el.innerHTML = ""; return; }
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


  Object.assign(NS, {
    FHP_MAX, fhpName, fhpEnsure, fhpStore, fhpList,
    fhpSwitch, fhpAdd, fhpRename, fhpDuplicate, fhpDelete, fhpRestore, fhpLoadSamples, hpHead
  });
})();
