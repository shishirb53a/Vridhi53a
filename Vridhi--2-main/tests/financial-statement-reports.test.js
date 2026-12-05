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
  const rpUiJs = fs.readFileSync(path.join(ROOT, 'modules', 'retirement-planner', 'ui.js'), 'utf8');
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

console.log(`All ${passed} financial-statement report tests passed.`);
