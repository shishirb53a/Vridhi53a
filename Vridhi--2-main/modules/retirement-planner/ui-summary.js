/* Retirement Planner UI — Summary scorecard, Reports tab, downloads & milestones (extracted from ui.js) */
(function () {
  "use strict";
  const NS = window.__RPUI_NS;
  const { FHE, esc, FH, eduWhen, $, kids, result, savedState, syncFromState, ptHTML, pills, indianAmount } = NS;
  const ensureSxCss = (...a) => NS.ensureSxCss(...a);
  const simTr = (...a) => NS.simTr(...a);
  const simSt = (...a) => NS.simSt(...a);
  const fhpList = (...a) => NS.fhpList(...a);
  const fhOpen = (...a) => NS.fhOpen(...a);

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


  Object.assign(NS, {
    SX_CSS, sxParts, renderSummaryX, hdrActs, RPT, rp2Welcome, rptInner,
    updatePill, planEvents, renderMilestones
  });
})();
