/* Retirement Planner UI — Year-by-year Horizon report, RPUI & mobile planner (extracted from ui.js) */
(function () {
  "use strict";
  const NS = window.__RPUI_NS;
  const {
    CORE, FHE, esc, $, kids, savedState, ptHTML, sxParts, planEvents,
    sh, ensureSxCss, simSt, simRange, simTableHTML, simHouseHTML, allocHTML
  } = NS;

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
  const hzC = x => { const a = Math.abs(x), n = a >= 1e7 ? (a / 1e7).toFixed(2) + " Cr" : a >= 1e5 ? (a / 1e5).toFixed(2) + " L" : null; return n ? (x < 0 ? "(₹" + n + ")" : "₹" + n) : hzMoney(x); };
  function hzIsMaximized() {
    const m = typeof document !== "undefined" && document.getElementById ? document.getElementById("m") : null;
    return !!(m && m.classList && m.classList.contains("vr-rmax"));
  }
  function hzIsDesktopWide() {
    return typeof window !== "undefined" && typeof window.innerWidth === "number" ? window.innerWidth > 1040 : true;
  }
  function hzIsCompactMinimized(isMax) {
    return !isMax && typeof window !== "undefined" && typeof window.innerWidth === "number" && window.innerWidth <= 1040;
  }
  function hzStateSig(v) {
    if (!v || typeof v !== "object") return "";
    let polSig = "";
    try {
      const pols = FHE.policyStreams();
      polSig = pols && pols.length ? JSON.stringify(pols) : "";
    } catch (e) { polSig = ""; }
    const keys = Object.keys(v).sort();
    let vs = "";
    for (let i = 0; i < keys.length; i++) vs += keys[i] + "=" + String(v[keys[i]]) + "|";
    const cy = typeof FHE.currentYear === "function" ? FHE.currentYear() : "";
    const colOrderSig = window.RCOLS && typeof RCOLS.sig === "function" ? RCOLS.sig() : "";
    return vs + "#" + polSig + "#" + cy + "#" + colOrderSig;
  }
  function hzData(vIn) {
    const sv = vIn ? { v: vIn } : savedState();
    if (!sv || FHE.validateAll(sv.v).length) return null;
    const v = sv.v, sig = hzStateSig(v);
    const cache = window.__vrHzDataCache;
    if (cache && cache.sig === sig) return cache;
    const earn = hzEarn(v), kids = hzKids(v), allCols = hzColumns(kids, earn, v);
    const allRows = FHE.horizonReport(v).map((r, i) => (r.__i = i, r));
    const earnSummary = earn ? FHE.earningSummary(v) : null;
    const rc = {
      nR: allRows.length,
      cellSearch: new Map(),
      fmtCache: new Map(),
      exactCache: new Map(),
      whatHtml: new Array(allRows.length),
      byIdx: allRows,
      htmlKey: "",
      htmlVal: ""
    };
    const res = { v, sig, earn, kids, allCols, allRows, earnSummary, _repCache: rc };
    window.__vrHzDataCache = res;
    return res;
  }
  /* Column groups hidden on the Year-by-year report. Remembered per user in this browser, so they survive logout and login.
     The "When" group (S.No, Year, Age) always stays. */
  const HZ_PIN = "When";
  const hzVisible = (groups, hide) => groups.filter(g => g.title === HZ_PIN || !(hide || []).includes(g.title));
  const hzKey = () => "vr-hz-hide" + (typeof UK !== "undefined" && UK ? "-" + UK : "");
  const hzHide = () => {
    if (!Array.isArray(RP.hide)) { try { const a = JSON.parse(localStorage.getItem(hzKey()) || "[]"); RP.hide = Array.isArray(a) ? a.filter(x => typeof x === "string") : []; } catch (e) { RP.hide = []; } }
    return RP.hide;
  };
  const hzGroupNames = () => { try { const d = hzData(); return d ? d.allCols.map(g => g.title).filter(t => t !== HZ_PIN) : []; } catch (e) { return []; } };
  function hzColsDropdown(v, earn, allCols) {
    const all = (allCols || hzColumns(hzKids(v), earn, v)).filter(g => g.title !== HZ_PIN), hide = hzHide(), open = !!RP.cm;
    const shown = all.filter(g => !hide.includes(g.title)).length;
    const label = shown === all.length ? "All columns" : shown === 0 ? "Only year and age" : `${shown} of ${all.length} groups`;
    const chev = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    const items = all.map(g => `<label class="msd-i"><input type="checkbox" data-hzg="${esc(g.title)}"${hide.includes(g.title) ? "" : " checked"}><span>${esc(g.title)}</span><em>${g.cols.length}</em></label>`).join("");
    return `<div class="msd" data-hzcols><span class="msd-t">Columns</span><button type="button" class="msd-b" data-hzcb aria-haspopup="true" aria-expanded="${open}"><b>${label}</b>${chev}</button><div class="msd-p"${open ? "" : " hidden"} role="group" aria-label="Columns"><div class="msd-a"><button type="button" data-hzca="all">Select all</button><button type="button" data-hzca="none">Clear</button></div><div class="msd-l">${items}</div></div></div>`;
  }
  window.hzGroupTitles = () => { try { const d = hzData(); return d ? d.allCols.map(x => x.title) : null; } catch (e) { return null; } };
  function hzRowSearchStr(rc, c, r) {
    let arr = rc.cellSearch.get(c.label);
    if (!arr) { arr = new Array(rc.nR); rc.cellSearch.set(c.label, arr); }
    let s = arr[r.__i];
    if (s === undefined) {
      const x = c.get(r);
      s = (c.txt ? String(x) : hzMoney(x, c.zero) + " " + Math.round(x)).toLowerCase().replace(/[₹,\s()]/g, "");
      arr[r.__i] = s;
    }
    return s;
  }
  function hzGetFmt(rc, c, r) {
    if (c.txt || c.status) return esc(c.get(r));
    let arr = rc.fmtCache.get(c.label);
    if (!arr) { arr = new Array(rc.nR); rc.fmtCache.set(c.label, arr); }
    let s = arr[r.__i];
    if (s === undefined) {
      const val = c.get(r);
      s = c.zero && val === 0 ? "—" : hzC(val);
      arr[r.__i] = s;
    }
    return s;
  }
  function hzGetExact(rc, c, r) {
    let arr = rc.exactCache.get(c.label);
    if (!arr) { arr = new Array(rc.nR); rc.exactCache.set(c.label, arr); }
    let s = arr[r.__i];
    if (s === undefined) {
      s = esc(hzMoney(c.get(r), false));
      arr[r.__i] = s;
    }
    return s;
  }
  function hzGetWhat(rc, v, idx) {
    let s = rc.whatHtml[idx];
    if (s === undefined) {
      s = hzWhat(v);
      rc.whatHtml[idx] = s;
    }
    return s;
  }
  function hzView() {
    const hd = hzData();
    if (!hd) return null;
    const { v, earn, allCols, allRows, earnSummary, _repCache: rc } = hd;
    const vis = hzVisible(allCols, hzHide()), flat = [].concat(...vis.map(g => g.cols));
    let rows = allRows.slice();
    if (earn && (RP.ph === "Earning" || RP.ph === "Retired")) rows = rows.filter(r => r.phase === RP.ph);
    const q = String(RP.q || "").trim().toLowerCase().replace(/[₹,\s]/g, "");
    if (q) rows = rows.filter(r => flat.some(c => !c.sno && hzRowSearchStr(rc, c, r).includes(q)));
    const k = Number(RP.k);
    if (k >= 0 && flat[k]) {
      const g = flat[k].get, n = x => (isFinite(Number(x)) && String(x).trim() !== "" ? Number(x) : null);
      rows = rows.slice().sort((a, b) => { const x = g(a), y = g(b), nx = n(x), ny = n(y); return (nx !== null && ny !== null ? nx - ny : String(x).localeCompare(String(y))) * RP.d || a.__i - b.__i; });
    } else if (RP.d < 0) rows = rows.slice().reverse();
    return { v, hd, flat, rows, allRows, cols: vis, allCols, earnSummary, earn };
  }
  function hzPhaseBar(v, shown, allRows, earnSummary) {
    if (!hzEarn(v)) return "";
    const all = allRows || [], es = earnSummary || FHE.earningSummary(v), pre = all.filter(r => r.phase === "Earning"), sum = f => pre.reduce((t, r) => t + f(r), 0);
    const last = pre[pre.length - 1], M = x => hzC(x), c = (l, val) => `<div><small>${l}</small><b>${val}</b></div>`;
    return `<div class="hz-es-wrap"><div class="mu hz-es-note">Pre-retirement plan: age ${es.from} to ${es.retire} (${es.years} year${es.years === 1 ? "" : "s"}), then retirement to ${es.until}. Use the phase filter to see one stage.</div>
<div class="hz-es">${c("Earnings over " + es.years + " yrs", M(sum(r => r.earn)))}${c("Spent over " + es.years + " yrs", M(sum(r => r.spent)))}${c("Paid from corpus", M(sum(r => r.fromCorpus)))}${c("Savings fund interest", M(sum(r => r.interestS)))}${c("Savings fund moved in", M(sum(r => r.merged)))}${c("Corpus at retirement", last ? M(last.end) : "—")}</div></div>`;
  }
  function hzBuildCardKv(r, w) {
    const { flat, hd } = w, rc = hd._repCache;
    const skip = c => c.sno || c.wide || /^(Year|Age)/.test(c.label);
    const byLabel = t => flat.find(c => c.label.indexOf(t) === 0), cSp = byLabel("Total Expenses"), cIn = byLabel("Total Income"), cEn = byLabel("Closing Corpus"), cSt = flat.find(c => c.status);
    if (!r) {
      const rows = w.rows, sum = c => { let t = 0; for (let j = 0; j < rows.length; j++) t += c.get(rows[j]); return t; };
      return flat.filter(c => c.sum && c !== cSp && c !== cIn).map(c => `<div class="hz-cr"><span>${esc(c.label)}</span><span class="${c.tone ? `hz-${c.tone}` : ""}">${hzC(sum(c))}</span></div>`).join("");
    }
    const detailCols = flat.filter(c => !skip(c) && c !== cSp && c !== cIn && c !== cEn && c !== cSt);
    return detailCols.map(c => {
      const cv = c.get(r);
      if (c.zero && cv === 0) return "";
      const valStr = hzGetFmt(rc, c, r);
      return `<div class="hz-cr${c.bold ? " hz-b" : ""}"><span>${esc(c.label)}</span><span class="${cv < 0 ? "dz-b" : c.tone ? `hz-${c.tone}` : ""}">${valStr}</span></div>`;
    }).join("");
  }
  function hzTable(view, mode) {
    const w = view || hzView();
    if (!w) return "";
    const { flat, rows, cols, hd } = w, rc = hd._repCache, sel = Number(RP.sel);
    if (!rows.length) return `<div class="em">No years match your search.</div>`;
    const isMax = hzIsMaximized();
    const skipRc = mode === "table" ? true : mode === "rc" ? false : (isMax || hzIsDesktopWide());
    const skipTbl = mode === "rc" ? true : mode === "table" ? false : hzIsCompactMinimized(isMax);
    const qNorm = String(RP.q || "").trim().toLowerCase().replace(/[₹,\s]/g, "");
    const colSig = cols.map(g => g.title).join(",") + "#" + flat.length;
    const cacheKey = [qNorm, RP.ph || "all", RP.k, RP.d, sel, colSig, skipRc ? "1" : "0", skipTbl ? "1" : "0"].join("|");
    if (!mode && rc.htmlKey === cacheKey && rc.htmlVal) return rc.htmlVal;
    const retBlank = FHE.isBlank(w.v.retire), retNum = retBlank ? NaN : Number(w.v.retire);
    const isRet = r => !r.today && !retBlank && Number(r.age) === retNum ? " ret" : "";   // the year you retire: highlighted yellow
    const sumMap = new Map();
    const sum = c => { if (sumMap.has(c)) return sumMap.get(c); let t = 0; for (let j = 0; j < rows.length; j++) t += c.get(rows[j]); sumMap.set(c, t); return t; };
    let outTbl = "";
    if (!skipTbl) {
      const h = flat.map((c, i) => {
        const on = Number(RP.k) === i;
        const thCls = c.wide ? ' class="hz-w"' : (c.txt || c.status ? ' class="hz-tc"' : ' class="rt-num"');
        return `<th scope="col"${thCls} aria-sort="${on ? (RP.d > 0 ? "ascending" : "descending") : "none"}"><button type="button" data-hzk="${i}">${esc(c.label)}${on ? (RP.d > 0 ? " ▲" : " ▼") : ""}</button></th>`;
      }).join("");
      const cell = (c, r) => {
        const v = c.get(r);
        const tone = c.tone ? ` hz-${c.tone}` : "";
        if (c.status) return `<td class="hz-s ${v === "Funded" ? "dz-o" : v === "Runs out" ? "dz-w" : "dz-b"}">${esc(v)}</td>`;
        if (c.txt) return `<td class="${c.wide ? "hz-w" : "hz-c"}${tone}">${c.wide ? hzGetWhat(rc, v, r.__i) : esc(v) + (c.label === "Age at Year-End" && isRet(r) ? '<span class="rtg">Retired</span>' : "")}</td>`;
        const formatted = hzGetFmt(rc, c, r);
        return `<td class="${v < 0 ? "dz-b" : ""}${tone}" title="${hzGetExact(rc, c, r)}">${c.bold ? `<b>${formatted}</b>` : formatted}</td>`;
      };
      const bodyParts = new Array(rows.length);
      for (let ri = 0; ri < rows.length; ri++) {
        const r = rows[ri], retCls = isRet(r), isSel = r.__i === sel, onCls = isSel ? " sel" : "";
        let tds = "";
        for (let ci = 0; ci < flat.length; ci++) tds += cell(flat[ci], r);
        bodyParts[ri] = `<tr data-hzr="${r.__i}" tabindex="0" aria-selected="${isSel}" class="${(onCls + retCls).trim()}">${tds}</tr>`;
      }
      const tot = `<tr class="hz-tot">${flat.map((c, i) => {
        if (i === 0) return '<td class="hz-c"></td>';
        if (i === 1) return '<td class="hz-c">Total</td>';
        if (!c.sum) return "<td></td>";
        const s = sum(c), sFmt = hzC(s);
        return `<td class="${c.tone ? `hz-${c.tone}` : ""}" title="${esc(hzMoney(s, false))}">${c.bold ? `<b>${sFmt}</b>` : sFmt}</td>`;
      }).join("")}</tr>`;
      outTbl = `<div class="hz-wrap mw" role="region" aria-label="Year-by-year plan" tabindex="0"><table class="rt hz-t"><thead><tr>${h}</tr></thead><tbody>${bodyParts.join("")}</tbody><tfoot>${tot}</tfoot></table></div>`;
    }
    let outCards = "";
    if (!skipRc) {
      const [cy, ca] = [flat[1], flat[2]], wide = flat.find(c => c.wide);
      // Phone cards: year, age and status up top, three key amounts, breakdown hydrated lazily on tap.
      const byLabel = t => flat.find(c => c.label.indexOf(t) === 0), cSp = byLabel("Total Expenses"), cIn = byLabel("Total Income"), cEn = byLabel("Closing Corpus"), cSt = flat.find(c => c.status);
      const stCls = v => v === "Funded" ? "dz-o" : v === "Runs out" ? "dz-w" : "dz-b";
      const km = (l, x, neg, tone) => `<div><small>${l}</small><b class="${neg ? "dz-b" : tone ? `hz-${tone}` : ""}">${x}</b></div>`;
      const cardParts = new Array(rows.length);
      for (let ri = 0; ri < rows.length; ri++) {
        const r = rows[ri], retCls = isRet(r), onCls = r.__i === sel ? " sel" : "";
        const stVal = cSt ? cSt.get(r) : "", enVal = cEn ? cEn.get(r) : 0;
        cardParts[ri] = `<div class="hz-card${onCls}${retCls}" data-hzr="${r.__i}"><div class="hz-chd"><div class="hz-ct">${esc(cy.get(r))} \u00b7 Age ${esc(ca.get(r))}${retCls ? ' <span class="rtg">Retired</span>' : ""}</div>${cSt ? `<span class="hz-chip ${stCls(stVal)}">${esc(stVal)}</span>` : ""}</div>${wide ? `<div class="hz-cn">${hzGetWhat(rc, wide.get(r), r.__i)}</div>` : ""}
<div class="hz-km">${cSp ? km("Expenses", hzGetFmt(rc, cSp, r), false, "expense") : ""}${cIn ? km("Income", hzGetFmt(rc, cIn, r), false, "income") : ""}${cEn ? km("Closing Corpus", hzGetFmt(rc, cEn, r), enVal < 0) : ""}</div>
<details class="hz-dt" data-hz-lazy="${r.__i}"><summary>Breakdown</summary><div class="kv" data-lazy-kv="hz"></div></details></div>`;
      }
      const totCard = `<div class="hz-card hz-ctot"><div class="hz-chd"><div class="hz-ct">Total</div></div><div class="hz-km">${cSp ? km("Expenses", hzC(sum(cSp)), false, "expense") : ""}${cIn ? km("Income", hzC(sum(cIn)), false, "income") : ""}</div><details class="hz-dt" data-hz-lazy="tot"><summary>Breakdown</summary><div class="kv" data-lazy-kv="hz"></div></details></div>`;
      outCards = `<div class="hz-cards">${cardParts.join("")}${totCard}</div>`;
    }
    const out = outTbl + outCards;
    if (!mode) { rc.htmlKey = cacheKey; rc.htmlVal = out; }
    return out;
  }
  window.hzHydratePart = function (part) {
    const el = document.getElementById("hz-rows");
    if (!el) return;
    const h = hzTable(null, part);
    if (!h) return;
    if (h.indexOf('class="em"') !== -1) { el.innerHTML = h; return; }
    if (part === "table" && typeof el.insertAdjacentHTML === "function") el.insertAdjacentHTML("afterbegin", h);
    else if (part === "rc" && typeof el.insertAdjacentHTML === "function") el.insertAdjacentHTML("beforeend", h);
    else el.innerHTML = hzTable();
  };
  function hzFilters(v, allCols) {
    const earn = hzEarn(v), ph = [["all", "All years"], ["Earning", "Earning phase only"], ["Retired", "Retirement only"]];
    const phase = earn ? `<div class="msd" data-hzmsd="phase"><span class="msd-t">Phase</span><select id="hzp" class="hz-ph" aria-label="Show phase">${ph.map(o => `<option value="${o[0]}"${(RP.ph || "all") === o[0] ? " selected" : ""}>${o[1]}</option>`).join("")}</select></div>` : "";
    return `<div class="msds hz-fr">${phase}${hzColsDropdown(v, earn, allCols)}</div>`;
  }
  window.hzReport = function () {
    const w = hzView();
    if (!w) return "";
    const opt = (val, cur, t) => `<option value="${val}"${String(cur) === String(val) ? " selected" : ""}>${t}</option>`;
    return `<div class="card hz-report-card"><div class="rph2" data-rpx><div class="rpt"><h2>Year-by-year plan</h2>${window.rptInfo("Click or tap a row to highlight it · click a column heading to sort · Freeze keeps the first columns in view while you scroll · amounts in ₹ Lakh / Crore (hover for the exact amount)", "About this table")}</div>${fhpClientSelectHTML()}${window.rptCsv ? window.rptCsv("hzcsv") : '<button type="button" id="hzcsv" class="vr-ib vr-ib-csv" title="Copy as CSV" aria-label="Copy as CSV"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg></button>'}</div>
<div class="hz-ctrl-bar">${hzFilters(w.v, w.allCols)}<div class="tb hz-tb"><input id="hzq" type="search" placeholder="Search year, age, amount…" aria-label="Search year by year plan" value="${esc(RP.q || "")}"><select id="hzs" aria-label="Sort by">${opt(-1, RP.k, "Sort: S.No")}${w.flat.map((c, i) => opt(i, RP.k, "Sort: " + esc(c.label))).join("")}</select><select id="fzs" aria-label="Freeze columns">${[["0", "Freeze: none"], ["2", "Freeze: Year"], ["3", "Freeze: Year + Ages"]].map(o => `<option value="${o[0]}"${(document.body.dataset.fz || "2") === o[0] ? " selected" : ""}>${o[1]}</option>`).join("")}</select><button type="button" id="hzd" aria-label="Toggle sort direction" title="Toggle sort direction">${RP.d > 0 ? "▲" : "▼"}</button></div></div>
${hzPhaseBar(w.v, w.rows, w.allRows, w.earnSummary)}
<div id="hz-rows">${hzTable(w)}</div>
</div>`;
  };
  function hzRefresh() {
    const el = document.getElementById("hz-rows"), d = document.getElementById("hzd");
    if (el) el.innerHTML = hzTable();
    if (d) d.textContent = RP.d > 0 ? "▲" : "▼";
    const so = document.getElementById("hzs"), fzs = document.getElementById("fzs"), hp = document.getElementById("hzp");
    if (so) so.value = String(RP.k);
    if (fzs && document.body && document.body.dataset) fzs.value = String(document.body.dataset.fz || "2");
    if (hp) hp.value = String(RP.ph || "all");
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
      document.querySelectorAll("#hz-rows .sel").forEach(x => {
        x.classList.remove("sel");
        if (x.tagName === "TR") x.setAttribute("aria-selected", "false");
      });
      RP.sel = was ? -1 : i;
      if (!was) document.querySelectorAll(`#hz-rows [data-hzr="${i}"]`).forEach(x => {
        x.classList.add("sel");
        if (x.tagName === "TR") x.setAttribute("aria-selected", "true");
      });
    }
  });
  document.addEventListener("toggle", e => {
    const d = e.target;
    if (!d || d.tagName !== "DETAILS" || !d.open || !d.classList || !d.classList.contains("hz-dt")) return;
    const kv = d.querySelector && d.querySelector('.kv[data-lazy-kv="hz"]');
    if (!kv) return;
    const w = hzView();
    if (!w) return;
    const key = d.dataset && d.dataset.hzLazy;
    const row = key === "tot" ? null : w.allRows[Number(key)];
    if (key !== "tot" && !row) return;
    delete kv.dataset.lazyKv;
    kv.innerHTML = hzBuildCardKv(row, w);
  }, true);
  if (typeof window !== "undefined" && window.addEventListener) {
    window.addEventListener("resize", () => {
      const hzRows = typeof document !== "undefined" && document.getElementById ? document.getElementById("hz-rows") : null;
      if (!hzRows) return;
      const wide = hzIsDesktopWide(), isMax = hzIsMaximized();
      let hasTbl = false, hasRc = false;
      const ch = hzRows.children || [];
      for (let i = 0; i < ch.length; i++) {
        if (ch[i].classList && ch[i].classList.contains("hz-wrap")) hasTbl = true;
        else if (ch[i].classList && ch[i].classList.contains("hz-cards")) hasRc = true;
      }
      if ((wide || isMax) && !hasTbl) window.hzHydratePart("table");
      else if (!wide && !isMax && !hasRc) window.hzHydratePart("rc");
    });
  }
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
    return Array.from(m.keys()).sort((x, y) => x - y).map(a => `<button type="button" data-rp2-age="${a}" aria-pressed="${a === CORE.simAge}">${esc(m.get(a))}</button>`).join("");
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
    const stSim = simSt(v, CORE.simAge), pcSim = b.max > b.age ? (CORE.simAge - b.age) / (b.max - b.age) * 100 : 0;
    const slider = `<div class="rp2-sl"><button type="button" id="fh-um" aria-label="Decrease age by one year"${CORE.simAge <= b.age ? " disabled" : ""}>\u2212</button><input id="fh-ua" type="range" min="${b.age}" max="${b.max}" step="1" value="${CORE.simAge}" data-st="${stSim}" style="background:linear-gradient(to right,var(--sl-${stSim}) 0%,var(--sl-${stSim}) ${pcSim}%,var(--bd) ${pcSim}%,var(--bd) 100%)" aria-label="Show the plan up to this age"><button type="button" id="fh-up" aria-label="Increase age by one year"${CORE.simAge >= b.max ? " disabled" : ""}>+</button></div><output id="fh-ul" for="fh-ua" class="rp2-ol" data-st="${stSim}">Age ${CORE.simAge} \u00b7 ${CORE.simAge - b.age} yrs</output><div class="fh-exp" id="fh-exp" aria-live="polite">${simExpHTML(v, CORE.simAge)}</div>`;
    const explore = `<section aria-label="Explore the plan"><h3 class="rp2-h">Explore</h3><div class="rp2-chips" role="group" aria-label="Show plan up to age">${rp2Chips(v)}</div>${slider}
${acc("yy", "Year by year", `to age ${CORE.simAge}`, `<div id="fh-sim-tbl" aria-live="polite">${simTableHTML(v, CORE.simAge)}</div><div class="rp2-hs" id="fh-sim-house" aria-live="polite">${simHouseHTML(v, CORE.simAge)}</div>`)}
${acc("kids", "Kids goals", n ? `${sh(kSet)} set aside` : "none", P.kids)}
${acc("fund", "Funding breakdown", `${sgn(r.surplus)}`, `<div class="sx-tw"><table class="sx-t"><thead><tr><th scope="col">Purpose</th><th scope="col">Set aside</th><th scope="col">Need now</th><th scope="col">Gap</th></tr></thead><tbody>${fundRows}</tbody></table></div><p class="sx-key">${esc(r.explanation)}</p>`)}
${acc("alloc", "Fund allocation", "today and by age", `<div id="dsh" class="fh-dsh rp2-dsh">${allocHTML(v, "rp2-flat")}</div>`)}</section>`;
    return `<div class="sx rp2">${status}${meter}${ptHTML(v)}${tiles}${events}${explore}</div>`;
  }

  Object.assign(NS, { RP, rp2Nav });
})();
