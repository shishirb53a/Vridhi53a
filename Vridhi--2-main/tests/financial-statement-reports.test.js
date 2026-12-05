#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'modules', 'reports', 'financial-statement.css'), 'utf8');
const maxJs = fs.readFileSync(path.join(ROOT, 'modules', 'report-maximize', 'report-maximize.js'), 'utf8');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  PASS:', name);
}

console.log('Running Vriddhi Financial-Statement Reports verification tests...');

test('index.html loads financial-statement.css after design-system.css and before report-maximize.css', () => {
  const idxDs = html.indexOf('modules/theme/design-system.css?v=1');
  const idxFs = html.indexOf('modules/reports/financial-statement.css?v=1');
  const idxMax = html.indexOf('modules/report-maximize/report-maximize.css?v=2');

  assert.ok(idxFs > -1, 'financial-statement.css link missing in index.html');
  assert.ok(idxFs > idxDs, 'financial-statement.css must load after design-system.css');
  assert.ok(idxFs < idxMax, 'financial-statement.css must load before report-maximize.css so Maximize 1-page fit stays sovereign');
});

test('financial-statement.css standardises report headers across all report modules', () => {
  for (const sel of ['.rph', '.rpd', '.rph2', '#vp-pg .vp-card .vp-h', '.st-root .st-scen-head', '.hyd .hyh']) {
    assert.ok(css.includes(sel), `Missing standardized report header selector: ${sel}`);
  }
  assert.ok(css.includes('border-left: 0 !important'), 'Thick left accent bars removed from report headers');
});

test('financial-statement.css standardises report filters, dropdowns, and summary strips', () => {
  for (const sel of ['.rsel', '.rsel .lgb', '.msds', '.hz-fr', '.st-root .msds', '.msd-b', '.msd-a button', '.vod-toolbar', '.rsum', '.vr-aph .vr-sum', '.rpk-c']) {
    assert.ok(css.includes(sel), `Missing standardized report filter/summary selector: ${sel}`);
  }
});

test('financial-statement.css applies accounting double-rule totals across all report tables while yielding to custom Table Colour', () => {
  assert.ok(css.includes('border-bottom: 3px double var(--ds-border-strong) !important'), 'Accounting double bottom rule missing on total rows');
  assert.ok(css.includes(':not([data-utcol="custom"])'), 'Default table surface rules must yield to custom Table Colour');
  for (const tbl of ['table.rt', 'table.rs', 'table.hz-t', 'table.vp-t', 'table.st-t', 'table.ent-t', 'table.vod-table', 'table.sx-t']) {
    assert.ok(css.includes(tbl), `Missing financial-statement table coverage for ${tbl}`);
  }
});

test('financial-statement.css standardises export & maximize action controls across all reports', () => {
  for (const ctl of ['button#csv', 'button#rp-max', 'button#rp-pdf', 'button#hy-max', 'button#hy-pdf', 'button#fh-max', 'button#fh-pdf', 'button.st-max-btn', 'button.st-pdf-btn', 'button.st-wreset-btn']) {
    assert.ok(css.includes(ctl), `Missing standardized export/view control styling: ${ctl}`);
  }
});

test('PDF print document applies institutional financial-statement styling and accounting double-rule totals', () => {
  assert.ok(maxJs.includes('"Plus Jakarta Sans"'), 'PDF print stylesheet uses Plus Jakarta Sans typography');
  assert.ok(maxJs.includes('border-bottom:3px double var(--ac)'), 'PDF print stylesheet applies accounting double-rule totals');
});

test('Copy as CSV and Export to PDF are consistent icon-only buttons across all reports', () => {
  const appJs = fs.readFileSync(path.join(ROOT, 'modules', 'app-core', 'app.js'), 'utf8');
  const rpUiJs = ['ui-core.js', 'ui-wizard.js', 'ui-summary.js', 'ui-wizard-flow.js', 'ui-sim-alloc.js', 'ui-horizon.js', 'ui-clients.js', 'ui-clients-drawer.js', 'ui-page.js'].map(f => fs.readFileSync(path.join(ROOT, 'modules', 'retirement-planner', f), 'utf8')).join('\n');
  const repUiJs = fs.readFileSync(path.join(ROOT, 'modules', 'reports', 'ui.js'), 'utf8');
  const policyUiJs = fs.readFileSync(path.join(ROOT, 'modules', 'policy', 'policy-ui.js'), 'utf8');
  const stressUiJs = fs.readFileSync(path.join(ROOT, 'modules', 'stress-test', 'ui.js'), 'utf8');
  const savJs = fs.readFileSync(path.join(ROOT, 'modules', 'annual-savings', 'annual-savings.js'), 'utf8');
  const entJs = fs.readFileSync(path.join(ROOT, 'modules', 'holding-entry-register', 'entry-register.js'), 'utf8');
  const vodJs = fs.readFileSync(path.join(ROOT, 'modules', 'value-on-date', 'value-on-date.js'), 'utf8');
  const iconsCss = fs.readFileSync(path.join(ROOT, 'modules', 'app-shell', 'icons.css'), 'utf8');

  assert.ok(appJs.includes('class="vr-ib vr-ib-csv"') && appJs.includes('class="vr-ib vr-ib-pdf"'), 'app.js defines consistent vr-ib-csv and vr-ib-pdf icon button helpers');
  assert.ok(rpUiJs.includes('window.rptCsv("hzcsv")') && !rpUiJs.includes('>Copy as CSV</button>'), 'Retirement Planner Year-by-year uses consistent icon-only Copy as CSV button');
  assert.ok(repUiJs.includes('window.rptCsv("hzcsv")') && !repUiJs.includes('>Copy as CSV</button>'), 'reports/ui.js Year-by-year uses consistent icon-only Copy as CSV button');
  assert.ok(policyUiJs.includes("window.rptCsv('csv', 'data-vp=\"csv\"')") && !policyUiJs.includes('>Export CSV</button>'), 'Policies Reports uses consistent icon-only Copy as CSV button');
  assert.ok(!savJs.includes('>Copy as CSV</button>') && !entJs.includes('>Copy as CSV</button>') && !vodJs.includes('>Copy as CSV</button>'), 'Annual Savings, Entry Register, and Value on Date fallbacks are icon-only');
  assert.ok(!savJs.includes("b.textContent='Copied'") && !entJs.includes("t.textContent='Copied'"), 'CSV copy feedback preserves SVG icon instead of overwriting button textContent');
  assert.ok(!maxJs.includes('<span>Export to PDF</span>') && maxJs.includes('vr-ib vr-ib-pdf rp-pdf') && maxJs.includes('vr-ib vr-ib-pdf hy-pdf') && maxJs.includes('vr-ib vr-ib-pdf fh-pdf'), 'report-maximize.js renders all Export to PDF buttons as icon-only vr-ib buttons');
  assert.ok(!stressUiJs.includes('<span>Export to PDF</span>') && stressUiJs.includes('st-pdf-btn vr-ib vr-ib-pdf'), 'Stress Test renders Export to PDF buttons as icon-only vr-ib buttons');
  assert.ok(!iconsCss.includes('#hzcsv::before'), 'icons.css no longer attaches duplicate ::before icon to #hzcsv');
  assert.ok(css.includes('button.vr-ib-csv') && css.includes('button.vr-ib-pdf') && css.includes('width: 34px !important'), 'financial-statement.css enforces uniform 34x34 square icon sizing for CSV and PDF buttons');
});

test('financial-statement.css and PDF export left-align headings, values, and flex cells across all report tables', () => {
  const leftBlock = css.slice(css.indexOf('/* Unified Left Alignment Across All Report Tables'));
  assert.ok(leftBlock.length > 0, 'Unified left-alignment CSS block missing in financial-statement.css');
  assert.ok(leftBlock.includes('text-align: left !important;'), 'Report table cells/headers must enforce text-align: left !important');
  assert.ok(leftBlock.includes('justify-content: flex-start !important;'), 'Sortable header buttons and flex cells (.st-thw, .st-sv) must left-align');

  const expectedTables = [
    'table.rt', 'table.rs', 'table.hz-t', 'table.vp-t', 'table.st-t',
    'table.ent-t', 'table.vod-table', 'table.sx-t', 'table.hw-t',
    'table.fh-tbl', '.fh-tblw table', 'table.gpp-table', 'table.gpp-cmp-table',
    'table.vr-sn-t', 'table.vw-tb', 'dialog.hyd table'
  ];
  for (const tbl of expectedTables) {
    assert.ok(leftBlock.includes(tbl), `Missing left-alignment coverage for ${tbl}`);
  }

  assert.ok(maxJs.includes('font-weight:700;text-align:left;vertical-align:bottom;'), 'PDF print th must be left-aligned');
  assert.ok(maxJs.includes('border:1px solid var(--bd);text-align:left;vertical-align:top;'), 'PDF print td must be left-aligned');
  assert.ok(maxJs.includes('.st-sv{display:flex;align-items:center;justify-content:flex-start;gap:4px}'), 'PDF print .st-sv must be left-aligned');
});

test('financial-statement.css keeps report & dialog table header sort buttons inline without button boxes', () => {
  const inlineIdx = css.indexOf('/* Keep report & dialog table header sort buttons visually inline');
  assert.ok(inlineIdx > -1, 'Inline header button reset block missing in financial-statement.css');
  const inlineBlock = css.slice(inlineIdx, css.indexOf('}', inlineIdx) + 1);
  assert.ok(inlineBlock.includes('dialog.hyd table') && inlineBlock.includes('dialog table'), 'Inline reset covers dialog#hydlg and dialog tables');
  assert.ok(inlineBlock.includes(':is(thead th, tbody > tr:first-child > th:not([scope="row"])) button'), 'Inline reset covers both thead and implicit-tbody header buttons');
  for (const prop of ['background: transparent !important;', 'border: 0 !important;', 'box-shadow: none !important;', 'padding: 0 !important;', 'min-height: 0 !important;']) {
    assert.ok(inlineBlock.includes(prop), `Inline header button reset missing ${prop}`);
  }
});

test('financial-statement.css has balanced braces', () => {
  const opens = (css.match(/\{/g) || []).length;
  const closes = (css.match(/\}/g) || []).length;
  assert.strictEqual(opens, closes, `Unbalanced braces in financial-statement.css: ${opens} vs ${closes}`);
});

test('Monthly Portfolio Projection consolidates filters and toolbar into one scoped single-line control bar', () => {
  const vm = require('vm');
  const appJs = fs.readFileSync(path.join(ROOT, 'modules', 'app-core', 'app.js'), 'utf8');
  const rcJs = fs.readFileSync(path.join(ROOT, 'modules', 'report-columns', 'report-columns.js'), 'utf8');

  assert.ok(css.includes('#m .mp-card .mp-ctrl-bar') && css.includes('flex-wrap: nowrap;'), 'financial-statement.css defines single-line .mp-ctrl-bar flex row');
  assert.ok(css.includes('.mp-ctrl-bar .msds') && css.includes('.mp-ctrl-bar .tb') && css.includes('display: contents !important;'), 'Monthly control bar promotes all 7 controls to a single flex row');
  assert.ok(css.includes('.mp-ctrl-bar .msd[data-msd="cols"] .msd-p'), 'Monthly control bar anchors COLUMNS popover cleanly');
  assert.ok(css.includes('@media (max-width: 1080px)') && css.includes('@media (max-width: 640px)'), 'Monthly control bar defines tablet and mobile responsive breakpoints');
  assert.ok(css.includes('@media print') && css.includes('#m .mp-card .mp-ctrl-bar'), 'Monthly control bar hides cleanly in print output');

  const repStart = appJs.indexOf('function rep(){');
  const repEnd = appJs.indexOf('window.fyl=function', repStart);
  assert.ok(repStart > -1 && repEnd > repStart, 'Found rep() in app-core/app.js');
  const repFnCode = appJs.slice(repStart, repEnd);

  const ctx = {
    UI: { rv: 'month', rk: 'a', rd: 1, rq: '' },
    S: { assets: [{ id: 1, name: 'Index Fund', yrs: 10 }] },
    VRPolicy: { hasPayouts: () => false },
    repSel: () => ({ min: false, none: false, idx: [0] }),
    gpEmpty: () => '',
    esc: s => String(s || ''),
    repRows: () => '<table></table>',
    vrRrDomKey: () => '',
    __vrRrDomCache: Object.create(null),
    window: {
      rsDrops: () => '<div class="msds">DROPS</div>',
      repISort: () => [['a', 'S.No']],
      rptInfo: () => '',
      rptCsv: () => '<button id="csv"></button>'
    }
  };
  vm.createContext(ctx);
  vm.runInContext(repFnCode, ctx);

  const monthHtml = ctx.rep();
  assert.ok(monthHtml.includes('class="card mp-card"'), 'Monthly Projection card includes mp-card class');
  assert.ok(monthHtml.includes('<div class="mp-ctrl-bar"><div class="msds">DROPS</div>') && monthHtml.includes('</div>\n<div id="rr"'), 'Monthly Projection wraps .msds and .tb inside .mp-ctrl-bar');

  ctx.UI.rv = 'int';
  const intHtml = ctx.rep();
  assert.ok(intHtml.includes('class="card mp-card"'), 'Interest & Income card includes mp-card class');
  assert.ok(intHtml.includes('<div class="mp-ctrl-bar"><div class="msds">DROPS</div>') && intHtml.includes('</div>\n<div id="rr" class="mw"'), 'Interest & Income wraps .msds and .tb inside .mp-ctrl-bar and uses #rr.mw viewport');

  let renderCalls = 0;
  let filterCalls = 0;
  const changeListeners = [];
  const rcCtx = {
    window: {
      render() { renderCalls++; },
      vrUpdateReportFilters(attr, val) {
        filterCalls++;
        return attr === 'data-rck' || attr === 'data-msda';
      }
    },
    document: {
      addEventListener(name, fn) { if (name === 'change') changeListeners.push(fn); },
      getElementById() { return null; },
      querySelector() { return null; }
    },
    localStorage: { getItem() { return null; }, setItem() {} },
    S: { assets: [] },
    CATS: [],
    VRPolicy: { hasPayouts() { return false; } },
    UI: { rv: 'month' },
    render() { renderCalls++; }
  };
  vm.createContext(rcCtx);
  vm.runInContext(rcJs, rcCtx);

  rcCtx.window.__colsAct('all');
  assert.strictEqual(filterCalls, 1, 'Monthly COLUMNS Show all uses surgical vrUpdateReportFilters');
  assert.strictEqual(renderCalls, 0, 'Monthly COLUMNS Show all avoids full page render()');

  changeListeners[0]({ target: { dataset: { rck: 'chg' }, checked: true } });
  assert.strictEqual(filterCalls, 2, 'Monthly COLUMNS checkbox toggle uses surgical vrUpdateReportFilters');
  assert.strictEqual(renderCalls, 0, 'Monthly COLUMNS checkbox toggle avoids full page render()');

  rcCtx.UI.rv = 'int';
  rcCtx.window.__colsAct('all');
  assert.strictEqual(filterCalls, 3, 'Interest & Income COLUMNS Show all uses surgical vrUpdateReportFilters');
  assert.strictEqual(renderCalls, 0, 'Interest & Income COLUMNS Show all avoids full page render()');

  changeListeners[0]({ target: { dataset: { rck: 'age' }, checked: true } });
  assert.strictEqual(filterCalls, 4, 'Interest & Income COLUMNS checkbox toggle uses surgical vrUpdateReportFilters');
  assert.strictEqual(renderCalls, 0, 'Interest & Income COLUMNS checkbox toggle avoids full page render()');
});

test('Interest & Income Statement enforces viewport-aware rendering, tooltips, caching, and lazy mobile cards', () => {
  const vm = require('vm');
  const intJs = fs.readFileSync(path.join(ROOT, 'modules/reports/interest-income.js'), 'utf8');
  const rcJs = fs.readFileSync(path.join(ROOT, 'modules/report-columns/report-columns.js'), 'utf8');
  const toggleListeners = [];
  let maxActive = false;
  let applyCardCalls = 0;

  const visMap = { a: false, age: false, add: true, v: true, int: true, mi: true, roi: true };
  let colSigVal = 'v1';

  const ctx = {
    S: {
      start: 2026,
      ret: 41,
      lang: 'en',
      members: [{ name: 'Self', role: 'Self' }],
      assets: [
        { id: 1, name: 'PPF', cat: 'Retirement', type: 'fund', value: 100000, ret: 0.07, add: 12000, madd: 0, amon: 4, cmp: 'ppf', yrs: 3 },
        { id: 2, name: 'FD', cat: 'Fixed income', type: 'fund', value: 50000, ret: 0.06, add: 0, madd: 0, amon: 4, cmp: 'annual', yrs: 3 }
      ]
    },
    UI: { tab: 'Reports', rv: 'int', rsel: null, rcl: null, rq: '', rk: 'a', rd: 1, sel: null },
    innerWidth: 1280,
    document: {
      addEventListener(name, fn) { if (name === 'toggle') toggleListeners.push(fn); },
      getElementById(id) {
        if (id === 'm') return { classList: { contains: c => c === 'vr-rmax' && maxActive } };
        return null;
      }
    },
    calc() {
      return {
        ri: 1,
        rows: [
          { a: 1, year: 2026, v: [100000, 50000], tot: 150000, age: [40], st: [''] },
          { a: 2, year: 2027, v: [119000, 53000], tot: 172000, age: [41], st: [''] }
        ]
      };
    },
    fyInfo(asset) { return { act: true, yp: asset.add > 0, n: 12 }; },
    repSel() { return { none: false, idx: [0, 1] }; },
    repNone() { return '<div class="em">None</div>'; },
    escn: s => String(s),
    rf: v => '₹' + Math.round(v),
    f: v => '₹' + Math.round(v),
    lk: v => (v / 100000).toFixed(2),
    matDone: () => false,
    allMat: () => false,
    matOf: () => null,
    RCOLS: {
      vis: (_v, k) => (k in visMap ? visMap[k] : true),
      sig: () => colSigVal,
      applyCard: () => { applyCardCalls++; }
    }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(intJs, ctx);

  // Desktop (> 1040px): renders table only, omits mobile cards, omits hidden optional columns
  const deskHtml = ctx.window.repIRows();
  assert.ok(deskHtml.includes('<table class="rt rs">') && !deskHtml.includes('<div class="rc">'),
    'Desktop (> 1040px) renders table only and skips mobile cards');
  assert.ok(!deskHtml.includes('data-rk="a"') && !deskHtml.includes('data-rk="age"'),
    'Hidden optional columns (S.No, Age) are omitted when RCOLS.vis returns false');
  assert.ok(deskHtml.includes('title="₹12000">0.12</td>') && deskHtml.includes('<tr class="itot">'),
    'Additions and total cells include exact-rupee hover tooltips');

  // Column visibility change invalidates HTML cache immediately
  visMap.age = true;
  colSigVal = 'v2';
  const deskWithAge = ctx.window.repIRows();
  assert.ok(deskWithAge.includes('Age<br><span class="rt-sub">(end)</span>'),
    'Toggling optional Age column invalidates cache and renders .rt-sub header');

  // Mobile (<= 1040px): renders lazy mobile cards only and skips table
  ctx.innerWidth = 420;
  const mobHtml = ctx.window.repIRows();
  assert.ok(!mobHtml.includes('<table class="rt rs">') && mobHtml.includes('<div class="rc">') && mobHtml.includes('data-lazy-kv="int"'),
    'Mobile (<= 1040px) renders lazy .yc cards only and skips table');

  // Stateless lazy .kv hydration on <details> toggle
  const kvEl = { dataset: { lazyKv: 'int' }, innerHTML: '' };
  const detailsEl = {
    tagName: 'DETAILS',
    open: true,
    dataset: { r: '1' },
    classList: { contains: c => c === 'yc' },
    querySelector: sel => (sel === '.kv[data-lazy-kv="int"]' ? kvEl : null)
  };
  toggleListeners.forEach(fn => fn({ target: detailsEl }));
  assert.ok(kvEl.innerHTML.includes('Opening balance') && kvEl.innerHTML.includes('Year end balance') && !kvEl.dataset.lazyKv,
    'Opening a mobile .yc card lazily hydrates .kv rows and clears data-lazy-kv');
  assert.strictEqual(applyCardCalls, 1, 'Lazy card hydration invokes RCOLS.applyCard');

  // Maximized mode on mobile restores table view
  maxActive = true;
  const maxHtml = ctx.window.repIRows();
  assert.ok(maxHtml.includes('<table class="rt rs">') && !maxHtml.includes('<div class="rc">'),
    'Maximized 1-page view forces desktop table even on narrow viewports');

  // Verify Year end balance alias exists in report-columns.js CL.int
  assert.ok(rcJs.includes("'Year end balance':'close'"),
    'report-columns.js maps Year end balance to close for Interest & Income mobile card reordering');
});

test('Annual Savings Schedule follows Monthly Portfolio Projection guidelines without regressions', () => {
  const vm = require('vm');
  const savJs = fs.readFileSync(path.join(ROOT, 'modules/annual-savings/annual-savings.js'), 'utf8');
  const selJs = fs.readFileSync(path.join(ROOT, 'modules/reports/report-selection.js'), 'utf8');
  const retCss = fs.readFileSync(path.join(ROOT, 'modules/reports/retirement-row.css'), 'utf8');
  const toggleListeners = [];
  let maxActive = false;
  let calcCalls = 0;
  let fyInfoCalls = 0;

  const assets = [
    { id: 1, name: 'Index Fund', type: 'fund', cat: 'Equity', add: 12000, madd: 1000, fi: { act: true, yp: true, n: 12 } },
    { id: 2, name: 'PPF', type: 'fund', cat: 'Retirement', add: 0, madd: 500, fi: { act: true, yp: false, n: 12 } }
  ];
  const calcResult = {
    ri: 1,
    rows: [
      { age: [30], add: 0 },
      { age: [31], add: 30000 },
      { age: [32], add: 30000 }
    ]
  };
  const ctx = {
    S: { start: 2026, lang: 'en', assets, members: [{ name: 'Self' }] },
    CATS: ['Equity', 'Retirement'],
    UI: { tab: 'Reports', rv: 'sav', rk: 'a', rq: '', rd: 1, sel: null, rsel: null, rcl: null },
    innerWidth: 1280,
    document: {
      addEventListener(name, fn) { if (name === 'toggle') toggleListeners.push(fn); },
      getElementById(id) {
        if (id === 'm') return { classList: { contains: c => c === 'vr-rmax' && maxActive } };
        return null;
      }
    },
    repSel: () => ({ idx: [0, 1], none: false, all: true, min: false }),
    repNone: () => '<div class="em">None</div>',
    calc: () => { calcCalls++; return calcResult; },
    vrReportCalc: () => { calcCalls++; return calcResult; },
    fyInfo: asset => { fyInfoCalls++; return asset.fi; },
    f: v => '₹ ' + String(v),
    rf: v => String(v),
    esc: v => String(v || ''),
    escn: v => String(v || ''),
    rsDrops: () => '<div class="msds">DROPS</div>',
    gppClientSelectHTML: () => '<div class="vr-rpt-client"><select class="vr-rpt-client-sel"></select></div>',
    rptInfo: () => '<button class="rpi">i</button>',
    rptCsv: id => '<button id="' + id + '" class="vr-ib vr-ib-csv"></button>',
    RCOLS: { catOrder: c => c }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(savJs, ctx);

  // Outer card, header with client selector, consolidated .mp-ctrl-bar, summary strip, and #rr.mw
  const pageHtml = ctx.window.repSav();
  assert.ok(pageHtml.includes('class="card mp-card vr-savpg"'), 'Annual Savings Schedule uses .card.mp-card shell');
  assert.ok(pageHtml.includes('class="vr-rpt-client"'), 'Annual Savings Schedule includes inline client selector in .rph2');
  assert.ok(pageHtml.includes('<div class="mp-ctrl-bar"><div class="msds">DROPS</div><div class="tb">'), 'Annual Savings Schedule unifies filters and toolbar inside .mp-ctrl-bar');
  assert.ok(pageHtml.includes('<div class="rsum" aria-label="Savings summary">'), 'Annual Savings Schedule preserves the summary strip');
  assert.ok(pageHtml.includes('<div id="rr" class="mw">'), 'Annual Savings Schedule uses bounded #rr.mw viewport');

  // Memoized data(): repSav() + repSavRows() computes fyInfo() only once (2 rows * 2 assets = 4 calls)
  const fyCallsAfterInitial = fyInfoCalls;
  assert.strictEqual(fyCallsAfterInitial, 4, 'repSav() + repSavRows() memoizes data() without duplicate fyInfo() work');

  // Desktop (> 1040px): table only, row click selection attributes, no mobile cards
  assert.ok(pageHtml.includes('<table class="rt rs"') && !pageHtml.includes('<div class="vr-sc">'),
    'Desktop (> 1040px) renders table only and skips mobile cards');
  assert.ok(pageHtml.includes('data-r="1"') && pageHtml.includes('tabindex="0"') && pageHtml.includes('aria-selected="false"'),
    'Annual Savings table rows support click and keyboard selection highlight');

  // Search filtering uses memoized haystacks with zero extra fyInfo() calls
  ctx.UI.rq = '2026';
  const filteredHtml = ctx.window.repSavRows();
  assert.ok(filteredHtml.includes('FY 2026-27') && !filteredHtml.includes('FY 2027-28'), 'Search filters FY rows accurately');
  assert.strictEqual(fyInfoCalls, fyCallsAfterInitial, 'Search keystrokes reuse memoized dataset without recomputing fyInfo()');
  ctx.UI.rq = '';

  // Mobile (<= 1040px): lazy cards only, stateless toggle hydration
  ctx.innerWidth = 420;
  const mobHtml = ctx.window.repSavRows();
  assert.ok(!mobHtml.includes('<table class="rt rs"') && mobHtml.includes('<div class="vr-sc">') && mobHtml.includes('data-lazy-kv="sav"'),
    'Mobile/tablet (<= 1040px) renders lazy .vr-scd cards only and skips desktop table');

  const dlEl = { dataset: { lazyKv: 'sav' }, innerHTML: '' };
  const detailsEl = {
    tagName: 'DETAILS',
    open: true,
    dataset: { r: '1' },
    classList: { contains: c => c === 'vr-scd' },
    querySelector: sel => (sel === 'dl[data-lazy-kv="sav"]' ? dlEl : null)
  };
  toggleListeners.forEach(fn => fn({ target: detailsEl }));
  assert.ok(dlEl.innerHTML.includes('<dt>Equity</dt><dd>24000</dd>') && dlEl.innerHTML.includes('<dt>Retirement</dt><dd>6000</dd>') && !dlEl.dataset.lazyKv,
    'Opening a mobile .vr-scd card lazily hydrates its category breakdown and clears data-lazy-kv');

  // Maximized mode on narrow viewport restores desktop table
  maxActive = true;
  const maxHtml = ctx.window.repSavRows();
  assert.ok(maxHtml.includes('<table class="rt rs"') && !maxHtml.includes('<div class="vr-sc">'),
    'Maximized 1-page view forces table rendering on narrow viewports');

  // Surgical filter update support in report-selection.js & CSS guards
  assert.ok(selJs.includes("UI.rv!=='sav'") && selJs.includes('vrSyncSavChrome'),
    'report-selection.js supports surgical in-place filter updates for Annual Savings Schedule');
  assert.ok(retCss.includes('tr.vr-ret:not(.sel)') && retCss.includes('details.vr-scd.vr-ret:not(.sel)'),
    'retirement-row.css allows selected accent highlight on Annual Savings retirement row and card');
  assert.ok(css.includes('.mp-card.vr-savpg .mp-ctrl-bar .msd[data-msd="cols"]') && css.includes('@media (max-width: 1040px)'),
    'financial-statement.css hides cols picker in .vr-savpg and aligns .vr-sc cards to <= 1040px');
});

test('Holdings Entry Register follows Monthly Portfolio Projection guidelines without regressions', () => {
  const vm = require('vm');
  const entJs = fs.readFileSync(path.join(ROOT, 'modules/holding-entry-register/entry-register.js'), 'utf8');
  const listeners = {};
  const toggleListeners = [];
  let renderCalls = 0;
  let maxActive = false;
  let entBody = { innerHTML: '', querySelectorAll: () => [], querySelector: () => null };

  const clients = [
    { id: 'one', name: 'Current Client', active: true, items: [
      { id: 11, name: 'Equity Fund', cat: 'Equity', val: 250000, ca: '2026-04-04T00:00:00Z', ma: '2026-04-06T00:00:00Z' },
      { id: 12, name: 'Old PPF', cat: 'Retirement', val: 150000, ca: '', ma: '' }
    ] },
    { id: 'two', name: 'Second Client', active: false, items: [
      { id: 21, name: 'Bond', cat: 'Fixed income', val: 100000, ca: '2025-03-01T00:00:00Z', ma: '2025-03-03T00:00:00Z' }
    ] }
  ];

  const ctx = {
    innerWidth: 1280,
    Date: class extends Date { static now() { return Date.parse('2026-06-01T00:00:00Z'); } },
    document: {
      addEventListener(name, fn) {
        if (name === 'toggle') toggleListeners.push(fn);
        else listeners[name] = fn;
      },
      getElementById(id) {
        if (id === 'm') return { classList: { contains: c => c === 'vr-rmax' && maxActive } };
        if (id === 'ent-body') return entBody;
        return null;
      }
    },
    navigator: {},
    render() { renderCalls++; },
    gppHoldingList: () => clients,
    rptInfo: () => '<button class="rpi">i</button>',
    rptCsv: id => '<button id="' + id + '" class="vr-ib vr-ib-csv"></button>',
    esc: v => String(v || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])),
    f: v => '₹ ' + String(v),
    rf: v => String(v),
    fdd: v => v ? v.slice(0, 10) : '',
    ymdLoc: v => v ? v.slice(0, 10) : ''
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(entJs, ctx);

  // Desktop (> 1040px): single-line .mp-ctrl-bar, table only, row selection attributes, no ₹
  const deskHtml = ctx.window.repEnt();
  assert.ok(deskHtml.includes('class="card mp-card vr-entpg"'), 'Entry Register uses .card.mp-card shell');
  assert.ok(deskHtml.includes('class="mp-ctrl-bar ent-ctrl-bar"'), 'Entry Register consolidates filters and sort into .mp-ctrl-bar');
  assert.strictEqual((deskHtml.match(/class="tb"/g) || []).length, 1, 'Entry Register uses one consolidated toolbar wrapper instead of two stacked bars');
  assert.ok(!deskHtml.includes('₹'), 'Entry Register markup keeps currency symbol omitted');
  assert.ok(deskHtml.includes('<table class="rt ent-t"') && !deskHtml.includes('<div class="ent-cards">'),
    'Desktop (> 1040px) renders Entry Register table only and skips mobile cards');
  assert.ok(deskHtml.includes('data-r="one|11"') && deskHtml.includes('tabindex="0"') && deskHtml.includes('aria-selected="false"'),
    'Entry Register table rows support click and keyboard selection highlight');

  // Surgical in-place updates on filter/sort changes avoid full render()
  listeners.change({ target: { id: 'entr', value: 'unset' } });
  assert.strictEqual(renderCalls, 0, 'Range filter updates #ent-body surgically without calling render()');
  assert.ok(entBody.innerHTML.includes('Old PPF') && !entBody.innerHTML.includes('Equity Fund'), 'Unset filter updates table body accurately');

  listeners.change({ target: { id: 'entr', value: 'all' } });
  listeners.change({ target: { id: 'entc', value: 'two' } });
  assert.strictEqual(renderCalls, 0, 'Client filter updates #ent-body surgically without calling render()');
  assert.ok(entBody.innerHTML.includes('Bond') && !entBody.innerHTML.includes('Equity Fund'), 'Client filter updates table body accurately');

  listeners.change({ target: { id: 'entc', value: '' } });

  // Mobile/tablet (<= 1040px): lazy cards only + stateless toggle hydration
  ctx.innerWidth = 420;
  const mobHtml = ctx.window.repEnt();
  assert.ok(!mobHtml.includes('<table class="rt ent-t"') && mobHtml.includes('<div class="ent-cards">') && mobHtml.includes('data-lazy-kv="ent"'),
    'Mobile/tablet (<= 1040px) renders lazy .ent-cards only and skips desktop table');

  const dlEl = { dataset: { lazyKv: 'ent' }, innerHTML: '' };
  const detailsEl = {
    tagName: 'DETAILS',
    open: true,
    getAttribute: a => (a === 'data-r' ? 'one|11' : null),
    classList: { contains: c => c === 'vr-scd' },
    querySelector: sel => (sel === 'dl[data-lazy-kv="ent"]' ? dlEl : null)
  };
  toggleListeners.forEach(fn => fn({ target: detailsEl }));
  assert.ok(dlEl.innerHTML.includes('<dt>Client</dt><dd>Current Client</dd>') && dlEl.innerHTML.includes('<dt>Category</dt><dd>Equity</dd>') && !dlEl.dataset.lazyKv,
    'Opening a mobile Entry Register card lazily hydrates its details and clears data-lazy-kv');

  // Maximized mode on mobile restores table view
  maxActive = true;
  const maxHtml = ctx.window.repEnt();
  assert.ok(maxHtml.includes('<table class="rt ent-t"') && !maxHtml.includes('<div class="ent-cards">'),
    'Maximized 1-page view forces table rendering for Entry Register on narrow viewports');

  assert.ok(maxJs.includes('entHydratePart'), 'report-maximize.js hydrates Entry Register on Maximize/Restore toggle');
  assert.ok(css.includes('.mp-card.vr-entpg .ent-ctrl-bar') && css.includes('.vr-entpg .ent-cards'),
    'financial-statement.css styles Entry Register single-line control bar and <= 1040px cards');
});

test('Value on Date follows Monthly Portfolio Projection guidelines without regressions', () => {
  const vm = require('vm');
  const vodJs = fs.readFileSync(path.join(ROOT, 'modules/value-on-date/value-on-date.js'), 'utf8');
  const selJs = fs.readFileSync(path.join(ROOT, 'modules/reports/report-selection.js'), 'utf8');
  const rcJs = fs.readFileSync(path.join(ROOT, 'modules/report-columns/report-columns.js'), 'utf8');
  const listeners = {};
  const toggleListeners = [];
  let maxActive = false;
  let monthDataCalls = 0;
  let vodBody = { innerHTML: '', querySelectorAll: () => [], querySelector: () => null };

  const planState = {
    start: 2026,
    end: 2027,
    ret: 60,
    grat: { rem: 0 },
    members: [{ age: 40 }],
    assets: [
      { id: 1, name: 'Index Fund', cat: 'Equity', ca: '2026-04-01T00:00:00Z', ret: 0.1 },
      { id: 2, name: 'PPF Account', cat: 'Retirement', ca: '2026-04-01T00:00:00Z', ret: 0.07 }
    ]
  };
  const rows = [
    { calYear: 2026, calMonth: 4, label: 'Apr 2026', v: [100000, 50000], ad: [0, 0] },
    { calYear: 2026, calMonth: 5, label: 'May 2026', v: [101000, 50300], ad: [0, 0] }
  ];
  const policy = { hasPayouts: () => false, receivedByDate: () => 0 };
  const ctx = {
    innerWidth: 1280,
    S: { polGp: true, assets: planState.assets, gpp: { active: 'alice', profiles: { alice: { name: 'Alice', d: planState } } } },
    UI: { tab: 'Reports', rv: 'vdate', rsel: null },
    VRPolicy: policy,
    document: {
      addEventListener(name, fn) {
        if (name === 'toggle') toggleListeners.push(fn);
        else listeners[name] = fn;
      },
      getElementById(id) {
        if (id === 'm') return { classList: { contains: c => c === 'vr-rmax' && maxActive } };
        if (id === 'vod-body') return vodBody;
        return null;
      }
    },
    sessionStorage: { getItem() { return '2026-04-01'; }, setItem() {} },
    gppClientList() {},
    gppSync() {},
    gppClientSelectHTML: () => '<div class="vr-rpt-client"><select class="vr-rpt-client-sel"></select></div>',
    monthData() { monthDataCalls++; return { rows, D: {} }; },
    repSel: () => ({ all: true, none: false, idx: [0, 1] }),
    repNone: () => '<div class="em">None</div>',
    rsDrops: () => '<div class="msds">DROPS</div>',
    rptInfo: () => '<button class="rpi">i</button>',
    rptCsv: id => '<button id="' + id + '" class="vr-ib vr-ib-csv"></button>',
    ymdLoc: v => String(v || '').slice(0, 10),
    fdd: v => String(v || '').slice(0, 10),
    rf: v => '₹ ' + String(Math.round(v)),
    setTimeout() {},
    Date,
    Math,
    JSON,
    isFinite
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(vodJs, ctx);

  // Desktop (> 1040px): .card.mp-card.vod-page, inline client selector (no vod-client), unified .vod-ctrl-bar, literal <div id="rr">
  const deskHtml = ctx.window.repValueOnDate();
  assert.ok(deskHtml.includes('class="card mp-card vod-page"'), 'Value on Date uses .card.mp-card shell');
  assert.ok(deskHtml.includes('class="vr-rpt-client"') && !deskHtml.includes('vod-client'), 'Value on Date uses inline report client selector without vod-client');
  assert.ok(deskHtml.includes('class="mp-ctrl-bar vod-ctrl-bar"') && deskHtml.includes('id="vod-s"') && deskHtml.includes('id="vod-d"'),
    'Value on Date consolidates shared filters, search, sort-by, and sort direction inside .mp-ctrl-bar');
  assert.ok(deskHtml.includes('<div id="rr"><div id="vod-body">'), 'Value on Date preserves literal #rr report-columns host');
  assert.ok(deskHtml.includes('<table class="rt vod-table"') && !deskHtml.includes('<div class="vod-cards">'),
    'Desktop (> 1040px) renders Value on Date table only and skips mobile cards');
  assert.ok(deskHtml.includes('data-r="1"') && deskHtml.includes('tabindex="0"') && deskHtml.includes('aria-selected="false"'),
    'Value on Date table rows support click and keyboard selection highlight');

  // Search keystrokes reuse cached compute result without re-running monthData()
  const callsAfterInitial = monthDataCalls;
  assert.strictEqual(callsAfterInitial, 1, 'Initial Value on Date render computes monthData() only once');
  listeners.input({ target: { id: 'vod-q', value: 'PPF' } });
  assert.ok(vodBody.innerHTML.includes('PPF Account') && !vodBody.innerHTML.includes('Index Fund'), 'Search filters holdings in place');
  assert.strictEqual(monthDataCalls, callsAfterInitial, 'Search keystrokes reuse cached projection without recomputing monthData()');
  listeners.input({ target: { id: 'vod-q', value: '' } });

  // Mobile/tablet (<= 1040px): lazy cards only + stateless toggle hydration
  ctx.innerWidth = 420;
  const mobHtml = ctx.window.repValueOnDate();
  assert.ok(!mobHtml.includes('<table class="rt vod-table"') && mobHtml.includes('<div class="vod-cards">') && mobHtml.includes('data-lazy-kv="vod"'),
    'Mobile/tablet (<= 1040px) renders lazy .vod-cards only and skips desktop table');

  const dlEl = { dataset: { lazyKv: 'vod' }, innerHTML: '' };
  const detailsEl = {
    tagName: 'DETAILS',
    open: true,
    getAttribute: a => (a === 'data-r' ? '1' : null),
    classList: { contains: c => c === 'vr-scd' },
    querySelector: sel => (sel === 'dl[data-lazy-kv="vod"]' ? dlEl : null)
  };
  toggleListeners.forEach(fn => fn({ target: detailsEl }));
  assert.ok(dlEl.innerHTML.includes('<dt>Category</dt><dd>Equity</dd>') && dlEl.innerHTML.includes('<dt>Share of total</dt><dd>66.67%</dd>') && !dlEl.dataset.lazyKv,
    'Opening a mobile Value on Date card lazily hydrates its breakdown and clears data-lazy-kv');

  // Maximized mode on mobile restores table view
  maxActive = true;
  const maxHtml = ctx.window.repValueOnDate();
  assert.ok(maxHtml.includes('<table class="rt vod-table"') && !maxHtml.includes('<div class="vod-cards">'),
    'Maximized 1-page view forces table rendering for Value on Date on narrow viewports');

  // Surgical filter & column update integration + Maximize hydration + CSS coverage
  assert.ok(selJs.includes("UI.rv==='vdate'") && selJs.includes('vrUpdateVodBody'),
    'report-selection.js routes Value on Date filters through surgical vrUpdateVodBody()');
  assert.ok(rcJs.includes("v==='vdate'"),
    'report-columns.js routes Value on Date column toggles through surgical vrUpdateReportFilters()');
  assert.ok(maxJs.includes('vodHydratePart'), 'report-maximize.js hydrates Value on Date on Maximize/Restore toggle');
  assert.ok(css.includes('.mp-card.vod-page .vod-ctrl-bar') && css.includes('.vod-page .vod-cards') && css.includes('.mp-card .vod-toolbar'),
    'financial-statement.css styles Value on Date control bar, <= 1040px cards, and print hiding');
});

test('Stress Test Scenarios & Engine notes follow Monthly Portfolio Projection guidelines without regressions', () => {
  const vm = require('vm');
  const fhEngJs = fs.readFileSync(path.join(ROOT, 'modules/retirement-planner/engine.js'), 'utf8');
  const engJs = fs.readFileSync(path.join(ROOT, 'modules/stress-test/engine.js'), 'utf8');
  const uiJs = fs.readFileSync(path.join(ROOT, 'modules/stress-test/ui.js'), 'utf8');
  const stCss = fs.readFileSync(path.join(ROOT, 'modules/stress-test/stress-test.css'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'modules/app-core/app.js'), 'utf8');

  let runCalls = 0;
  let copiedCsv = [];
  const hostListeners = {};
  let scenRR = { innerHTML: '' };
  let engRR = { innerHTML: '' };
  let scenCount = { textContent: '' };
  let engCount = { textContent: '' };
  let host = {
    innerHTML: '',
    firstChild: null,
    isConnected: true,
    addEventListener(name, fn) { hostListeners[name] = fn; },
    querySelector(sel) {
      if (sel === '#st-rr') return scenRR;
      if (sel === '#st-eng-rr') return engRR;
      if (sel === '[data-st-count]') return scenCount;
      if (sel === '[data-st-eng-count]') return engCount;
      return null;
    },
    querySelectorAll() { return []; }
  };

  const ctx = {
    console,
    Math,
    Date,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    RegExp,
    Error,
    JSON,
    Intl,
    isFinite,
    parseFloat,
    setTimeout(fn) { return 0; },
    clearTimeout() {},
    requestAnimationFrame() {},
    innerWidth: 1280,
    MutationObserver: class { observe() {} },
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    navigator: { clipboard: { writeText(txt) { copiedCsv.push(txt); return Promise.resolve(); } } },
    document: {
      documentElement: {},
      body: { classList: { add() {}, remove() {} } },
      getElementById() { return null; },
      querySelector() { return null; },
      addEventListener() {},
      removeEventListener() {}
    }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fhEngJs, ctx);
  vm.runInContext(engJs, ctx);
  const origRun = ctx.window.StressTest.run;
  ctx.window.StressTest.run = function () {
    runCalls++;
    return origRun.apply(this, arguments);
  };
  vm.runInContext(uiJs, ctx);

  const inp = Object.assign(ctx.window.FreedomHorizon.defaults(), {
    age: 50, children: 0, until: 80, corpus: 40000000, roi: 9, preOn: '0',
    houseFund: 0, buffer: 2000000, bufferRoi: 6, monthly: 150000,
    houseInflation: 6, reduceAge: 60, reducePercent: 0, incomeOn: '0', lumpCount: '0'
  });
  const provider = {
    clients: () => [{ id: 'c1', name: 'Test Client' }],
    activeId: () => 'c1',
    inputs: () => inp,
    settings: () => ctx.window.StressTest.defaultSettings(),
    saveSettings() {}
  };

  const api = ctx.window.StressTestUI.mount(host, provider);
  assert.strictEqual(runCalls, 1, 'Initial mount runs StressTestEngine.run() exactly once');

  // Desktop (> 768px): .card.mp-card, .rph2[data-rpx], single-line .mp-ctrl-bar.st-ctrl-bar, CSV/PDF/Max icon buttons, table only
  assert.ok(host.innerHTML.includes('class="card mp-card st-card st-scen-card"'), 'Scenarios uses .card.mp-card shell');
  assert.ok(host.innerHTML.includes('class="card mp-card st-card st-eng-card"'), 'Engine uses .card.mp-card shell');
  assert.ok(host.innerHTML.includes('class="card mp-card st-card st-notes-card"'), 'Notes uses .card.mp-card shell');
  assert.ok(host.innerHTML.includes('data-st-csv="scen"') && host.innerHTML.includes('data-st-csv="eng"'),
    'Both Scenarios and Engine headers include icon-only Copy as CSV buttons');
  assert.ok(host.innerHTML.includes('data-st-pdf="scen"') && host.innerHTML.includes('data-st-pdf="eng"'),
    'Both Scenarios and Engine headers include always-visible icon-only Export to PDF buttons');
  assert.ok(!host.innerHTML.includes('Export CSV'), 'Icon-only Copy as CSV button does not reintroduce removed Export CSV text');
  assert.strictEqual((host.innerHTML.match(/class="mp-ctrl-bar st-ctrl-bar"/g) || []).length, 2,
    'Both Scenarios and Engine consolidate filters, search, and sort into one .mp-ctrl-bar.st-ctrl-bar');
  assert.ok(host.innerHTML.includes('<table class="st-t st-ts') && host.innerHTML.includes('<table class="st-t st-te'),
    'Desktop (> 768px) renders Scenarios and Engine tables');
  assert.ok(!host.innerHTML.includes('<div class="st-mcards">'),
    'Desktop (> 768px) skips hidden mobile cards to halve initial DOM work');

  // Maximize/Restore & Search reuse cached simulation result without re-running StressTestEngine.run()
  api.toggleMax(true);
  api.toggleMax(false);
  api.toggleEngMax(true);
  api.toggleEngMax(false);
  assert.strictEqual(runCalls, 1, 'Maximize/Restore toggles reuse cached result without recomputing 14x70 simulation');

  hostListeners.input({ target: { id: 'st-rq', value: 'Base' } });
  assert.strictEqual(runCalls, 1, 'Scenarios search uses precomputed haystacks with zero engine recomputation');
  assert.ok(scenRR.innerHTML.includes('Base Case') && scenCount.textContent.startsWith('1 of 14'),
    'Scenarios search filters accurately using precomputed haystack');
  hostListeners.input({ target: { id: 'st-rq', value: '' } });

  hostListeners.input({ target: { id: 'st-eng-q', value: 'plan end' } });
  assert.strictEqual(runCalls, 1, 'Engine search uses precomputed haystacks with zero engine recomputation');
  assert.ok(engRR.innerHTML.includes('data-st-er="30"') && engCount.textContent.startsWith('1 of 70'),
    'Engine search finds plan end year accurately using precomputed haystack');
  hostListeners.input({ target: { id: 'st-eng-q', value: '' } });

  // Copy as CSV for both Scenarios and Engine
  const makeCsvBtn = mode => ({
    innerHTML: '',
    dataset: {},
    getAttribute: a => (a === 'data-st-csv' ? mode : null),
    closest: sel => (sel === '[data-st-csv]' ? makeCsvBtn(mode) : null)
  });
  hostListeners.click({ target: { closest: sel => (sel === '[data-st-csv]' ? makeCsvBtn('scen') : null) } });
  hostListeners.click({ target: { closest: sel => (sel === '[data-st-csv]' ? makeCsvBtn('eng') : null) } });
  assert.strictEqual(copiedCsv.length, 2, 'Clicking Copy as CSV copies CSV for Scenarios and Engine');
  assert.ok(copiedCsv[0].includes('Scenario') && copiedCsv[0].includes('Base Case'), 'Scenarios CSV includes headers and Base Case row');
  assert.ok(copiedCsv[1].includes('Year') && copiedCsv[1].includes('S1'), 'Engine CSV includes Year and scenario balance columns');

  // Mobile (<= 768px): lazy <details class="st-mcard vr-scd"> only + stateless toggle hydration
  ctx.innerWidth = 420;
  api.toggleMax(false);
  assert.ok(!host.innerHTML.includes('<table class="st-t') && host.innerHTML.includes('data-lazy-kv="st-scen"') && host.innerHTML.includes('data-lazy-kv="st-eng"'),
    'Mobile (<= 768px) renders lazy <details class="st-mcard vr-scd"> cards only and skips desktop tables');

  const scenKv = { childNodes: [], innerHTML: '', getAttribute: a => (a === 'data-lazy-kv' ? 'st-scen' : null) };
  hostListeners.toggle({
    target: {
      tagName: 'DETAILS',
      open: true,
      getAttribute: a => (a === 'data-st-r' ? '1' : null),
      querySelector: sel => (sel === '[data-lazy-kv]' ? scenKv : null)
    }
  });
  assert.ok(scenKv.innerHTML.includes('Runs out at age') && scenKv.innerHTML.includes('Investment return'),
    'Opening a mobile Scenarios card lazily hydrates its detail grid');

  const engKv = { childNodes: [], innerHTML: '', getAttribute: a => (a === 'data-lazy-kv' ? 'st-eng' : null) };
  hostListeners.toggle({
    target: {
      tagName: 'DETAILS',
      open: true,
      getAttribute: a => (a === 'data-st-er' ? '1' : null),
      querySelector: sel => (sel === '[data-lazy-kv]' ? engKv : null)
    }
  });
  assert.ok(engKv.innerHTML.includes('S1 · Base Case') && engKv.innerHTML.includes('Your age'),
    'Opening a mobile Engine card lazily hydrates its year breakdown');

  // Maximized mode on mobile restores table view
  api.toggleMax(true);
  assert.ok(host.innerHTML.includes('<table class="st-t st-ts'), 'Maximized Scenarios view forces table on narrow viewport');
  api.toggleMax(false);

  // CSS tokens, zero-pill, custom table colour sovereignty, and read-only control allowlist
  assert.ok(!/border-radius:\s*99px/.test(stCss), 'stress-test.css removes pill button radius on .msd-a');
  assert.ok(!/#0f172a/i.test(stCss), 'stress-test.css removes hardcoded hex shadow');
  assert.ok(stCss.includes('html:not([data-utcol="custom"])'), 'stress-test.css guards default table fills for custom Table Colour sovereignty');
  assert.ok(css.includes('.mp-card .st-ctrl-bar') && css.includes('.st-csv-btn') && css.includes('.st-mcards details.st-mcard.st-sel'),
    'financial-statement.css styles Stress Test control bar, CSV icon button, and selected mobile cards');
  assert.ok(appJs.includes('[data-st-csv]'), 'app.js allows read-only click on [data-st-csv]');
});

test('Policy Reports follow Monthly Portfolio Projection guidelines without regressions', () => {
  const vm = require('vm');
  const polUiJs = fs.readFileSync(path.join(ROOT, 'modules/policy/policy-ui.js'), 'utf8');
  const polFitCss = fs.readFileSync(path.join(ROOT, 'modules/policy/policy-fit.css'), 'utf8');
  const dragJs = fs.readFileSync(path.join(ROOT, 'modules/app-shell/input-drag-init.js'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'modules/app-core/app.js'), 'utf8');

  const listeners = { click: [], input: [], change: [], keydown: [], toggle: [] };
  let maxActive = false;
  let renderCalls = 0;
  let payoutMatrixCalls = 0;
  let byFyCalls = 0;
  let maturityCalls = 0;
  let lastCsv = null;

  const vpSortEl = { value: 'year' };
  const vpDirEl = { textContent: '▲' };
  const vpRfEl = { hidden: true, value: 'all' };
  const rowNodeA = {
    tagName: 'TR',
    _attrs: { 'data-r': '2026', 'aria-selected': 'false' },
    _cls: new Set(),
    getAttribute(a) { return this._attrs[a] || null; },
    setAttribute(a, v) { this._attrs[a] = String(v); },
    classList: { toggle(c, on) { if (on) rowNodeA._cls.add(c); else rowNodeA._cls.delete(c); } }
  };
  const vprEl = {
    innerHTML: '',
    querySelectorAll: () => [rowNodeA],
    querySelector: () => null
  };
  const vpPgEl = {
    innerHTML: '',
    classList: { toggle() {} },
    querySelector: () => null,
    getBoundingClientRect: () => ({ top: 0 }),
    style: { setProperty() {}, removeProperty() {} }
  };

  const policies = [
    {
      id: 'p1', name: 'Jeevan Anand', insurer: 'LIC', no: '1001', sa: 500000,
      amt: 25000, freq: 'yearly', start: '2026-06-01', yrs: 5, lump: 100000,
      prem: { amt: 15000, freq: 'yearly', start: '2020-06-01', yrs: 10 },
      paid: { '2020-06-01': 1 }
    },
    {
      id: 'p2', name: 'Wealth Shield', insurer: 'HDFC Life', no: '2002', sa: 1000000,
      amt: 0, freq: 'yearly', start: '2028-04-01', yrs: 5, lump: 300000,
      prem: { amt: 20000, freq: 'yearly', start: '2028-04-01', yrs: 5 },
      paid: {}
    }
  ];

  const VRPolicy = {
    MAX: 40,
    FREQ: [['yearly', 'Yearly'], ['monthly', 'Monthly']],
    FREQ_NAME: { yearly: 'Yearly', monthly: 'Monthly', single: 'Single premium' },
    STATUS: { paying: 'Paying premiums', payout: 'Paying out', upcoming: 'Upcoming', matured: 'Matured' },
    todayISO: () => '2026-06-15',
    pDate: d => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ''));
      return m ? { y: +m[1], mo: +m[2], d: +m[3] } : null;
    },
    fmtDate: d => String(d || ''),
    fyLabel: y => `FY ${y}-${String(y + 1).slice(-2)}`,
    clients: () => [{ id: 'c1', name: 'Asha', active: true, policies, share: {} }],
    activeClient: () => 'c1',
    list: () => policies,
    count: () => policies.length,
    summary: () => ({ payRegular: 125000, payLump: 400000, annualPremium: 35000, premPaid: 15000, premTotal: 250000, nextPayout: null, nextMaturity: null }),
    totals: x => ({ pay: (x.amt || 0) * (x.yrs || 1), lump: x.lump || 0, count: x.amt > 0 ? x.yrs : 0 }),
    premTotals: x => ({ total: x.prem ? x.prem.amt * x.prem.yrs : 0, paid: x.id === 'p1' ? 15000 : 0, remaining: 100000, overdue: 0, count: x.prem ? x.prem.yrs : 0 }),
    status: x => (x.id === 'p1' ? 'paying' : 'upcoming'),
    schedule: () => [],
    premSchedule: () => [],
    maturity: x => {
      maturityCalls++;
      return {
        date: x.id === 'p1' ? '2031-06-01' : '2033-04-01',
        amount: x.lump || 0,
        payouts: x.id === 'p1' ? 125000 : 0,
        benefit: (x.lump || 0) + (x.id === 'p1' ? 125000 : 0),
        hasPremium: true,
        premiums: 150000,
        net: (x.lump || 0) - 25000
      };
    },
    payoutMatrix: () => {
      payoutMatrixCalls++;
      return {
        names: ['Jeevan Anand'],
        rows: [
          { year: 2026, vals: { 'Jeevan Anand': 25000 }, total: 25000 },
          { year: 2027, vals: { 'Jeevan Anand': 25000 }, total: 25000 }
        ]
      };
    },
    byFinancialYear: () => {
      byFyCalls++;
      return [
        { fy: 2026, label: 'FY 2026-27', premDue: 15000, premPaid: 15000, payout: 25000, lump: 0, net: 10000 },
        { fy: 2027, label: 'FY 2027-28', premDue: 15000, premPaid: 0, payout: 25000, lump: 0, net: 10000 }
      ];
    },
    plannerClients: () => [],
    usedBy: () => false
  };

  let lastHtml = '';
  const ctx = {
    innerWidth: 1280,
    pageYOffset: 0,
    UI: { tab: 'Policies' },
    VRPolicy,
    document: {
      readyState: 'complete',
      addEventListener(name, fn) { if (listeners[name]) listeners[name].push(fn); },
      getElementById(id) {
        if (id === 'm') return { classList: { contains: c => c === 'vr-rmax' && maxActive } };
        if (id === 'vp-pg') return vpPgEl;
        if (id === 'vpr') return vprEl;
        if (id === 'vp-sort') return vpSortEl;
        if (id === 'vp-dir') return vpDirEl;
        if (id === 'vp-rf') return vpRfEl;
        return null;
      },
      querySelector: () => null,
      querySelectorAll: () => []
    },
    scrollTo() {},
    addEventListener() {},
    requestAnimationFrame() { return 0; },
    cancelAnimationFrame() {},
    render() { renderCalls++; vpPgEl.innerHTML = ctx.VRMODULES[0].page(); },
    esc: v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])),
    escn: v => String(v == null ? '' : v),
    f: v => '₹ ' + Math.round(v),
    rptInfo: (txt, lbl) => '<button type="button" class="rpi" aria-label="' + lbl + '">i</button>',
    rptCsv: (id, ex) => '<button type="button" id="' + id + '" class="vr-ib vr-ib-csv" ' + (ex || '') + '></button>',
    text: (title, content) => { lastCsv = { title, content }; },
    toast() {},
    setTab(t) { ctx.UI.tab = t; ctx.render(); }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(polUiJs, ctx);

  // 1. Desktop rendering across all 4 Policy Reports
  ctx.window.VRPolicyUI.open('rep', 'payout');
  assert.ok(vpPgEl.innerHTML.includes('class="card mp-card vp-card"'), 'Policy Payout Details uses .card.mp-card.vp-card shell');
  assert.ok(vpPgEl.innerHTML.includes('class="rph2 vp-h" data-rpx'), 'Policy report uses .rph2[data-rpx] statement header');
  assert.ok(vpPgEl.innerHTML.includes('class="mp-ctrl-bar vp-ctrl-bar"') && vpPgEl.innerHTML.includes('id="vp-rq"') && vpPgEl.innerHTML.includes('id="vp-sort"') && vpPgEl.innerHTML.includes('id="vp-dir"'),
    'Policy report consolidates search, status filter, sort dropdown, and direction button in .mp-ctrl-bar.vp-ctrl-bar');
  assert.ok(vpPgEl.innerHTML.includes('<select id="vp-rf" aria-label="Filter by status" hidden>'), 'Status filter #vp-rf stays hidden on Policy Payout Details');
  assert.ok(vpPgEl.innerHTML.includes('<table class="vp-t"') && vpPgEl.innerHTML.includes('data-vpsort="year"') && vpPgEl.innerHTML.includes('class="vr-tot t"') && vpPgEl.innerHTML.includes('title="'),
    'Payout report renders sortable table.vp-t, .vr-tot total row, and exact-rupee hover tooltips');
  assert.ok(vpPgEl.innerHTML.includes('data-r="2026"') && vpPgEl.innerHTML.includes('tabindex="0"') && vpPgEl.innerHTML.includes('aria-selected="false"') && !vpPgEl.innerHTML.includes('<div class="vp-cards">'),
    'Desktop (> 1040px) includes row selection attributes and skips mobile cards');

  // 2. Memoized dataset caching & surgical #vpr updates
  const renderBeforeSearch = renderCalls;
  const matrixCallsBefore = payoutMatrixCalls;
  listeners.input.forEach(fn => fn({ target: { id: 'vp-rq', value: '2027' } }));
  assert.strictEqual(renderCalls, renderBeforeSearch, 'Search keystroke updates #vpr in place without full render()');
  assert.strictEqual(payoutMatrixCalls, matrixCallsBefore, 'Search keystroke reuses memoized payoutMatrix dataset without recomputing');
  assert.ok(vprEl.innerHTML.includes('2027') && !vprEl.innerHTML.includes('data-r="2026"'), 'Search filters payout years accurately');

  listeners.input.forEach(fn => fn({ target: { id: 'vp-rq', value: '' } }));
  const makeClosableTarget = sel => ({
    dataset: sel === '[data-vpsort]' ? { vpsort: 'total' } : {},
    closest: q => (q === sel ? { dataset: sel === '[data-vpsort]' ? { vpsort: 'total' } : {} } : null)
  });
  listeners.click.forEach(fn => fn({ target: makeClosableTarget('[data-vpsort]') }));
  listeners.click.forEach(fn => fn({ target: makeClosableTarget('#vp-dir') }));
  assert.strictEqual(renderCalls, renderBeforeSearch, 'Header sort and direction toggle update #vpr without render()');
  assert.strictEqual(payoutMatrixCalls, matrixCallsBefore, 'Sorting reuses memoized payoutMatrix dataset');

  // Row selection highlight toggle
  const rowTarget = {
    closest: q => (q === '#vpr table.vp-t tbody tr[data-r]' ? rowNodeA : null)
  };
  listeners.click.forEach(fn => fn({ target: rowTarget }));
  assert.ok(rowNodeA._cls.has('sel') && rowNodeA._attrs['aria-selected'] === 'true', 'Clicking a report table row toggles .sel and aria-selected');

  // Other 3 reports: fy, mat, sum
  ctx.window.VRPolicyUI.open('rep', 'fy');
  assert.ok(vpPgEl.innerHTML.includes('Premiums &amp; Payouts by Year') && vpPgEl.innerHTML.includes('FY 2026-27') && vpPgEl.innerHTML.includes('class="rt-sub"'),
    'Premiums & Payouts by Year renders institutional header, .rt-sub net subtitle, and FY rows');

  ctx.window.VRPolicyUI.open('rep', 'mat');
  assert.ok(vpPgEl.innerHTML.includes('Maturity Report') && vpPgEl.innerHTML.includes('Jeevan Anand') && vpPgEl.innerHTML.includes('data-vpsort="benefit"'),
    'Maturity Report renders sortable benefit table');

  ctx.window.VRPolicyUI.open('rep', 'sum');
  assert.ok(vpPgEl.innerHTML.includes('Policy Summary') && !vpPgEl.innerHTML.includes('id="vp-rf" aria-label="Filter by status" hidden>'),
    'Policy Summary reveals #vp-rf status filter inside .vp-ctrl-bar');
  const renderBeforeFilter = renderCalls;
  listeners.change.forEach(fn => fn({ target: { id: 'vp-rf', value: 'paying' } }));
  assert.strictEqual(renderCalls, renderBeforeFilter, 'Status filter updates Policy Summary surgically without full render()');
  assert.ok(vprEl.innerHTML.includes('Jeevan Anand') && !vprEl.innerHTML.includes('Wealth Shield'), 'Status filter isolates Paying policies');

  // CSV export across Policy reports
  listeners.click.forEach(fn => fn({
    target: { closest: q => (q === '[data-vp],[data-vpp],[data-vpc]' ? { dataset: { vp: 'csv' }, closest: () => null } : null) }
  }));
  assert.ok(lastCsv && lastCsv.content.includes('Jeevan Anand'), 'Copy as CSV exports filtered Policy Summary rows');

  // 3. Mobile/tablet (<= 1040px): lazy cards only + stateless toggle hydration + Maximize restore
  ctx.innerWidth = 420;
  for (const m of ['payout', 'fy', 'mat', 'sum']) {
    ctx.window.VRPolicyUI.open('rep', m);
    assert.ok(!vpPgEl.innerHTML.includes('<table class="vp-t"') && vpPgEl.innerHTML.includes('<div class="vp-cards">') && vpPgEl.innerHTML.includes('data-lazy-kv="vp"') && vpPgEl.innerHTML.includes('vr-scd vp-total'),
      `Narrow viewport (<= 1040px) renders lazy .vr-scd cards + .vp-total and skips table for ${m}`);
  }

  ctx.window.VRPolicyUI.open('rep', 'sum');
  const dlEl = { dataset: { lazyKv: 'vp' }, innerHTML: '' };
  const detailsEl = {
    tagName: 'DETAILS',
    open: true,
    getAttribute: a => (a === 'data-r' ? 'p1' : null),
    classList: { contains: c => c === 'vr-scd' },
    querySelector: sel => (sel === 'dl[data-lazy-kv="vp"]' ? dlEl : null)
  };
  listeners.toggle.forEach(fn => fn({ target: detailsEl }));
  assert.ok(dlEl.innerHTML.includes('<dt>Insurer</dt><dd>LIC</dd>') && dlEl.innerHTML.includes('<dt>Total expected</dt>') && !dlEl.dataset.lazyKv,
    'Opening a mobile Policy report .vr-scd card lazily hydrates its details and clears data-lazy-kv');

  // Maximize mode on narrow viewport restores desktop table
  maxActive = true;
  ctx.window.VRPolicyUI.open('rep', 'payout');
  assert.ok(vpPgEl.innerHTML.includes('<table class="vp-t"') && !vpPgEl.innerHTML.includes('<div class="vp-cards">'),
    'Maximized 1-page view forces table rendering on narrow viewports');

  // Lazy hydration bridge vpHydratePart
  let hydratedTarget = '';
  const mockTw = {
    querySelector: () => null,
    insertAdjacentHTML(pos, htmlStr) { hydratedTarget = pos + ':' + htmlStr; }
  };
  vprEl.querySelector = sel => (sel === '.vp-tw' ? mockTw : null);
  ctx.window.vpHydratePart('rc');
  assert.ok(hydratedTarget.includes('<div class="vp-cards">'), 'vpHydratePart("rc") hydrates mobile cards when restoring from Maximize');
  hydratedTarget = '';
  ctx.window.vpHydratePart('table');
  assert.ok(hydratedTarget.includes('<table class="vp-t"'), 'vpHydratePart("table") hydrates desktop table when maximizing from mobile');

  // 4. CSS tokens, custom Table Colour sovereignty, and app integrations
  assert.ok(maxJs.includes('vpHydratePart'), 'report-maximize.js integrates vpHydratePart on Maximize/Restore');
  assert.ok(dragJs.includes('table.rt,table.vp-t'), 'input-drag-init.js extends drag-to-pan selection guard to table.vp-t');
  assert.ok(appJs.includes('[data-vpsort]') && appJs.includes('#vp-dir'), 'app.js allows read-only clicks on [data-vpsort] and #vp-dir');
  assert.ok(polFitCss.includes(':not([data-utcol="custom"])') && polFitCss.includes('.vp-ctrl-bar') && polFitCss.includes('tr.vr-tot'),
    'policy-fit.css guards custom Table Colour and styles .vp-ctrl-bar and .vr-tot');
  assert.ok(css.includes('.mp-card.vp-card .vp-ctrl-bar #vp-rq') && css.includes('.vp-cards .vr-scd.vp-total') && css.includes('#vpr .vp-cards'),
    'financial-statement.css styles Policy Reports control bar, cards, totals, and <= 1040px breakpoint');
});

console.log(`All ${passed} financial-statement report tests passed.`);


