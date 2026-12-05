/* Retirement Planner UI — Wizard markup, validation, income & lump-sum editors (extracted from ui.js) */
(function () {
  "use strict";
  const NS = window.__RPUI_NS;
  const { CORE, FHE, esc, FH, amtText, eduWhen, wedAge, $, $$, kids, steps, stepLabel, result } = NS;
  const hpHead = (...a) => NS.hpHead(...a);
  const renderSummaryX = (...a) => NS.renderSummaryX(...a);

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

  function markup() {
    return `<form id="fh" novalidate><h2><span id="fh-title">Vriddhi</span><span class="fh-pill" id="fh-pill" hidden></span><span class="fh-hact"><button type="button" id="fh-sx-dl" hidden>Download Report</button><button type="button" id="fh-sx-add" hidden>Add to Planner</button><button type="button" id="fh-hedit">\u270f\ufe0f Edit Plan</button><button type="button" id="fh-hx" class="vr-ib vr-ib-close" title="Close" aria-label="Close"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></span></h2>

<div id="fh-s-status" role="tabpanel" aria-label="Plan inputs">
<div id="fh-wizard">
<div class="fh-top"><span id="fh-count">Step 1 of 6</span><span>* required</span></div>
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

<div class="tb"><button type="button" id="fh-close">Cancel</button><button type="button" id="fh-back">Back</button><button type="button" id="fh-edit" hidden>Edit inputs</button><button type="button" class="p" id="fh-next">Continue</button><button type="button" class="p" id="fh-finish" hidden>Finish</button><button type="button" class="p" id="fh-report" hidden>Done</button><button type="button" class="p" id="fh-dl" hidden>Download Report</button></div>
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
  const dirty = () => { if (FH.mode === "done") FH.mode = "wizard"; };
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
  const focusLump = sel => { const el = CORE.root.querySelector(sel); if (el) el.focus(); };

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
    const calc = CORE.root.querySelector(`[data-fh-lump-calc="${k}"]`);
    if (calc) { calc.textContent = lumpIncomeText(k, row); calc.title = spent ? LUMP_SPENT_TIP : ""; }
    const issues = lumpIssues(k, row);
    for (const part of LUMP_PARTS) setErr(part + k, issues[part] || "");
    const hint = CORE.root.querySelector(`[data-fh-lump-hint="${k}"]`);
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


  Object.assign(NS, {
    COLLEGE_YEARS, setField, autofillFromFamily, applyDefaultAllocation,
    ptHTML, pills, markup, setErr, clearErrs, clearInvalid, gap, buildNav,
    updateVisibility, INC_PARTS, incCount, updateIncomeUI, dirty,
    editStream, addStream, finishStream, cancelStream, deleteStream, undoDelete,
    indianAmount, updateLumpRow, addLumpSum, editLump, finishLump, cancelLump,
    deleteLumpSum, undoLumpDelete, updateLive, fillDetail, renderSummarySection
  });
})();
