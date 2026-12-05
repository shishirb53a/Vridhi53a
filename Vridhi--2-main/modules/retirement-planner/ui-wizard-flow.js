/* Retirement Planner UI — How-it-works modal, wizard navigation & print area (extracted from ui.js) */
(function () {
  "use strict";
  const NS = window.__RPUI_NS;
  const {
    CORE, FHE, esc, FH, ALLOC_IDS, amtText, $, $$, kids, steps, result, savedState, persist,
    setField, autofillFromFamily, applyDefaultAllocation, setErr, clearErrs, clearInvalid,
    buildNav, updateVisibility, INC_PARTS, incCount, updateIncomeUI, dirty,
    editStream, addStream, finishStream, cancelStream, deleteStream, undoDelete,
    updateLumpRow, addLumpSum, editLump, finishLump, cancelLump, deleteLumpSum, undoLumpDelete,
    updateLive, fillDetail, renderSummarySection,
    SX_CSS, renderSummaryX, hdrActs, RPT, updatePill, renderMilestones
  } = NS;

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
    if ($("next")) $("next").hidden = !(status && !last);
    if ($("finish")) $("finish").hidden = !(status && last);
    if ($("edit")) $("edit").hidden = true;
    if ($("report")) $("report").hidden = true;
    if ($("dl")) $("dl").hidden = true;
    const tbar = CORE.root ? CORE.root.querySelector(".tb") : null; if (tbar) tbar.hidden = !status;
    if ($("bn")) $("bn").hidden = status;
    const he = $("hedit"); if (he) he.textContent = status ? "\ud83d\udcca Summary" : "\u270f\ufe0f Edit Plan";
    if (CORE.root) CORE.root.classList.toggle("fh-sumv", !status);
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
      const d = CORE.root.closest("dialog"); if (d) d.scrollTop = 0;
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
    updateFooter();
    const tabBtn = $("t-" + step);
    if (tabBtn && tabBtn.scrollIntoView) tabBtn.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (!opts || !opts.keepScroll) { const d = CORE.root && CORE.root.closest ? CORE.root.closest("dialog") : null; if (d) d.scrollTop = 0; }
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

  // Validates every step before `dest`, in order; sends the person to the first problem.
  function tryAdvance(dest) {
    const list = steps(), from = list.indexOf(FH.step), to = list.indexOf(dest);
    if (to > from) {
      for (let i = 0; i < to; i++) {
        const issues = FHE.validateStep(FH.v, list[i]);
        if (issues.length) { gotoIssue(issues[0]); return false; }
      }
    }
    clearErrs(); clearInvalid();
    show(dest);
    return true;
  }

  // Finish: validate everything, persist, and show the summary.
  function finish() {
    const issues = FHE.validateAll(FH.v);
    if (issues.length) { gotoIssue(issues[0]); return; }
    clearErrs(); clearInvalid();
    persist();
    FH.mode = "done";
    FH.sec = "summary";
    applyView();
  }

  // Done (on the Financial Freedom Summary): validate, save, mark the final report, close; the report then shows on the page.
  function doneReport() {
    const issues = FHE.validateAll(FH.v);
    if (issues.length) { gotoIssue(issues[0]); return; }
    clearErrs(); clearInvalid();
    persist(true);
    FH.mode = "done";
    RPT.tab = FH.smTab;
    CORE.root.closest("dialog").close();
    if (typeof UI !== "undefined") UI.tab = "Retirement planner";
    if (typeof render === "function") render();
    if (typeof window !== "undefined" && typeof window.scrollTo === "function") window.scrollTo(0, 0);
    if (typeof toast === "function") { try { toast("Added to the Retirement Planner"); } catch (e) { /* cosmetic */ } }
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
    CORE.root.addEventListener("input", e => {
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
    CORE.root.addEventListener("change", e => {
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
    CORE.root.addEventListener("submit", e => e.preventDefault());
    CORE.root.addEventListener("click", e => {
      const hero = e.target.closest("[data-fh-hero]");
      if (hero) { editInputs(); return; }
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.fhTop) { FH.sec = b.dataset.fhTop; applyView(); }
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
      else if (b.dataset.fhSx) { FH.smTab = b.dataset.fhSx; renderSummaryX(); const t = CORE.root.querySelector('[data-fh-sx="' + FH.smTab + '"]'); if (t) t.focus({ preventScroll: true }); }
      else if (b.id === "fh-hx") CORE.root.closest("dialog").close();
      else if (b.id === "fh-hedit") { if (FH.sec === "status") { FH.sec = "summary"; applyView(); } else editInputs(); }
      else if (b.dataset.fhEdit) editInputs();
      else if (b.id === "fh-sx-dl") downloadReport(FH.sec === "milestones" ? "milestones" : "summary");
      else if (b.id === "fh-sx-add") doneReport();
      else if (b.id === "fh-dl") downloadReport();
      else if (b.id === "fh-next") { const l = steps(); if (tryAdvance(l[Math.min(l.indexOf(FH.step) + 1, l.length - 1)]) && $("p-" + FH.step)) $("p-" + FH.step).focus({ preventScroll: true }); }
      else if (b.id === "fh-back") { const l = steps(); show(l[Math.max(l.indexOf(FH.step) - 1, 0)], { focusPanel: true }); }
      else if (b.id === "fh-finish") finish();
      else if (b.id === "fh-edit") editInputs();
      else if (b.id === "fh-report") doneReport();
      else if (b.id === "fh-close") CORE.root.closest("dialog").close();
    });
    CORE.root.addEventListener("keydown", e => {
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
    if (!CORE.root || !CORE.root.isConnected || !document.documentElement.classList.contains("fh-on")) return;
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


  Object.assign(NS, { applyView, show, refresh, bind });
})();
