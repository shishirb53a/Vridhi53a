/* Retirement Planner UI — Final report, simulation slider & fund allocation (extracted from ui.js) */
(function () {
  "use strict";
  const NS = window.__RPUI_NS;
  const { CORE, FHE, esc, eduWhen, $, savedState, gap, SX_CSS } = NS;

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
  /* simAge lives on CORE.simAge */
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
    if (CORE.simAge === null || CORE.simAge < age || CORE.simAge > max) CORE.simAge = until;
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
<div class="dz-ctl" style="grid-template-columns:1fr"><div class="dz-box"><div class="dz-bh"><label for="fh-ua" class="dz-ey">Show Plan Up To Age</label><output id="fh-ul" for="fh-ua" class="dz-pill" data-st="${simSt(v, CORE.simAge)}">Age ${CORE.simAge} · ${CORE.simAge - b.age} yrs</output></div><div class="stp"><button type="button" id="fh-um" aria-label="Decrease age by one year"${CORE.simAge <= b.age ? " disabled" : ""}>−</button><input id="fh-ua" type="range" min="${b.age}" max="${b.max}" step="1" value="${CORE.simAge}" data-st="${simSt(v, CORE.simAge)}" style="background:${simFill(CORE.simAge, b.age, b.max, v)}" aria-label="Show the plan up to this age"><button type="button" id="fh-up" aria-label="Increase age by one year"${CORE.simAge >= b.max ? " disabled" : ""}>+</button></div><div class="dz-rng"><span>${b.age} Yrs</span><span>Current: ${b.age}</span><span>${b.max} Yrs</span></div><div class="fh-exp" id="fh-exp" aria-live="polite">${simExpHTML(v, CORE.simAge)}</div></div></div>
<div id="fh-sim-tbl" aria-live="polite">${simTableHTML(v, CORE.simAge)}</div>
<div class="fh-hx" id="fh-sim-house" aria-live="polite">${simHouseHTML(v, CORE.simAge)}</div></section>`;
  }
  function simSet(a) {
    const sv = savedState();
    if (!sv) return;
    const b = simRange(sv.v);
    CORE.simAge = Math.min(b.max, Math.max(b.age, Math.round(a)));
    const $s = id => document.getElementById(id), ua = $s("fh-ua");
    if (!ua) return;
    const st0 = simSt(sv.v, CORE.simAge), pc = b.max > b.age ? (CORE.simAge - b.age) / (b.max - b.age) * 100 : 0;
    ua.value = CORE.simAge; ua.style.background = `linear-gradient(to right,var(--sl-${st0}) 0%,var(--sl-${st0}) ${pc}%,var(--bd) ${pc}%,var(--bd) 100%)`; ua.setAttribute("data-st", st0); const ul0 = $s("fh-ul"); if (ul0) ul0.setAttribute("data-st", st0);
    $s("fh-ul").textContent = `Age ${CORE.simAge} \u00b7 ${CORE.simAge - b.age} yrs`; const ex0 = $s("fh-exp"); if (ex0) ex0.innerHTML = simTr(simExpHTML(sv.v, CORE.simAge));
    $s("fh-um").disabled = CORE.simAge <= b.age; $s("fh-up").disabled = CORE.simAge >= b.max;
    const t = $s("fh-sim-tbl"), h = $s("fh-sim-house"), ys = $s("rp2-yy-s");
    if (t) t.innerHTML = simTr(simTableHTML(sv.v, CORE.simAge));
    if (h) h.innerHTML = simTr(simHouseHTML(sv.v, CORE.simAge));
    if (ys) ys.textContent = `to age ${CORE.simAge}`;
    document.querySelectorAll("[data-rp2-age]").forEach(c => c.setAttribute("aria-pressed", String(Number(c.dataset.rp2Age) === CORE.simAge)));
    allocRefresh(sv.v);
  }
  document.addEventListener("input", e => { if (e.target && e.target.id === "fh-ua") simSet(Number(e.target.value)); });
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("#fh-um,#fh-up");
    if (b && CORE.simAge !== null) simSet(CORE.simAge + (b.id === "fh-um" ? -1 : 1));
  });

  /* ---------- Fund Allocation: same donut + bars as the Dashboard's Asset Allocation, with Today / At age ----------
     "At age" follows the Plan Simulation slider. */
  let allocMode = "at";
  const ALLOC_COL = ["#1f6feb", "#2f9e44", "#d6336c", "#0d9488", "#8b5cf6", "#f08c00", "#868e96"];
  function allocHTML(v, cls) {
    simRange(v);
    const at = allocMode === "at", M = simM, age = Number(v.age);
    const items = FHE.bucketsAt(v, at ? CORE.simAge : null).map((x, i) => Object.assign({ c: ALLOC_COL[i % ALLOC_COL.length] }, x));
    const pos = items.filter(x => x.value > 0), neg = items.filter(x => x.value < -0.5), sp = pos.reduce((s, x) => s + x.value, 0);
    const total = items.reduce((s, x) => s + x.value, 0), pc = x => sp ? x / sp * 100 : 0;
    let acc = 0;
    const arcs = pos.map(x => { const s = pc(x.value), o = acc; acc += s; return `<circle cx="110" cy="110" r="82" fill="none" stroke="${x.c}" stroke-width="24" pathLength="100" stroke-dasharray="${Math.max(0, s - .4).toFixed(2)} ${(100 - Math.max(0, s - .4)).toFixed(2)}" stroke-dashoffset="${(-o).toFixed(2)}"><title>${esc(x.name)} ${s.toFixed(1)}%</title></circle>`; }).join("");
    const bars = pos.map(x => { const s = pc(x.value); return `<div><div class="dz-bt"><span class="dz-bn"><i style="background:${x.c}"></i>${esc(x.name)}</span><span class="dz-bp">${s.toFixed(1)}% <em>· ${M(x.value)}</em></span></div><div class="dz-bb" role="progressbar" aria-label="${esc(x.name)} share of total" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${s.toFixed(1)}"><i style="width:${s}%;background:${x.c}"></i></div></div>`; }).join("")
      + neg.map(x => `<div><div class="dz-bt"><span class="dz-bn"><i style="background:${x.c}"></i>${esc(x.name)}</span><span class="dz-bp dz-b">Shortfall <em>· (${M(-x.value)})</em></span></div><div class="dz-bb" aria-hidden="true"><i style="width:0"></i></div></div>`).join("");
    return `<section class="dz-card${cls ? " " + cls : ""}" id="fh-alloc" aria-labelledby="fh-alloc-h"><div class="dz-ch"><div><p class="dz-ey">Fund Allocation</p><h2 id="fh-alloc-h">Where your corpus is set aside</h2></div><div class="seg" role="group" aria-label="Show allocation for"><button type="button" data-fh-ab="now" aria-pressed="${!at}">Today</button><button type="button" data-fh-ab="at" aria-pressed="${at}">At age ${CORE.simAge}</button></div></div>
<div class="dz-al"><div class="dz-bars">${bars}</div>
<div class="dz-dn"><div class="dz-dw"><svg viewBox="0 0 220 220" role="img" aria-label="Corpus by purpose donut chart: ${pos.map(x => esc(x.name) + " " + pc(x.value).toFixed(0) + " percent").join(", ")}"><circle cx="110" cy="110" r="82" fill="none" stroke="var(--bd)" stroke-width="24"/>${total < -0.5 ? '<circle cx="110" cy="110" r="70" fill="#dc2626"/>' : ""}${arcs}</svg><div class="dz-dc${total < -0.5 ? " fh-neg" : ""}"><p class="dz-mini">${at ? "Projected" : "Today"}</p><p class="dz-dv">${M(total)}</p><p class="dz-sn">${at ? "at age " + CORE.simAge : "set aside today"}</p></div></div></div></div>
<p class="dz-fn">${at ? `Each purpose is carried to age ${CORE.simAge} with its own spending, fees and weddings at your assumed return. Move the Plan Simulation slider to change the age.` : "The amounts you set aside today, by purpose."}${neg.length ? " A shortfall means that purpose is underfunded by then." : ""}</p></section>`;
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


  Object.assign(NS, {
    sh, ensureSxCss, simTr, simSt, simRange, simTableHTML, simHouseHTML, simSet, allocHTML
  });
})();
