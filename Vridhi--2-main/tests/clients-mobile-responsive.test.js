#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const compareCss = fs.readFileSync(path.join(ROOT, 'modules', 'goal-planner-clients', 'client-compare.css'), 'utf8');
const drawerCss = fs.readFileSync(path.join(ROOT, 'modules', 'app-shell', 'mobile-drawer.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  PASS:', name);
}

function balancedBraces(css) {
  const opens = (css.match(/\{/g) || []).length;
  const closes = (css.match(/\}/g) || []).length;
  return opens === closes && opens > 0;
}

function extractMediaBlock(css, query) {
  const idx = css.indexOf(query);
  if (idx < 0) return '';
  const open = css.indexOf('{', idx);
  if (open < 0) return '';
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}') {
      depth--;
      if (depth === 0) return css.slice(idx, i + 1);
    }
  }
  return '';
}

console.log('Running Client Screens Mobile Responsiveness tests (Goal Planner & Retirement Planner)...');

test('CSS syntax and cache-busting versions are valid', () => {
  assert.ok(balancedBraces(compareCss), 'client-compare.css must have balanced braces');
  assert.ok(balancedBraces(drawerCss), 'mobile-drawer.css must have balanced braces');
  assert.ok(indexHtml.includes('modules/goal-planner-clients/client-compare.css?v=14'),
    'index.html loads updated client-compare.css?v=14');
  assert.ok(indexHtml.includes('modules/app-shell/mobile-drawer.css?v=6'),
    'index.html loads updated mobile-drawer.css?v=6');
});

test('both Client screens use balanced mobile card grids with >=44px touch targets and zero orphaned cells', () => {
  const mq900 = extractMediaBlock(compareCss, '@media (max-width:900px)');
  assert.ok(mq900.length > 0, '@media (max-width:900px) block exists in client-compare.css');
  assert.ok(mq900.includes('tr.gpp-row>td:nth-child(3){grid-column:1/-1'),
    'Status row spans full width so Current/Target Corpus and Corpus/Needed Today pair symmetrically');
  assert.ok(mq900.includes('tr.gpp-row>td:nth-child(7):not(.gpp-c-act){grid-column:1/-1'),
    'Retirement Planner Lasts Until row spans full width with no orphan half-row');
  assert.ok(mq900.includes('.gpp-c-name') && mq900.includes('flex-wrap:wrap') && mq900.includes('overflow-wrap:anywhere'),
    'Long plan names and Active/Best chips wrap cleanly without horizontal overflow');
  assert.ok(mq900.includes('.gpp-acts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) 44px') &&
    mq900.includes('.gpp-acts .gpp-act{min-height:44px') &&
    mq900.includes('.gpp-acts .gpp-kebab>summary{width:44px;height:44px;min-height:44px}'),
    'Action buttons and kebab menu use uniform mobile grid with >=44px tap targets');
  assert.ok(mq900.includes('.gpp-search input{min-height:44px;font-size:16px}'),
    'Search input uses 16px font on mobile to prevent iOS Safari auto-zoom');
});

test('header cards, narrow phones (320-430px), dialogs, and compare matrix adapt cleanly', () => {
  const mq520 = extractMediaBlock(compareCss, '@media (max-width:520px)');
  const mq420 = extractMediaBlock(compareCss, '@media (max-width:420px)');
  const mq360 = extractMediaBlock(compareCss, '@media (max-width:360px)');
  assert.ok(mq520.includes('dialog#dg:has(#gpp-f),html body dialog#dg:has(#fhp-f)') &&
    mq520.includes('font-size:16px;min-height:44px') &&
    mq520.includes('.tb button{flex:1 1 120px;min-height:44px}'),
    'Add/Rename Client dialogs fit narrow mobile viewports with 16px inputs and 44px buttons');
  assert.ok(mq420.includes('.gpp-detail-grid{grid-template-columns:1fr') &&
    mq420.includes('.gpp-best-banner') &&
    mq420.includes('.gpp-cmp-corner'),
    'Expanded details collapse to 1 column and compare view tightens cleanly at <=420px');
  assert.ok(mq360.includes('.gpp-acts{grid-template-columns:repeat(3,minmax(0,1fr)) 40px') &&
    mq360.includes('.gpp-table tr.gpp-row{padding:10px 10px 10px 40px'),
    '320px-360px narrow phones fit all row controls without clipping or horizontal overflow');
  assert.ok(compareCss.includes('.gpp-compare .gpp-table-wrap{max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}') &&
    compareCss.includes('box-shadow:1px 0 0 var(--bd)'),
    'Compare table isolates horizontal scroll inside its wrapper with a clear frozen-column divider');
});

test('#fhp-drawer and #gpp-drawer share full-height mobile scroll behavior and safe-area clearance', () => {
  const mq960 = extractMediaBlock(drawerCss, '@media (max-width: 960px)');
  assert.ok(mq960.includes('html:not(#vrx) body .gpp-drawer.gpp-drawer-wide') &&
    mq960.includes('max-height: none;') &&
    mq960.includes('border-radius: 0;') &&
    mq960.includes('html:not(#vrx) body .gpp-drawer.gpp-drawer-wide .gpp-client-list'),
    'mobile-drawer.css prevents <=639px bottom-sheet max-height clipping on both #gpp-drawer and #fhp-drawer');
  assert.ok(compareCss.includes(':is(#gpp-drawer,#fhp-drawer) .gpp-client-list{padding:0 12px calc(24px + env(safe-area-inset-bottom,0px))') &&
    compareCss.includes('.rp-clients-page{padding-bottom:calc(16px + env(safe-area-inset-bottom,0px))'),
    'Both Client screens and drawers include safe-area bottom clearance');
  assert.ok(compareCss.includes('html body .gpp-kebab[open]>.gpp-menu{position:fixed;z-index:120;'),
    'Kebab menu z-index (120) renders above mobile bottom dock (80) and header (90) while staying below #vr-drawer (2000)');
});

const vm = require('vm');
const gppJs = fs.readFileSync(path.join(ROOT, 'modules', 'goal-planner-clients', 'goal-planner-clients.js'), 'utf8');

test('desktop Client screen rules remain preserved', () => {
  assert.ok(compareCss.includes('html body #gpp-drawer.gpp-drawer-wide{position:fixed;display:flex;flex-direction:column;') &&
    compareCss.includes('html body #gpp-drawer .gpp-head,html body .rp-clients-page .gpp-head{') &&
    compareCss.includes('html body #gpp-drawer .gpp-main-card,html body .rp-clients-page .gpp-main-card{') &&
    compareCss.includes('html body .gpp-acts{display:flex;align-items:center;gap:6px;flex-wrap:nowrap}'),
    'Desktop table, header card, and action row layout rules remain intact');
});

test('Goal Planner & Retirement Planner Clients mobile CSS matches Monthly Portfolio Projection guidelines without altering desktop', () => {
  assert.ok(compareCss.includes('html body :is(#gpp-drawer,#fhp-drawer,.rp-clients-page,.fhp-inline-clients) .gpp-mob-rph2{display:none}'),
    'Mobile statement header bar stays hidden on desktop for both Goal Planner and Retirement Planner Clients');
  assert.ok(compareCss.includes('html body #gpp-drawer .gpp-main-card:not(.vf-open) .gpp-toolbar,') &&
    compareCss.includes('html body :is(#fhp-drawer,.rp-clients-page,.fhp-inline-clients) .gpp-toolbar:not(.vf-open){display:none}'),
    'Mobile filter/search toolbar collapses by default at <=720px for both inline Clients page and drawers');
  assert.ok(compareCss.includes('html body :is(#gpp-drawer,.rp-clients-page) .gpp-head-copy p{display:none}') &&
    compareCss.includes('html body :is(#gpp-drawer,#fhp-drawer,.rp-clients-page,.fhp-inline-clients) .gpp-mob-rph2{display:flex;align-items:center;justify-content:space-between'),
    'Compact mobile header hides verbose subtitle and exposes Filters toggle bar at <=720px on both planners');
  assert.ok(compareCss.includes('html body :is(#fhp-drawer,.fhp-inline-clients) .gpp-table tr.gpp-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}') &&
    compareCss.includes('html body :is(#fhp-drawer,.fhp-inline-clients) .gpp-table tr.gpp-row>td:nth-child(7):not(.gpp-c-act){grid-column:2;font-size:12.5px;font-weight:750;font-variant-numeric:tabular-nums lining-nums'),
    'Retirement Planner Clients uses a symmetric 2x2 financial KPI strip (Corpus Today, Needed Today, Funded %, Lasts Until)');
  assert.ok(compareCss.includes('content-visibility:auto;contain-intrinsic-size:auto 128px;touch-action:manipulation') &&
    compareCss.includes('font-variant-numeric:tabular-nums lining-nums') &&
    compareCss.includes('html body :is(#gpp-drawer,#fhp-drawer,.fhp-inline-clients) .gpp-table tr.gpp-row.is-expanded{margin-bottom:0;border-bottom-left-radius:0;border-bottom-right-radius:0') &&
    compareCss.includes('html body :is(#gpp-drawer,#fhp-drawer,.fhp-inline-clients) .gpp-detail-grid>div{display:flex;align-items:baseline;justify-content:space-between'),
    'Mobile client cards use compact KPI strips, content-visibility optimization, and .kv-style statement details');
  assert.ok(compareCss.includes('html body :is(#gpp-drawer,#fhp-drawer,.fhp-inline-clients) .gpp-cmp-corner,') &&
    compareCss.includes('box-shadow:4px 0 8px -5px rgba(15,23,42,.12)'),
    'Mobile comparison matrix matches Monthly Portfolio Projection sticky-column divider styling');
});

test('Goal Planner Clients mobile filter toggle and lazy in-place detail expansion run with zero extra calc/save/render calls', () => {
  const listeners = {};
  let saves = 0, renders = 0, calcs = 0;

  function makeClassList(initial = []) {
    const set = new Set(initial);
    return {
      add(c) { set.add(c); },
      remove(c) { set.delete(c); },
      contains(c) { return set.has(c); },
      toggle(c, force) {
        const next = force === undefined ? !set.has(c) : !!force;
        if (next) set.add(c); else set.delete(c);
        return next;
      }
    };
  }

  let detailInsertedHtml = '';
  let detailRowEl = null;
  const mainCardEl = { classList: makeClassList([]), querySelector() { return null; } };
  const mobFltBtn = {
    attrs: { 'aria-expanded': 'false' },
    dataset: { gpp: 'mflt' },
    textContent: 'Filters',
    setAttribute(k, v) { this.attrs[k] = String(v); },
    matches(s) { return s === '[data-gpp="mflt"]'; },
    closest(s) { return s === '[data-gpp]' ? this : null; }
  };
  const searchInput = {
    focused: false,
    focus() { this.focused = true; },
    matches(s) { return s === '[data-gpp-search]'; }
  };
  const addBtn = {
    focused: false,
    dataset: { gpp: 'add' },
    focus() { this.focused = true; }
  };
  const detBtnAsha = {
    attrs: { 'aria-expanded': 'false' },
    dataset: { gpp: 'det:asha' },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    matches(s) { return s === '[data-gpp="det:asha"]'; },
    closest(s) { return s === '[data-gpp]' ? this : null; }
  };
  const rowAsha = {
    hidden: false,
    dataset: { gppCard: 'asha', gppCardName: 'asha' },
    classList: makeClassList(['gpp-row', 'is-active']),
    querySelector(s) { return s === '[data-gpp="det:asha"]' ? detBtnAsha : null; },
    insertAdjacentHTML(pos, html) {
      assert.strictEqual(pos, 'afterend');
      detailInsertedHtml = html;
      detailRowEl = {
        hidden: false,
        dataset: { gppCardDetail: 'asha' },
        parentNode: { removeChild(el) { if (el === detailRowEl) detailRowEl = null; } }
      };
    }
  };
  const boxAsha = {
    checked: false,
    disabled: false,
    dataset: { gppSel: 'asha' },
    attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    removeAttribute(k) { delete this.attrs[k]; },
    matches(s) { return s === '[data-gpp-sel]'; },
    closest(s) { return s === '[data-gpp-card]' ? rowAsha : null; },
    focus() {}
  };
  const overlayEl = { hidden: true, classList: makeClassList(['gpp-overlay']) };
  const dialogEl = {
    focused: false,
    focus() { this.focused = true; },
    querySelector(s) { return s === '[data-gpp="add"]' ? addBtn : null; }
  };
  const portalEl = { id: 'gpp-drawer-portal', innerHTML: '', __gppLazy: false };

  const doc = {
    body: { appendChild() {} },
    getElementById(id) {
      if (id === 'gpp-drawer-portal') return portalEl;
      if (id === 'gpp-drawer-overlay') return overlayEl;
      if (id === 'gpp-drawer') return dialogEl;
      return null;
    },
    createElement(tag) { return { tagName: tag.toUpperCase(), id: '', innerHTML: '' }; },
    querySelector(s) {
      if (s === '#gpp-drawer .gpp-main-card') return mainCardEl;
      if (s === '#gpp-drawer [data-gpp="mflt"]') return mobFltBtn;
      if (s === '[data-gpp-search]') return searchInput;
      if (s === '[data-gpp-card="asha"]') return rowAsha;
      if (s === '[data-gpp-card-detail="asha"]') return detailRowEl;
      return null;
    },
    querySelectorAll(s) {
      if (s === '[data-gpp-card]') return [rowAsha];
      if (s === '[data-gpp-sel]') return [boxAsha];
      return [];
    },
    addEventListener(type, fn) { listeners[type] = fn; }
  };

  const state = {
    start: 2026, end: 2049, ret: 57, retP: 57, hor: 6, goal: 50000000, link: false,
    grat: { basic: 0, svc: 0, rem: 0, cap: 0 }, policies: [],
    members: [{ id: 1, name: 'Asha', role: 'Self', age: 40 }],
    assets: [{ id: 1, name: 'Fund', cat: 'Equity', value: 1000000, add: 0, ret: 0.1 }]
  };
  const ctxObj = {
    S: state,
    UI: { tab: 'Dashboard', rv: 'year', q: '', cat: 'All', sel: null, hv: null, hpMenu: null, fq: '', frl: 'All', rq: '' },
    GPP_KEYS: ['members', 'start', 'end', 'ret', 'retP', 'hor', 'goal', 'link', 'grat', 'assets', 'policies'],
    DEF: () => ({ start: 2026, end: 2049, ret: 57, retP: 57, hor: 6, goal: 50000000, members: [{ age: 40 }], assets: [] }),
    MB: (id, name, role, age) => ({ id, name, role, age }),
    esc: s => String(s == null ? '' : s),
    cr: v => '₹ ' + (Math.round(v / 1e5) / 100).toFixed(2) + ' Cr',
    ctx: () => { calcs++; return { r0: { tot: 1000000 }, rr: { tot: 60000000 }, G: state.goal, yr: 17, tm: 180, D: { rows: [{ add: 0 }, { add: 120000 }], incT: 3600000 } }; },
    calc: () => { calcs++; return { rows: [{ tot: 1000000, v: [1000000] }] }; },
    save: () => { saves++; },
    render: () => { renders++; },
    toast: () => {},
    confirmBox: () => {},
    dg: { addEventListener() {}, showModal() {}, close() {} },
    document: doc,
    matchMedia: q => ({ matches: q === '(max-width: 720px)' }),
    setTimeout,
    clearTimeout,
    JSON,
    Object,
    Array,
    Map,
    Math,
    Number,
    String,
    parseInt,
    parseFloat,
    isFinite
  };
  ctxObj.window = ctxObj;
  vm.createContext(ctxObj);
  vm.runInContext(gppJs, ctxObj);

  // Lazy mount stays 0 calc()
  ctxObj.gppClientSelectHTML();
  assert.strictEqual(calcs, 0, 'Lazy portal mount runs 0 calc() calls');

  // Open on mobile (<=720px): renders compact mobile header bar, keeps filters collapsed, focuses Add CTA (not hidden search)
  ctxObj.gppOpenDrawer();
  assert.ok(portalEl.innerHTML.includes('gpp-mob-rph2') && portalEl.innerHTML.includes('data-gpp="mflt"'),
    'Drawer markup includes mobile statement header and Filters toggle');
  assert.ok(portalEl.innerHTML.includes('class="gpp-act gpp-act-icon" data-gpp="det:asha"') &&
    portalEl.innerHTML.includes('class="gpp-act gpp-act-icon" data-gpp="ren:asha"') &&
    portalEl.innerHTML.includes('class="gpp-act gpp-act-del gpp-act-icon" data-gpp="del:asha"') &&
    portalEl.innerHTML.includes('aria-label="Details Asha"') &&
    portalEl.innerHTML.includes('aria-label="Edit Asha"') &&
    portalEl.innerHTML.includes('aria-label="Delete Asha"') &&
    portalEl.innerHTML.includes('class="gpp-c-act-hd"') &&
    portalEl.innerHTML.includes('viewBox="0 0 24 24" width="18" height="18"'),
    'Goal Planner Client table uses Portfolio Holdings-style crisp SVG icon buttons with accessible labels');
  assert.ok(compareCss.includes('html:not([data-utcol="custom"]) body #gpp-drawer .gpp-table thead th') &&
    compareCss.includes('html body #gpp-drawer .gpp-c-act .gpp-act.gpp-act-icon') &&
    compareCss.includes('html body #gpp-drawer .gpp-c-act .gpp-act-del.gpp-act-icon'),
    'client-compare.css styles #gpp-drawer with Portfolio Holdings table rhythm, SVG icon controls, and Table Colour sovereignty');
  assert.ok(!portalEl.innerHTML.includes('gpp-main-card vf-open'),
    'Mobile toolbar starts collapsed when no search/selection is active');
  assert.strictEqual(addBtn.focused, true, 'Opening on mobile with collapsed filters focuses Add CTA instead of hidden search');
  const calcsAfterOpen = calcs;

  // Toggle mobile Filters button in-place -> 0 calc, 0 save, 0 render
  listeners.click({ target: mobFltBtn });
  assert.strictEqual(mainCardEl.classList.contains('vf-open'), true, 'Filters toggle adds .vf-open in place');
  assert.strictEqual(mobFltBtn.attrs['aria-expanded'], 'true', 'Filters toggle updates aria-expanded');
  assert.strictEqual(mobFltBtn.textContent, 'Hide filters', 'Filters toggle updates label to Hide filters');
  assert.strictEqual(searchInput.focused, true, 'Opening Filters focuses search input');
  assert.strictEqual(calcs, calcsAfterOpen, 'Toggling Filters executes 0 calc() calls');
  assert.strictEqual(saves, 0, 'Toggling Filters executes 0 save() calls');
  assert.strictEqual(renders, 0, 'Toggling Filters executes 0 render() calls');

  // Hide Filters again, then check compare box -> auto-reveals .vf-open in place
  listeners.click({ target: mobFltBtn });
  assert.strictEqual(mainCardEl.classList.contains('vf-open'), false, 'Clicking Hide filters collapses mobile toolbar');
  boxAsha.checked = true;
  listeners.change({ target: boxAsha });
  assert.strictEqual(mainCardEl.classList.contains('vf-open'), true, 'Selecting a plan reveals Compare toolbar on mobile');

  // Expand Details lazily in-place -> 0 extra calc(), 0 save(), 0 render(), semantic .is-ok class present
  listeners.click({ target: detBtnAsha });
  assert.strictEqual(rowAsha.classList.contains('is-expanded'), true, 'Expanding Details marks row .is-expanded');
  assert.strictEqual(detBtnAsha.attrs['aria-expanded'], 'true', 'Details button reflects expanded state');
  assert.strictEqual(detBtnAsha.attrs.title, 'Hide details', 'Details icon button updates tooltip when expanded');
  assert.ok(detailRowEl && detailInsertedHtml.includes('gpp-detail-grid') && detailInsertedHtml.includes('class="is-ok"'),
    'Details row is lazily inserted in place with semantic gap class');
  assert.strictEqual(calcs, calcsAfterOpen, 'Lazy detail expansion hits METRICS_CACHE with 0 extra calc() calls');
  assert.strictEqual(saves, 0, 'Lazy detail expansion executes 0 save() calls');
  assert.strictEqual(renders, 0, 'Lazy detail expansion executes 0 render() calls');

  // Collapse Details lazily in-place
  listeners.click({ target: detBtnAsha });
  assert.strictEqual(rowAsha.classList.contains('is-expanded'), false, 'Collapsing Details removes .is-expanded');
  assert.strictEqual(detBtnAsha.attrs.title, 'Details', 'Details icon button restores tooltip when collapsed');
  assert.strictEqual(detailRowEl, null, 'Collapsing Details removes the detail row in place');
  assert.strictEqual(calcs, calcsAfterOpen, 'Collapsing Details executes 0 calc() calls');
});

test('Retirement Planner Clients mobile filter toggle, surgical selection reveal, and lazy detail expansion run with zero extra calc/save/render calls', () => {
  const rpEngineJs = fs.readFileSync(path.join(ROOT, 'modules', 'retirement-planner', 'engine.js'), 'utf8');
  const rpUiJs = ['ui-core.js', 'ui-wizard.js', 'ui-summary.js', 'ui-wizard-flow.js', 'ui-sim-alloc.js', 'ui-horizon.js', 'ui-clients.js', 'ui-clients-drawer.js', 'ui-page.js'].map(f => fs.readFileSync(path.join(ROOT, 'modules', 'retirement-planner', f), 'utf8')).join('\n');
  const listeners = {};
  let saves = 0, renders = 0, calcs = 0;

  function makeClassList(initial = []) {
    const set = new Set(initial);
    return {
      add(c) { set.add(c); },
      remove(c) { set.delete(c); },
      contains(c) { return set.has(c); },
      toggle(c, force) {
        const next = force === undefined ? !set.has(c) : !!force;
        if (next) set.add(c); else set.delete(c);
        return next;
      }
    };
  }

  let inlineDetailHtml = '';
  let inlineDetailRow = null;
  const inlineToolbar = { classList: makeClassList(['gpp-toolbar']) };
  const inlineFltBtn = {
    attrs: { 'aria-expanded': 'false' },
    dataset: { fhp: 'mflt' },
    textContent: 'Filters',
    getAttribute(k) { return this.attrs[k] || null; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    closest(s) { return s === '[data-fhp]' ? this : null; }
  };
  const inlineSearch = { focused: false, focus() { this.focused = true; } };
  const inlineDetBtn = {
    attrs: { 'aria-expanded': 'false' },
    dataset: { fhp: 'det:shishir' },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    closest(s) { return s === '[data-fhp]' ? this : null; }
  };
  const inlineRow = {
    hidden: false,
    dataset: { fhpCard: 'shishir', fhpCardName: 'shishir' },
    classList: makeClassList(['gpp-row', 'is-active']),
    querySelector(s) { return s === '[data-fhp="det:shishir"]' ? inlineDetBtn : null; },
    insertAdjacentHTML(pos, html) {
      assert.strictEqual(pos, 'afterend');
      inlineDetailHtml = html;
      inlineDetailRow = {
        hidden: false,
        dataset: { fhpCardDetail: 'shishir' },
        parentNode: { removeChild(el) { if (el === inlineDetailRow) inlineDetailRow = null; } }
      };
    }
  };
  const inlineBox = {
    checked: false,
    disabled: false,
    dataset: { fhpSel: 'shishir' },
    removeAttribute() {},
    matches(s) { return s === '[data-fhp-sel]'; },
    closest(s) { return s === '[data-fhp-card]' ? inlineRow : null; },
    focus() {}
  };
  const inlineCmpLabel = { textContent: 'Compare' };
  const inlineCmpBtn = {
    disabled: true,
    parentNode: { insertBefore() {}, removeChild() {} },
    querySelector(s) { return s === '[data-fhp-compare-label]' ? inlineCmpLabel : null; }
  };
  const inlineSelHint = { textContent: 'Select 2–5 plans to compare' };
  let inlineRebuilds = 0;
  const inlineEl = {
    _html: '',
    dataset: { fhpV: '0' },
    get innerHTML() { return this._html; },
    set innerHTML(v) { inlineRebuilds++; this._html = v; },
    querySelector(s) {
      if (s === '[data-fhp-toolbar]') return inlineToolbar;
      if (s === '[data-fhp="mflt"]') return inlineFltBtn;
      if (s === '[data-fhp-search]') return inlineSearch;
      if (s === '[data-fhp-card="shishir"]') return inlineRow;
      if (s === '[data-fhp-card-detail="shishir"]') return inlineDetailRow;
      if (s === '[data-fhp="compare"]') return inlineCmpBtn;
      if (s === '.gpp-sel-hint') return inlineSelHint;
      return null;
    },
    querySelectorAll(s) {
      if (s === '[data-fhp-sel]') return [inlineBox];
      if (s === '[data-fhp-card]') return [inlineRow];
      return [];
    }
  };

  const drawerToolbar = { classList: makeClassList(['gpp-toolbar']) };
  const drawerListEl = { classList: makeClassList([]), scrollTop: 0 };
  const drawerFltBtn = {
    attrs: { 'aria-expanded': 'false' },
    dataset: { fhp: 'mflt' },
    textContent: 'Filters',
    getAttribute(k) { return this.attrs[k] || null; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    closest(s) { return s === '[data-fhp]' ? this : (s === '#fhp-drawer-portal' ? portalEl : null); }
  };
  const closeBtn = { focused: false, focus() { this.focused = true; } };
  const drawerSearch = { focused: false, focus() { this.focused = true; } };
  const overlayEl = { hidden: true, classList: makeClassList(['gpp-overlay']) };
  const dialogEl = {
    focused: false,
    focus() { this.focused = true; },
    querySelector(s) {
      if (s === '[data-fhp-close]') return closeBtn;
      if (s === '[data-fhp-search]') return drawerSearch;
      return null;
    }
  };
  const portalEl = {
    id: 'fhp-drawer-portal',
    innerHTML: '',
    __fhpLazy: false,
    querySelector(s) {
      if (s === '[data-fhp-toolbar]') return drawerToolbar;
      if (s === '[data-fhp-client-list]') return drawerListEl;
      if (s === '[data-fhp="mflt"]') return drawerFltBtn;
      if (s === '[data-fhp-search]') return drawerSearch;
      return null;
    },
    querySelectorAll() { return []; }
  };

  const ctxObj = {
    window: null,
    UI: { tab: 'Retirement planner' },
    S: {
      fh: null,
      fhp: null,
      assets: [],
      members: [{ id: 1, name: 'Shishir', role: 'Self', age: 48 }],
      policies: []
    },
    save() { saves++; },
    render() { renders++; },
    toast() {},
    confirmBox() {},
    scrollTo() {},
    rptHead(t, s) { return `<h2>${t}</h2><p>${s || ''}</p>`; },
    rptInfo(t) { return `<button class="rpi" title="${t}">i</button>`; },
    vrWelcome() { return ''; },
    VRW_RET: {},
    esc: s => String(s == null ? '' : s),
    dg: { innerHTML: '', className: '', open: false, addEventListener() {}, showModal() {}, close() {}, querySelector() { return null; } },
    document: {
      head: { appendChild() {} },
      body: { appendChild() {} },
      getElementById(id) {
        if (id === 'fhp-drawer-portal') return portalEl;
        if (id === 'fhp-drawer-overlay') return overlayEl;
        if (id === 'fhp-drawer') return dialogEl;
        if (id === 'fhp') return { hidden: false, innerHTML: '' };
        return null;
      },
      createElement(tag) { return { tagName: tag.toUpperCase(), id: '', className: '', type: '', textContent: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = String(v); } }; },
      querySelector(s) {
        if (s === '[data-fhp-inline]') return inlineEl;
        return null;
      },
      querySelectorAll() { return []; },
      addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); }
    },
    addEventListener() {},
    matchMedia: q => ({ matches: q === '(max-width: 720px)' }),
    setTimeout,
    clearTimeout,
    Date,
    Intl,
    JSON,
    Object,
    Array,
    Map,
    Set,
    Math,
    Number,
    String,
    RegExp,
    Error,
    parseInt,
    parseFloat,
    isFinite
  };
  ctxObj.window = ctxObj;
  vm.createContext(ctxObj);
  vm.runInContext(rpEngineJs, ctxObj);
  const FHE = ctxObj.FreedomHorizon;
  const shishirV = {};
  for (const f of FHE.FIELDS) shishirV[f.id] = String(f.initial);
  Object.assign(shishirV, { age: '42', retire: '58', until: '85', corpus: '55000000', monthly: '80000', children: '0' });
  const alloc = FHE.defaultAllocation(Number(shishirV.corpus), Number(shishirV.children)) || {};
  for (const k of Object.keys(alloc)) shishirV[k] = String(alloc[k]);
  ctxObj.S.fh = { v: Object.assign({}, shishirV), t: 1700000000000, rep: 0 };
  ctxObj.S.fhp = {
    active: 'shishir',
    profiles: { shishir: { id: 'shishir', name: 'Shishir', t: 1700000000000, rep: 0, created: 1, v: shishirV } }
  };
  const origCalc = FHE.calculate;
  FHE.calculate = function () { calcs++; return origCalc.apply(this, arguments); };
  vm.runInContext(rpUiJs, ctxObj);

  const fire = (type, evt) => (listeners[type] || []).forEach(fn => fn(evt));

  // Lazy portal mount runs 0 FHE.calculate calls
  ctxObj.fhpClientSelectHTML();
  assert.strictEqual(portalEl.__fhpLazy, true, 'RP Clients portal mounts lazily');
  assert.strictEqual(calcs, 0, 'RP lazy portal mount runs 0 FHE.calculate calls');

  // Open mobile drawer (<=720px): renders mobile header bar, keeps filters collapsed, focuses close button (not hidden search)
  ctxObj.fhpOpenDrawer();
  assert.ok(portalEl.innerHTML.includes('gpp-mob-rph2') && portalEl.innerHTML.includes('data-fhp="mflt"'),
    'RP drawer markup includes mobile statement header and Filters toggle');
  assert.ok(!portalEl.innerHTML.includes('gpp-toolbar vf-open'),
    'RP drawer toolbar starts collapsed on mobile');
  assert.strictEqual(closeBtn.focused, true, 'Opening RP drawer on mobile with collapsed filters focuses Close button instead of hidden search');
  assert.strictEqual(drawerSearch.focused, false, 'Hidden mobile search input is not focused on open');
  const calcsAfterOpen = calcs;

  // Inline Clients page markup keeps gpp-main-card and collapsed toolbar and emits mobile Filters bar
  ctxObj.RPUI.tab = 'report';
  ctxObj.RPUI.rv = 'clients';
  const pageHtml = ctxObj.fhPage();
  assert.ok(pageHtml.includes('class="gpp-main-card"') && pageHtml.includes('gpp-mob-rph2') && pageHtml.includes('data-fhp="mflt"') && !pageHtml.includes('gpp-toolbar vf-open'),
    'Inline RP Clients page renders compact mobile statement bar with collapsed toolbar');
  assert.ok(pageHtml.includes('class="gpp-act gpp-act-icon" data-fhp="det:shishir"') &&
    pageHtml.includes('class="gpp-act gpp-act-icon" data-fhp="ren:shishir"') &&
    pageHtml.includes('class="gpp-act gpp-act-del gpp-act-icon" data-fhp="del:shishir" disabled') &&
    pageHtml.includes('aria-label="Details Shishir"') &&
    pageHtml.includes('aria-label="Rename Shishir"') &&
    pageHtml.includes('aria-label="Delete Shishir"') &&
    pageHtml.includes('class="gpp-c-act-hd"') &&
    pageHtml.includes('viewBox="0 0 24 24" width="18" height="18"'),
    'Retirement Planner Client table uses Portfolio Holdings-style crisp SVG icon buttons with accessible labels');
  assert.ok(compareCss.includes('html:not([data-utcol="custom"]) body :is(#fhp-drawer,.fhp-inline-clients) .gpp-table thead th') &&
    compareCss.includes('html body :is(#fhp-drawer,.fhp-inline-clients) .gpp-c-act .gpp-act.gpp-act-icon') &&
    compareCss.includes('html body :is(#fhp-drawer,.fhp-inline-clients) .gpp-c-act .gpp-act-del.gpp-act-icon'),
    'client-compare.css styles Retirement Planner Clients with Portfolio Holdings table rhythm, SVG icon controls, and Table Colour sovereignty');
  assert.strictEqual(calcs, calcsAfterOpen, 'Inline RP Clients reuses FHP_METRICS_CACHE with 0 extra FHE.calculate calls');

  // Toggle mobile Filters button in-place -> 0 calc, 0 save, 0 render, syncs both inline and drawer
  const savesBefore = saves, rendersBefore = renders;
  fire('click', { target: inlineFltBtn });
  assert.strictEqual(inlineToolbar.classList.contains('vf-open'), true, 'Inline RP Filters toggle adds .vf-open in place');
  assert.strictEqual(drawerToolbar.classList.contains('vf-open'), true, 'Drawer RP Filters toggle stays synced in place');
  assert.strictEqual(inlineFltBtn.attrs['aria-expanded'], 'true', 'RP Filters toggle updates aria-expanded');
  assert.strictEqual(inlineFltBtn.textContent, 'Hide filters', 'RP Filters toggle updates label to Hide filters');
  assert.strictEqual(inlineSearch.focused, true, 'Opening RP Filters focuses search input');
  assert.strictEqual(calcs, calcsAfterOpen, 'Toggling RP Filters executes 0 FHE.calculate calls');
  assert.strictEqual(saves, savesBefore, 'Toggling RP Filters executes 0 save() calls');
  assert.strictEqual(renders, rendersBefore, 'Toggling RP Filters executes 0 render() calls');

  // Collapse Filters, then check compare checkbox -> surgically reveals .vf-open without rebuilding innerHTML
  fire('click', { target: inlineFltBtn });
  assert.strictEqual(inlineToolbar.classList.contains('vf-open'), false, 'Clicking Hide filters collapses RP mobile toolbar');
  const rebuildsBefore = inlineRebuilds;
  inlineBox.checked = true;
  fire('change', { target: inlineBox });
  assert.strictEqual(inlineToolbar.classList.contains('vf-open'), true, 'Selecting a plan surgically reveals RP Compare toolbar on mobile');
  assert.strictEqual(inlineRebuilds, rebuildsBefore, 'Surgical RP checkbox update does not rebuild inline innerHTML');

  // Expand Details lazily in-place -> 0 extra FHE.calculate(), 0 save(), 0 render(), semantic is-ok/is-bad present
  fire('click', { target: inlineDetBtn });
  assert.strictEqual(inlineRow.classList.contains('is-expanded'), true, 'Expanding RP Details marks row .is-expanded');
  assert.strictEqual(inlineDetBtn.attrs['aria-expanded'], 'true', 'RP Details button reflects expanded state');
  assert.strictEqual(inlineDetBtn.attrs.title, 'Hide details', 'RP Details icon button updates tooltip when expanded');
  assert.ok(inlineDetailRow && inlineDetailHtml.includes('gpp-detail-grid') && /class="is-(ok|bad)"/.test(inlineDetailHtml),
    'RP Details row is lazily inserted in place with semantic Surplus/Shortfall class');
  assert.strictEqual(calcs, calcsAfterOpen, 'RP lazy detail expansion hits FHP_METRICS_CACHE with 0 extra FHE.calculate calls');
  assert.strictEqual(saves, savesBefore, 'RP lazy detail expansion executes 0 save() calls');
  assert.strictEqual(renders, rendersBefore, 'RP lazy detail expansion executes 0 render() calls');

  // Collapse Details lazily in-place
  fire('click', { target: inlineDetBtn });
  assert.strictEqual(inlineRow.classList.contains('is-expanded'), false, 'Collapsing RP Details removes .is-expanded');
  assert.strictEqual(inlineDetBtn.attrs.title, 'Details', 'RP Details icon button restores tooltip when collapsed');
  assert.strictEqual(inlineDetailRow, null, 'Collapsing RP Details removes the detail row in place');
  assert.strictEqual(calcs, calcsAfterOpen, 'Collapsing RP Details executes 0 FHE.calculate calls');
});

console.log(`\nAll ${passed}/${passed} Client Screens Mobile Responsiveness tests passed.`);


