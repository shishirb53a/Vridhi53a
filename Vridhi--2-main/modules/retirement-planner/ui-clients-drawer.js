/* Retirement Planner UI — Client table, comparison view, drawer & delegated listeners (extracted from ui.js) */
(function () {
  "use strict";
  const NS = window.__RPUI_NS;
  const {
    FHE, esc, $, RP, FHP, FHP_MAX, fhpName, fhpEnsure, fhpList,
    fhpSwitch, fhpAdd, fhpRename, fhpDuplicate, fhpDelete, fhpRestore, fhpLoadSamples
  } = NS;
  const fhOpen = (...a) => NS.fhOpen(...a);

  const FHP_MINC = 2, FHP_MAXC = 5;
  let fhpMobFiltersOpen = false, fhpLastSelCount = 0;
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
    const sig = p.id + "|" + lang + "|" + pol + "|" + JSON.stringify(p.v);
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
    FHP.cmpSel = FHP.cmpSel.filter(id => validIds.has(id)).slice(0, FHP_MAXC);
    if (FHP.cmpSel.length < FHP_MINC) FHP.cmpMode = false;
  }
  function fhpProgressBar(pct, onTrack) {
    const w = Math.max(0, Math.min(100, pct || 0));
    return `<div class="gpp-progress${onTrack ? " is-ok" : ""}" role="progressbar" aria-label="${esc(fhpTr("Funded progress"))}" aria-valuenow="${Math.round(w)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${w}%"></span></div>`;
  }
  const fhpActIcon = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  const fhpMenuIcon = d => `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  const FHP_ICO_VIEW = fhpActIcon('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>');
  const FHP_ICO_EDIT = fhpActIcon('<path d="m15 5 4 4"/><path d="M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"/>');
  const FHP_ICO_DEL = fhpActIcon('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/>');
  const FHP_ICO_MORE = fhpActIcon('<circle cx="12" cy="5" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.4" fill="currentColor" stroke="none"/>');
  const FHP_ICO_OPEN = fhpMenuIcon('<path d="M7 17 17 7"/><path d="M8 7h9v9"/>');
  const FHP_ICO_DUP = fhpMenuIcon('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>');
  function fhpMenuHTML(p) {
    const dn = fhpDisplayName(p.name), moreLbl = fhpTr("Client actions");
    return `<details class="gpp-kebab fhp-kebab"><summary aria-label="${esc(moreLbl + (dn ? " — " + dn : ""))}" title="${esc(moreLbl)}">${FHP_ICO_MORE}</summary><div class="gpp-menu" role="menu"><button type="button" role="menuitem" data-fhp="switch:${esc(p.id)}">${FHP_ICO_OPEN}<span>${esc(fhpTr("Open plan"))}</span></button><button type="button" role="menuitem" data-fhp="dup:${esc(p.id)}">${FHP_ICO_DUP}<span>${esc(fhpTr("Duplicate"))}</span></button></div></details>`;
  }
  function fhpActionsHTML(p, total) {
    const dn = fhpDisplayName(p.name);
    const reason = p.active ? fhpTr("You can't delete the active client") : total < 2 ? fhpTr("You can't delete the only client") : "";
    const open = !!FHP.detOpen[p.id];
    const reasonId = `fhp-delete-reason-${esc(p.id)}`;
    const detTitle = fhpTr(open ? "Hide details" : "Details"), renLbl = fhpTr("Rename"), delLbl = fhpTr("Delete");
    return `<div class="gpp-acts"><button type="button" class="gpp-act gpp-act-icon" data-fhp="det:${esc(p.id)}" aria-expanded="${open}" aria-label="${esc(fhpTr("Details") + (dn ? " " + dn : ""))}" title="${esc(detTitle)}">${FHP_ICO_VIEW}</button><button type="button" class="gpp-act gpp-act-icon" data-fhp="ren:${esc(p.id)}" aria-label="${esc(renLbl + (dn ? " " + dn : ""))}" title="${esc(renLbl)}">${FHP_ICO_EDIT}</button><button type="button" class="gpp-act gpp-act-del gpp-act-icon" data-fhp="del:${esc(p.id)}"${reason ? ` disabled aria-describedby="${reasonId}"` : ""} aria-label="${esc(delLbl + (dn ? " " + dn : ""))}" title="${esc(reason || delLbl)}">${FHP_ICO_DEL}</button>${reason ? `<span class="gpp-sr" id="${reasonId}">${esc(reason)}</span>` : ""}${fhpMenuHTML(p)}</div>`;
  }
  function fhpDetailHTML(r) {
    const M = fhpMoney, c = (k, v, cls) => `<div><small>${esc(fhpTr(k))}</small><b${cls ? ` class="${cls}"` : ""}>${esc(v)}</b></div>`;
    if (!r.ok) {
      const msg = !r.hasPlan ? fhpTr("No saved plan yet. Open the plan and finish the steps.") : fhpTr("Some inputs need attention before projections can be calculated.");
      return `${c("Last updated", r.upd) ? `<div class="gpp-detail-grid">${c("Last updated", r.upd)}</div>` : ""}<p class="gpp-no-holdings">${esc(msg)}</p>`;
    }
    const earnText = r.earnSum && r.earnSum.on ? `${r.earnSum.years} ${fhpTr("yrs")} (${M(r.earnSum.earn)}/${fhpTr("yr")}) \u2192 ${r.earnSum.retiredYears} ${fhpTr("yrs retired")}` : fhpTr("Off");
    return `<div class="gpp-detail-grid">${c("Age \u2192 retire \u2192 plan ends", `${r.age} \u2192 ${r.retire || "\u2014"} \u2192 ${r.until}`)}${c("Corpus today", M(r.available))}${c("Needed today", M(r.needed))}${c(r.onTrack ? "Surplus" : "Shortfall", M(Math.abs(r.surplus)), r.onTrack ? "is-ok" : "is-bad")}${c("Funded", r.pct == null ? "\u2014" : fhpPc1(r.pct))}${c("Lasts until", r.lastUntilText)}${c("Monthly expenses", M(r.monthly) + "/mo")}${c("Growth engine", M(r.growth))}${c("Earning phase", earnText)}${c("Last updated", r.upd)}</div>`;
  }
  function fhpTableHTML(rows, best) {
    const maxed = FHP.cmpSel.length >= FHP_MAXC, total = rows.length;
    const body = rows.map(r => {
      const p = r.p, dn = fhpDisplayName(p.name), sel = FHP.cmpSel.indexOf(p.id) > -1, dis = !r.ok || (!sel && maxed), open = !!FHP.detOpen[p.id];
      const chkTitle = !r.ok ? fhpTr("Complete the plan to compare") : dis ? fhpTr("You can compare up to 5 plans") : "";
      const st = fhpStatusOf(r);
      const name = `<button type="button" class="fhp-plan-link" data-fhp="switch:${esc(p.id)}" aria-label="${esc(fhpTr("Open plan") + " " + dn)}" title="${esc(dn)}">${esc(dn)}</button>${p.active ? `<span class="fhp-chip fhp-act">${esc(fhpTr("Active"))}</span>` : ""}${p.id === best ? `<span class="gpp-best-tag" title="${esc(fhpTr("Best performing plan"))}">\u2605 ${esc(fhpTr("Best"))}</span>` : ""}`;
      const fundedCell = r.ok && r.pct != null ? `<div class="gpp-prog-wrap"><span class="gpp-pct${r.onTrack ? " is-ok" : ""}">${esc(fhpPc1(r.pct))}</span>${fhpProgressBar(r.pct, r.onTrack)}</div>` : `\u2014`;
      return `<tr class="gpp-row${p.active ? " is-active" : ""}${sel ? " is-selected" : ""}${open ? " is-expanded" : ""}" data-fhp-card="${esc(p.id)}" data-fhp-card-name="${esc(dn.toLowerCase())}">`
        + `<td class="gpp-c-sel" data-label=""><input type="checkbox" class="gpp-chk" data-fhp-sel="${esc(p.id)}"${r.ok ? "" : ' data-fhp-incomplete="1"'} aria-label="${esc(fhpTr("Select") + " " + dn)}"${sel ? " checked" : ""}${dis ? ` disabled title="${esc(chkTitle)}"` : ""}></td>`
        + `<td class="gpp-c-name" data-label="${esc(fhpTr("Plan Name"))}">${name}</td>`
        + `<td data-label="${esc(fhpTr("Status"))}"><span class="gpp-status${st.cls}">${esc(st.label)}</span></td>`
        + `<td class="num" data-label="${esc(fhpTr("Corpus Today"))}">${r.ok ? esc(fhpMoney(r.available)) : "\u2014"}</td>`
        + `<td class="num" data-label="${esc(fhpTr("Needed Today"))}">${r.ok ? esc(fhpMoney(r.needed)) : "\u2014"}</td>`
        + `<td class="gpp-c-prog" data-label="${esc(fhpTr("Funded"))} (%)">${fundedCell}</td>`
        + `<td class="gpp-c-lasts" data-label="${esc(fhpTr("Lasts Until"))}">${r.ok ? esc(r.lastUntilText) : "\u2014"}</td>`
        + `<td class="gpp-c-act" data-label="">${fhpActionsHTML(p, total)}</td></tr>`
        + (open ? `<tr class="gpp-detail-row" data-fhp-card-detail="${esc(p.id)}"><td colspan="8">${fhpDetailHTML(r)}</td></tr>` : "");
    }).join("");
    const selectableRows = rows.filter(r => r.ok);
    const targetSel = Math.min(selectableRows.length, FHP_MAXC);
    const allSelChecked = targetSel > 0 && selectableRows.filter(r => FHP.cmpSel.indexOf(r.p.id) > -1).length >= targetSel;
    return `<div class="gpp-table-wrap" role="region" aria-label="${esc(fhpTr("Clients and plans"))}"><table class="gpp-table" data-fhp-table><caption class="gpp-sr">${esc(fhpTr("Clients and plans"))}</caption><thead><tr><th class="gpp-c-sel" scope="col"><input type="checkbox" class="gpp-chk" data-fhp-sel-all aria-label="${esc(fhpTr("Select all visible plans"))}"${selectableRows.length ? "" : " disabled"}${allSelChecked ? " checked" : ""}></th><th scope="col">${esc(fhpTr("Plan Name"))}</th><th scope="col">${esc(fhpTr("Status"))}</th><th scope="col" class="num">${esc(fhpTr("Corpus Today"))}</th><th scope="col" class="num">${esc(fhpTr("Needed Today"))}</th><th scope="col">${esc(fhpTr("Funded"))} (%)</th><th scope="col">${esc(fhpTr("Lasts Until"))}</th><th scope="col" class="gpp-c-act-hd">${esc(fhpTr("Actions"))}</th></tr></thead><tbody>${body}</tbody></table></div>`;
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
    const sel = FHP.cmpSel.map(id => byId.get(id)).filter(r => r && r.ok);
    if (sel.length < FHP_MINC) { FHP.cmpMode = false; return ""; }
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
  function fhpIsMobToolbarOpen() {
    return fhpMobFiltersOpen || !!FHP.query.trim() || FHP.cmpSel.length > 0;
  }
  function fhpMobCardHeadHTML(total) {
    const open = fhpIsMobToolbarOpen();
    return `<div class="rph2 gpp-mob-rph2"><div class="rpt"><h3>${esc(fhpTr("Clients"))} <span class="gpp-mob-cnt">(${total})</span></h3></div><button type="button" class="vflt gpp-mob-flt" data-fhp="mflt" aria-expanded="${open}">${esc(fhpTr(open ? "Hide filters" : "Filters"))}</button></div>`;
  }
  function fhpSyncMobFilterUI(scope) {
    const root = scope || (typeof document !== "undefined" ? document : null);
    if (!root || !root.querySelector) return;
    const tb = root.querySelector("[data-fhp-toolbar]");
    const btn = root.querySelector('[data-fhp="mflt"]');
    if (tb && tb.classList && typeof tb.classList.toggle === "function") tb.classList.toggle("vf-open", !!fhpMobFiltersOpen);
    if (btn) {
      if (typeof btn.setAttribute === "function") btn.setAttribute("aria-expanded", String(!!fhpMobFiltersOpen));
      btn.textContent = fhpTr(fhpMobFiltersOpen ? "Hide filters" : "Filters");
    }
  }
  function fhpToolbarHTML(n) {
    const ready = n >= FHP_MINC, hint = n < FHP_MINC ? fhpTr("Select 2\u20135 plans to compare") : n > FHP_MAXC ? "" : n + " " + fhpTr("selected");
    const open = fhpIsMobToolbarOpen();
    return `<div class="gpp-toolbar${open ? " vf-open" : ""}" data-fhp-toolbar><label class="gpp-search"><span class="gpp-sr">${esc(fhpTr("Search clients"))}</span><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 4.5 4.5"></path></svg><input type="search" data-fhp-search aria-label="${esc(fhpTr("Search clients"))}" placeholder="${esc(fhpTr("Search clients..."))}" value="${esc(FHP.query)}"></label><div class="gpp-tb-right"><span class="gpp-sel-hint" aria-live="polite">${esc(hint)}</span>${n ? `<button type="button" class="gpp-act" data-fhp="cmpclear">${esc(fhpTr("Clear"))}</button>` : ""}<button type="button" class="gpp-compare-btn" data-fhp="compare"${ready ? "" : " disabled"}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8 4H4v16h4M16 4h4v16h-4M9 8h6M9 12h6M9 16h6"></path></svg><span data-fhp-compare-label>${esc(fhpTr("Compare"))}${n ? ` (${n})` : ""}</span></button></div></div>`;
  }
  function fhpClientsContentHTML(rows) {
    if (!rows.length) return `<p class="gpp-empty">${esc(fhpTr("Add your first client"))}</p>`;
    const showCmp = FHP.cmpMode && FHP.cmpSel.length >= FHP_MINC;
    if (!showCmp) FHP.cmpMode = false;
    if (showCmp) return fhpCompareHTML(rows);
    const best = fhpBestId(rows);
    return fhpMobCardHeadHTML(rows.length) + fhpToolbarHTML(FHP.cmpSel.length) + fhpTableHTML(rows, best) + `<p class="gpp-none" data-fhp-none hidden>${esc(fhpTr("No clients match your search."))}</p>`;
  }
  function fhpFooterButtonsHTML() {
    return `<div class="fhp-drawer-footer-row"><button type="button" class="gpp-act fhp-sample-btn" data-fhp="samples">${esc(fhpTr("Load 5 sample clients"))}</button><button type="button" class="gpp-add-client" data-fhp="add"><span aria-hidden="true">+</span>${esc(fhpTr("Add person"))}</button></div>`;
  }
  window.fhpDrawerHTML = function () {
    const L = fhpList(), polSig = fhpPolicySig(), rows = L.map(p => fhpRowData(p, polSig));
    fhpPruneSel(rows);
    if (!L.length) FHP.drawerOpen = true;
    const main = fhpClientsContentHTML(rows);
    return `<div class="gpp-overlay" id="fhp-drawer-overlay" data-fhp-overlay${FHP.drawerOpen ? "" : " hidden"}><section class="gpp-drawer gpp-drawer-wide" id="fhp-drawer" role="dialog" aria-modal="true" aria-labelledby="fhp-drawer-title" tabindex="-1"><header class="gpp-drawer-header"><h2 id="fhp-drawer-title">${esc(fhpTr("Clients"))}</h2><button type="button" class="gpp-close vr-ib vr-ib-close" data-fhp-close title="${esc(fhpTr("Close"))}" aria-label="${esc(fhpTr("Close"))}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></header><div class="gpp-client-list" data-fhp-client-list>${main}</div><footer class="gpp-drawer-footer">${fhpFooterButtonsHTML()}</footer></section></div>`;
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
      FHP.openKebab = null;
      return true;
    }
    return false;
  }
  function fhpEnsurePortalLazy(top) {
    const portal = fhpGetPortal();
    if (!portal) return null;
    if (FHP.drawerOpen) {
      if (top !== false && !FHP.inMutation) fhpSetPortalHTML(portal);
    } else {
      portal.__fhpLazy = true;
    }
    return portal;
  }
  function fhpApplyFilter(scope, freshlyRendered) {
    const rootEl = scope || (typeof document !== "undefined" ? document : null);
    if (!rootEl || !rootEl.querySelectorAll) return;
    const q = FHP.query.trim().toLowerCase();
    if (freshlyRendered && !q) return;
    const rows = rootEl.querySelectorAll("[data-fhp-card]");
    let detMap = null;
    const hasOpenDet = Object.keys(FHP.detOpen).some(k => FHP.detOpen[k]);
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
    if (!freshlyRendered || FHP.cmpSel.length > 0) fhpSyncSelectAll(rootEl);
  }
  function fhpSetExpanded(open) {
    if (typeof document === "undefined" || !document.querySelectorAll) return;
    document.querySelectorAll("[data-fhp-drawer-trigger]").forEach(t => {
      if (typeof t.setAttribute === "function") t.setAttribute("aria-expanded", String(open));
    });
  }
  function fhpOpenDrawer(triggerId) {
    clearTimeout(FHP.closeTimer);
    FHP.drawerOpen = true;
    if (triggerId) FHP.returnFocusId = triggerId;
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
    const isMobCollapsed = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(max-width: 720px)").matches && !fhpIsMobToolbarOpen();
    const target = isMobCollapsed
      ? ((drawer && drawer.querySelector && (drawer.querySelector("[data-fhp-close]") || drawer.querySelector('[data-fhp="add"]'))) || drawer)
      : ((drawer && drawer.querySelector && (drawer.querySelector("[data-fhp-search]") || drawer.querySelector("[data-fhp-close]"))) || null);
    if (target && typeof target.focus === "function") target.focus();
  }
  function fhpCloseDrawer(returnFocus, immediate) {
    FHP.drawerOpen = false;
    FHP.openKebab = null;
    const overlay = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-overlay") : null;
    if (overlay) {
      const reduced = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (overlay.classList && overlay.classList.toggle) overlay.classList.toggle("gpp-closing", !immediate && !reduced);
      if (immediate || reduced) overlay.hidden = true;
      else {
        clearTimeout(FHP.closeTimer);
        FHP.closeTimer = setTimeout(() => {
          if (!FHP.drawerOpen) {
            overlay.hidden = true;
            if (overlay.classList && overlay.classList.remove) overlay.classList.remove("gpp-closing");
          }
        }, 180);
      }
    }
    fhpSetExpanded(false);
    if (returnFocus && typeof document !== "undefined") {
      const t = (FHP.returnFocusId && document.getElementById && document.getElementById(FHP.returnFocusId)) ||
        (document.querySelector && document.querySelector("[data-fhp-drawer-trigger]"));
      if (t && typeof t.focus === "function") t.focus();
    }
  }
  window.fhpOpenDrawer = fhpOpenDrawer;
  window.fhpCloseDrawer = fhpCloseDrawer;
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
      if (box.dataset) box.dataset.fhpV = String(FHP.inlineVer);
      FHP.openKebab = null;
      rebuilt = true;
    }
    fhpApplyFilter(box, rebuilt);
  }
  function fhpSyncOpenViews() {
    if (FHP.drawerOpen) fhpRedrawDrawer();
    else {
      const portal = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-portal") : null;
      if (portal) portal.__fhpLazy = true;
    }
    const inline = typeof document !== "undefined" && document.querySelector ? document.querySelector("[data-fhp-inline]") : null;
    if (inline) {
      if (inline.dataset && inline.dataset.fhpV === String(FHP.inlineVer)) {
        if (FHP.query.trim()) fhpApplyFilter(inline, false);
      } else {
        fhpRedrawInline();
      }
    }
  }
  function fhpSwitchAndClose(id, toPlan) {
    const P = fhpEnsure();
    if (!P || !Object.prototype.hasOwnProperty.call(P.profiles, id)) return false;
    const wasOpen = FHP.drawerOpen;
    const portal = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-portal") : null;
    fhpCloseDrawer(false, true);
    if (portal) portal.__fhpLazy = true;
    if (!fhpSwitch(id, toPlan !== false)) return false;
    if (typeof window !== "undefined" && typeof window.scrollTo === "function") window.scrollTo(0, 0);
    if (wasOpen && typeof document !== "undefined") {
      const t = (FHP.returnFocusId && document.getElementById && document.getElementById(FHP.returnFocusId)) ||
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
    return `<span class="fhp-l" id="${id}-label">${T("Client")}</span><button type="button" class="client-trigger fhp-client-trigger" id="${id}" data-fhp-drawer-trigger aria-expanded="${FHP.drawerOpen}" aria-controls="fhp-drawer" title="${esc(label)}" aria-label="${T("Client")}: ${esc(label)}"><span class="client-trigger-value" id="${id}-value">${esc(label)}</span><svg class="client-chevron" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3 6 5 5 5-5"/></svg></button>`;
  }
  function fhpClientSelectHTML() {
    const clients = fhpList();
    if (!clients.length) return "";
    fhpEnsurePortalLazy(true);
    const opts = clients.map(p => `<option value="${esc(p.id)}"${p.active ? " selected" : ""}>${esc(fhpDisplayName(p.name))}</option>`).join("");
    return `<div class="vr-rpt-client"><label class="vr-rpt-client-l" for="vr-rpt-fhp-client">${esc(fhpTr("Client"))}</label><select id="vr-rpt-fhp-client" class="vr-rpt-client-sel" data-fhp-report-client aria-label="${esc(fhpTr("Client"))}">${opts}</select></div>`;
  }
  window.fhpClientSelectHTML = fhpClientSelectHTML;
  function fhpNameDialog(mode, id) {
    const P = fhpEnsure(), cur = mode === "ren" && P.profiles[id] ? P.profiles[id].name : "";
    dg.className = "";
    dg.__fhOpenId = 0;
    dg.innerHTML = `<h2>${mode === "ren" ? "Rename person" : "Add person"}</h2><form id="fhp-f" novalidate data-mode="${mode}" data-id="${esc(id || "")}"><p class="fh-note">${mode === "ren" ? "Change the name shown in the client list." : "Opens the Create Your Retirement Planner pop-up for this person so you can set up their plan."}</p><label for="fhp-n">Name</label><input id="fhp-n" maxlength="30" autocomplete="off" placeholder="e.g. Deepak" value="${esc(cur)}"><div class="fh-err" id="fhp-e" role="alert"></div><div class="tb"><button type="button" id="fhp-x">Cancel</button><button type="submit" class="p">${mode === "ren" ? "Save" : "Create"}</button></div></form>`;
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
    const isRename = f.dataset.mode === "ren";
    const name = document.getElementById("fhp-n").value, err = isRename ? fhpRename(f.dataset.id, name) : fhpAdd(name);
    if (err) { document.getElementById("fhp-e").textContent = err; return; }
    if (!isRename) fhpAddReturnFocus = null;
    dg.close(); if (typeof toast === "function") toast(isRename ? "Renamed" : `${fhpName(name)} added`);
    if (!isRename) fhOpen("status");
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
    if (FHP.openKebab && FHP.openKebab !== except && FHP.openKebab.removeAttribute) {
      FHP.openKebab.removeAttribute("open");
      if (!except) FHP.openKebab = null;
    }
    if (!except) {
      if (!FHP.openKebab) return;
      FHP.openKebab = null;
    }
    if (typeof document === "undefined" || !document.querySelectorAll) return;
    document.querySelectorAll("details.fhp-kebab[open]").forEach(d => { if (d !== except && d.removeAttribute) d.removeAttribute("open"); });
  }
  document.addEventListener("toggle", e => {
    const d = e.target;
    if (!d || !d.matches || !d.matches("details.fhp-kebab")) return;
    if (d.open) { FHP.openKebab = d; fhpCloseMenus(d); fhpPlaceMenu(d); }
    else if (FHP.openKebab === d) { FHP.openKebab = null; }
  }, true);
  function fhpRepositionMenuNow() {
    FHP.repositionRaf = 0;
    const o = FHP.openKebab;
    if (!o || !o.open || o.isConnected === false) { FHP.openKebab = null; return; }
    fhpPlaceMenu(o);
  }
  function fhpRepositionMenu() {
    if (!FHP.openKebab) return;
    if (typeof requestAnimationFrame === "function") {
      if (!FHP.repositionRaf) FHP.repositionRaf = requestAnimationFrame(fhpRepositionMenuNow);
    } else {
      fhpRepositionMenuNow();
    }
  }
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") window.addEventListener("resize", fhpRepositionMenu);
  document.addEventListener("scroll", fhpRepositionMenu, true);

  document.addEventListener("keydown", e => {
    if (!FHP.drawerOpen) {
      if (e.key !== "Escape") return;
      const om = (FHP.openKebab && FHP.openKebab.open) ? FHP.openKebab : (typeof document !== "undefined" && document.querySelector ? document.querySelector("details.fhp-kebab[open]") : null);
      if (om) { e.preventDefault(); const sm = om.querySelector && om.querySelector("summary"); if (om.removeAttribute) om.removeAttribute("open"); FHP.openKebab = null; if (sm && sm.focus) sm.focus(); }
      return;
    }
    const overlay = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-overlay") : null;
    if (!overlay || overlay.hidden) {
      if (e.key === "Escape") {
        const om = (FHP.openKebab && FHP.openKebab.open) ? FHP.openKebab : (typeof document !== "undefined" && document.querySelector ? document.querySelector("details.fhp-kebab[open]") : null);
        if (om) { e.preventDefault(); const sm = om.querySelector && om.querySelector("summary"); if (om.removeAttribute) om.removeAttribute("open"); FHP.openKebab = null; if (sm && sm.focus) sm.focus(); }
      }
      return;
    }
    const dialog = document.getElementById("fhp-drawer"); if (!dialog) return;
    if (e.key === "Escape") {
      const om = (FHP.openKebab && FHP.openKebab.open) ? FHP.openKebab : (dialog.querySelector && dialog.querySelector("details.fhp-kebab[open]"));
      if (om) { e.preventDefault(); const sm = om.querySelector && om.querySelector("summary"); if (om.removeAttribute) om.removeAttribute("open"); FHP.openKebab = null; if (sm && sm.focus) sm.focus(); return; }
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
    if (FHP.openKebab && e.target && e.target.closest) {
      const kb = e.target.closest("details.fhp-kebab");
      if (!kb || e.target.closest(".gpp-menu button")) fhpCloseMenus(null);
    }
    const trigger = e.target && e.target.closest && e.target.closest("[data-fhp-drawer-trigger]");
    if (trigger) {
      if (FHP.drawerOpen) fhpCloseDrawer(false); else fhpOpenDrawer(trigger.id || null);
      return;
    }
    if (e.target && e.target.matches && e.target.matches("[data-fhp-overlay]")) { fhpCloseDrawer(true); return; }
    if (e.target && e.target.closest && e.target.closest("[data-fhp-close]")) { fhpCloseDrawer(true); return; }
    const card = e.target && e.target.closest && e.target.closest("[data-fhp-card]");
    if (card && !e.target.closest("button,summary,details,input,label,.gpp-c-sel,.gpp-c-act")) {
      fhpSwitchAndClose(card.dataset.fhpCard, !(RP.tab === "report" && RP.rv === "yy"));
      return;
    }
    if (e.target && e.target.id === "fhp-x") { dg.close(); return; }
    const b = e.target && e.target.closest && e.target.closest("[data-fhp]"); if (!b) return;
    const [act, id] = b.dataset.fhp.split(":"), P = fhpEnsure(); if (!P) return;
    const inDrawer = !!(b.closest && b.closest("#fhp-drawer-portal"));
    const redrawTarget = () => { if (inDrawer || FHP.drawerOpen) fhpRedrawDrawer(); if (document.querySelector && document.querySelector("[data-fhp-inline]")) fhpRedrawInline(); };
    if (act === "add") {
      if (Object.keys(P.profiles).length >= FHP_MAX) { if (typeof toast === "function") toast(`Maximum ${FHP_MAX} family members`); return; }
      fhpAddReturnFocus = FHP.drawerOpen ? (FHP.returnFocusId || "fhp-sel") : (b.dataset.fhpPickerAdd || null);
      if (FHP.drawerOpen) fhpCloseDrawer(false, true);
      fhpNameDialog("add");
    } else if (act === "mflt") {
      const wasOpen = b.getAttribute ? b.getAttribute("aria-expanded") === "true" : fhpMobFiltersOpen;
      fhpMobFiltersOpen = !wasOpen;
      const portal = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-portal") : null;
      const inline = typeof document !== "undefined" && document.querySelector ? document.querySelector("[data-fhp-inline]") : null;
      if (portal) fhpSyncMobFilterUI(portal);
      if (inline) fhpSyncMobFilterUI(inline);
      if (fhpMobFiltersOpen) {
        const activeScope = (inDrawer ? portal : inline) || document;
        const s = activeScope && activeScope.querySelector ? activeScope.querySelector("[data-fhp-search]") : null;
        if (s && typeof s.focus === "function") s.focus();
      }
    } else if (act === "compare") {
      const L = fhpList(), polSig = fhpPolicySig(), rows = L.map(p => fhpRowData(p, polSig));
      fhpPruneSel(rows);
      if (FHP.cmpSel.length >= FHP_MINC && FHP.cmpSel.length <= FHP_MAXC) { FHP.cmpMode = true; redrawTarget(); }
      else if (typeof toast === "function") toast(fhpTr("Select 2\u20135 plans to compare"));
    } else if (act === "cmpback") {
      FHP.cmpMode = false; redrawTarget();
    } else if (act === "cmpclear") {
      FHP.cmpSel = []; FHP.cmpMode = false; fhpLastSelCount = 0; redrawTarget();
    } else if (act === "det") {
      FHP.detOpen[id] = !FHP.detOpen[id];
      const isOpen = !!FHP.detOpen[id];
      const portal = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-portal") : null;
      const inline = typeof document !== "undefined" && document.querySelector ? document.querySelector("[data-fhp-inline]") : null;
      const toggleDetInScope = scope => {
        if (!scope || !scope.querySelector) return false;
        const row = scope.querySelector(`[data-fhp-card="${id}"]`);
        if (!row || typeof row.insertAdjacentHTML !== "function") return false;
        if (row.classList && typeof row.classList.toggle === "function") row.classList.toggle("is-expanded", isOpen);
        const detBtn = row.querySelector ? row.querySelector(`[data-fhp="det:${id}"]`) : null;
        if (detBtn && typeof detBtn.setAttribute === "function") {
          detBtn.setAttribute("aria-expanded", String(isOpen));
          detBtn.setAttribute("title", fhpTr(isOpen ? "Hide details" : "Details"));
        }
        const existing = scope.querySelector(`[data-fhp-card-detail="${id}"]`);
        if (!isOpen) {
          if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
        } else if (!existing) {
          const p = fhpList().find(x => x.id === id);
          if (p) {
            const r = fhpRowData(p, fhpPolicySig());
            row.insertAdjacentHTML("afterend", `<tr class="gpp-detail-row" data-fhp-card-detail="${esc(p.id)}"><td colspan="8">${fhpDetailHTML(r)}</td></tr>`);
          }
        }
        scope.__fhpHtml = "";
        return true;
      };
      let updated = false;
      if ((inDrawer || FHP.drawerOpen) && portal) updated = toggleDetInScope(portal) || updated;
      if (inline) updated = toggleDetInScope(inline) || updated;
      if (!updated) redrawTarget();
    } else if (act === "ren") {
      fhpAddReturnFocus = FHP.drawerOpen ? (FHP.returnFocusId || "fhp-sel") : null;
      if (FHP.drawerOpen) fhpCloseDrawer(false, true);
      fhpNameDialog("ren", id);
    } else if (act === "samples") {
      const n = fhpLoadSamples();
      if (typeof toast === "function") toast(n ? `Added ${n} sample client${n === 1 ? "" : "s"}` : "Sample clients are already here");
    } else if (act === "switch") {
      fhpSwitchAndClose(id, !(RP.tab === "report" && RP.rv === "yy"));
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

  function fhpSyncSelectAll(scope) {
    if (!scope || !scope.querySelectorAll) return;
    const allBoxes = scope.querySelectorAll("[data-fhp-sel-all]");
    if (!allBoxes || !allBoxes.length) return;
    const boxes = Array.from(scope.querySelectorAll("[data-fhp-sel]")).filter(cb => {
      if (cb.dataset && cb.dataset.fhpIncomplete === "1") return false;
      const row = cb.closest && cb.closest("[data-fhp-card]");
      return !(row && row.hidden);
    });
    const selCount = boxes.filter(cb => cb.checked).length;
    const targetCount = Math.min(boxes.length, FHP_MAXC);
    allBoxes.forEach(allCb => {
      allCb.disabled = boxes.length === 0;
      allCb.checked = targetCount > 0 && selCount >= targetCount;
      allCb.indeterminate = selCount > 0 && selCount < targetCount;
    });
  }
  function fhpUpdateSelectionInScope(scope) {
    if (!scope || !scope.querySelector || !scope.querySelectorAll) return false;
    const cmpBtn = scope.querySelector('[data-fhp="compare"]');
    const selHint = scope.querySelector(".gpp-sel-hint");
    if (!cmpBtn || !selHint) return false;
    const n = FHP.cmpSel.length, maxed = n >= FHP_MAXC, ready = n >= FHP_MINC;
    selHint.textContent = n < FHP_MINC ? fhpTr("Select 2\u20135 plans to compare") : n > FHP_MAXC ? "" : n + " " + fhpTr("selected");
    cmpBtn.disabled = !ready;
    const cmpLabelText = fhpTr("Compare") + (n ? ` (${n})` : "");
    const cmpLabelEl = cmpBtn.querySelector ? cmpBtn.querySelector("[data-fhp-compare-label]") : null;
    if (cmpLabelEl) cmpLabelEl.textContent = cmpLabelText;
    else cmpBtn.textContent = cmpLabelText;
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
      const isSel = FHP.cmpSel.indexOf(cid) > -1;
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
    fhpSyncSelectAll(scope);
    if (fhpMobFiltersOpen) fhpSyncMobFilterUI(scope);
    scope.__fhpHtml = "";
    return true;
  }

  document.addEventListener("change", e => {
    const t = e.target;
    if (t && t.matches && t.matches("[data-fhp-report-client]")) {
      const id = t.value, P = fhpEnsure();
      if (!P || !Object.prototype.hasOwnProperty.call(P.profiles, id) || P.active === id) return;
      const portal = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-portal") : null;
      if (portal) portal.__fhpLazy = true;
      if (!fhpSwitch(id, false)) return;
      const ap = fhpEnsure(), switched = (ap && ap.profiles[id]) || P.profiles[id];
      if (typeof toast === "function" && switched) toast(fhpTr("Switched to") + " " + fhpDisplayName(switched.name));
      return;
    }
    if (t && t.matches && t.matches("[data-fhp-sel-all]")) {
      const inDrawer = !!(t.closest && t.closest("#fhp-drawer-portal"));
      const portal = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-portal") : null;
      const inline = typeof document !== "undefined" && document.querySelector ? document.querySelector("[data-fhp-inline]") : null;
      const activeScope = (inDrawer ? portal : inline) || document;
      if (t.checked) {
        const ids = [];
        if (activeScope && activeScope.querySelectorAll) {
          activeScope.querySelectorAll("[data-fhp-sel]").forEach(cb => {
            if (ids.length >= FHP_MAXC) return;
            if (cb.dataset && cb.dataset.fhpIncomplete === "1") return;
            const row = cb.closest && cb.closest("[data-fhp-card]");
            if (row && row.hidden) return;
            const cid = cb.dataset && cb.dataset.fhpSel;
            if (cid && ids.indexOf(cid) < 0) ids.push(cid);
          });
        }
        FHP.cmpSel = ids;
      } else {
        FHP.cmpSel = [];
      }
      if (FHP.cmpSel.length > 0 && fhpLastSelCount === 0) fhpMobFiltersOpen = true;
      fhpLastSelCount = FHP.cmpSel.length;
      if ((inDrawer || FHP.drawerOpen) && portal) {
        if (!fhpUpdateSelectionInScope(portal)) fhpRedrawDrawer();
      }
      if (inline) {
        if (!fhpUpdateSelectionInScope(inline)) fhpRedrawInline();
      }
      return;
    }
    const c = t && t.matches && t.matches("[data-fhp-sel]") ? t : null; if (!c) return;
    const id = c.dataset.fhpSel, at = FHP.cmpSel.indexOf(id);
    if (c.checked) {
      if (at < 0) {
        if (FHP.cmpSel.length >= FHP_MAXC) { c.checked = false; if (typeof toast === "function") toast(fhpTr("You can compare up to 5 plans")); return; }
        FHP.cmpSel.push(id);
      }
    } else if (at > -1) {
      FHP.cmpSel.splice(at, 1);
    }
    if (FHP.cmpSel.length > 0 && fhpLastSelCount === 0) fhpMobFiltersOpen = true;
    fhpLastSelCount = FHP.cmpSel.length;
    const inDrawer = !!(c.closest && c.closest("#fhp-drawer-portal"));
    const portal = typeof document !== "undefined" && document.getElementById ? document.getElementById("fhp-drawer-portal") : null;
    const inline = typeof document !== "undefined" && document.querySelector ? document.querySelector("[data-fhp-inline]") : null;
    let needRefocus = false;
    if ((inDrawer || FHP.drawerOpen) && portal) {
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
    FHP.query = e.target.value;
    const scope = (e.target.closest && (e.target.closest("#fhp-drawer-portal") || e.target.closest("[data-fhp-inline]"))) || document;
    fhpApplyFilter(scope, false);
  });

  window.fhpCompareState = function () { return { selected: FHP.cmpSel.slice(), comparing: FHP.cmpMode }; };

  function fhpInlineInnerHTML() {
    const L = fhpList(), polSig = fhpPolicySig(), rows = L.map(p => fhpRowData(p, polSig));
    fhpPruneSel(rows);
    return `<div class="gpp-main-card">${fhpClientsContentHTML(rows)}</div>`;
  }
  /* Reports > Clients: unified table + comparison view */
  function fhpCards() {
    return `<section class="fhp-inline-clients" data-fhp-inline data-fhp-v="${FHP.inlineVer}" aria-label="${esc(fhpTr("Clients and plans"))}">${fhpInlineInnerHTML()}</section>`;
  }


  Object.assign(NS, {
    fhpTr, fhpDisplayName, fhpEnsurePortalLazy, fhpSyncOpenViews,
    fhpBarHTML, fhpClientSelectHTML, fhpCards
  });
})();
