/* Retirement Planner UI — Client hero banner, fhPage & fhOpen modal entry point (extracted from ui.js) */
(function () {
  "use strict";
  const NS = window.__RPUI_NS;
  const {
    CORE, FHE, esc, FH, $, savedState, syncFromState, markup,
    RPT, rp2Welcome, rptInner, applyView, refresh, bind,
    ensureSxCss, simSet, RP, rp2Nav, FHP, fhpList,
    fhpTr, fhpDisplayName, fhpBarHTML, fhpClientSelectHTML, fhpCards
  } = NS;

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
    return `<header class="rp-ban" aria-label="${eb} ${esc(nm)}"><div class="dz-who"><span class="fhp-av sm" aria-hidden="true">${esc(ini)}</span><div class="fhp-ht"><span class="fhp-eb">${eb}</span><div class="dz-nr"><h2 class="fhp-nm sm">${esc(nm)}</h2>${sub.length ? `<span class="fhp-sub">${sub.join(" \u00b7 ")}</span>` : ""}</div></div></div><div class="rp-ban-client">${fhpClientSelectHTML()}</div></header>`;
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

  window.fhPage = function () {
    const sv = savedState(), ok = !!(sv && FHE.validateAll(sv.v).length === 0);
    const cur = (fhpList().find(p => p.active) || { name: "" }).name;
    if (RP.tab === "report") {
      const view = RP.rv === "yy" ? "yy" : "clients";
      const none = `<div class="card em">No saved retirement plan yet. Open <b>Edit Inputs</b> below, answer the steps and press <b>Finish</b>.</div>`;
      const mb = `<div class="fhp fhp-m">${fhpBarHTML(false)}</div>`;
      if (view === "clients") {
        const clients = fhpList(), active = clients.find(p => p.active);
        const label = active ? fhpDisplayName(active.name) : fhpTr("Add person\u2026");
        const infoBtn = typeof window.rptInfo === "function" ? window.rptInfo(fhpTr("Every saved retirement plan. Switch to a plan to see its summary, goals and cash flow."), fhpTr("About Clients")) : "";
        const headHTML = `<header class="gpp-head"><div class="gpp-head-left"><span class="gpp-head-icon" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"></path></svg></span><div class="gpp-head-copy"><div class="gpp-title-row"><h2 id="rp-clients-title">${esc(fhpTr("Clients"))}</h2>${infoBtn}</div><p>${esc(fhpTr("Retirement Planner"))} › ${esc(fhpTr("Clients"))}</p></div><button type="button" class="gpp-add-client" data-fhp="add"><span aria-hidden="true">+</span>${esc(fhpTr("Start Your Retirement Plan"))}</button></div><div class="gpp-head-right"><div class="dz-client"><span class="dz-client-l">${esc(fhpTr("Client"))}</span><button type="button" class="client-trigger fhp-client-trigger" id="fhp-sel-page" data-fhp-drawer-trigger aria-expanded="${FHP.drawerOpen}" aria-controls="fhp-drawer" title="${esc(label)}"><span class="client-trigger-value">${esc(label)}</span><svg class="client-chevron" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3 6 5 5 5-5"/></svg></button></div></div></header>`;
        return `<div class="fh-page rp2-pagew rp-clients-page">${headHTML}${fhpCards()}</div>`;
      }
      return `<div class="fh-page rp2-pagew">${ok ? "" : mb}${ok ? `<div class="hz-sec">${window.hzReport()}</div>` : none}${rp2Nav("report")}</div>`;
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

  let fhOpenSeq = 0;
  function fhOpen(sec) {
    const dg = document.getElementById("dg");
    if (!dg || dg.open) return;
    syncFromState();
    FH.sec = sec === "summary" ? "summary" : sec === "milestones" ? "milestones" : "status";
    const openId = ++fhOpenSeq;
    dg.__fhOpenId = openId;
    dg.className = "";
    dg.innerHTML = markup();
    if (dg.classList) dg.classList.add("hf", "fh");
    if (dg.setAttribute) dg.setAttribute("aria-labelledby", "fh-title");
    CORE.root = dg.querySelector ? dg.querySelector("#fh") : null;
    if (!CORE.root) {
      if (dg.classList) dg.classList.remove("fh");
      if (dg.removeAttribute) dg.removeAttribute("aria-labelledby");
      return;
    }
    bind();
    refresh();
    applyView();
    document.documentElement.classList.add("fh-on");
    const onClose = () => {
      if (dg.open || dg.__fhOpenId !== openId) return;
      if (dg.removeEventListener) dg.removeEventListener("close", onClose);
      if (dg.classList) dg.classList.remove("fh");
      if (dg.removeAttribute) dg.removeAttribute("aria-labelledby");
      document.documentElement.classList.remove("fh-on");
      try {
        if (typeof UI !== "undefined" && (UI.tab === "Retirement planner" || UI.tab === "RP Reports") && typeof render === "function") {
          if (UI.tab === "RP Reports") UI.tab = "Retirement planner";
          RPT.tab = FH.smTab; render();
        }
      } catch (e) { /* page refresh is cosmetic */ }
    };
    dg.addEventListener("close", onClose);
    dg.showModal();
    const first = FH.sec === "summary" ? $("s-summary") : FH.sec === "milestones" ? $("s-milestones") : (CORE.root.querySelector(".fh-panel:not([hidden]) input:not([type=hidden]), .fh-panel:not([hidden]) select") || $("p-" + FH.step));
    if (first && typeof first.focus === "function") first.focus({ preventScroll: true });
  }
  window.fhOpen = fhOpen;

  Object.assign(NS, { fhOpen });
})();
