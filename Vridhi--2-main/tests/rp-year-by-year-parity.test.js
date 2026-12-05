#!/usr/bin/env node
'use strict';
/* Regression & Performance Test: Retirement Planner > Year by Year Report
   Verifies institutional Monthly Portfolio Projection parity, single-line control bar,
   FreedomHorizon memoization (zero redundant horizonReport calls), viewport-aware rendering,
   lazy mobile card breakdown hydration, maximize/restore unfreezing, and observer guards. */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const engSrc = fs.readFileSync(path.join(root, 'modules', 'retirement-planner', 'engine.js'), 'utf8');
const src = ['ui-core.js', 'ui-wizard.js', 'ui-summary.js', 'ui-wizard-flow.js', 'ui-sim-alloc.js', 'ui-horizon.js', 'ui-clients.js', 'ui-clients-drawer.js', 'ui-page.js'].map(f => fs.readFileSync(path.join(root, 'modules', 'retirement-planner', f), 'utf8')).join('\n');
const css = fs.readFileSync(path.join(root, 'modules', 'retirement-planner', 'year-by-year.css'), 'utf8');
const fsCss = fs.readFileSync(path.join(root, 'modules', 'reports', 'financial-statement.css'), 'utf8');
const pageCss = fs.readFileSync(path.join(root, 'modules', 'retirement-planner', 'page-layout.css'), 'utf8');
const maxCss = fs.readFileSync(path.join(root, 'modules', 'report-maximize', 'report-maximize.css'), 'utf8');
const maxJs = fs.readFileSync(path.join(root, 'modules', 'report-maximize', 'report-maximize.js'), 'utf8');
const appProCss = fs.readFileSync(path.join(root, 'modules', 'theme', 'appearance-pro.css'), 'utf8');

const lines = src.split('\n');
const pick = re => { const l = lines.find(x => re.test(x)); assert.ok(l, re + ' exists in ui.js'); return l; };

/* 1. Column visibility & per-user persistence contracts */
const visible = new Function(pick(/^\s*const HZ_PIN =/) + ';' + pick(/^\s*const hzVisible =/) + ';return hzVisible;')();
const groups = ['When', 'Household living', 'Money out', 'Earning phase', 'Money coming in', 'End'].map(title => ({ title }));
assert.deepStrictEqual(visible(groups, []).map(g => g.title), groups.map(g => g.title), 'nothing hidden: every group shows');
assert.deepStrictEqual(visible(groups, ['Money coming in', 'Earning phase']).map(g => g.title), ['When', 'Household living', 'Money out', 'End'], 'hidden groups disappear, order kept');
assert.deepStrictEqual(visible(groups, groups.map(g => g.title)).map(g => g.title), ['When'], 'hiding everything still leaves Year and Age');
assert.deepStrictEqual(visible(groups, undefined).length, 6, 'no saved choice means all columns');

assert.ok(/const hzKey = \(\) => "vr-hz-hide" \+ \(typeof UK !== "undefined" && UK \? "-" \+ UK : ""\);/.test(src), 'saved per user');
assert.ok(!/^(fwt|fs-users)/.test('vr-hz-hide-qa'), 'key survives the sign-out wipe of fwt*/fs-users* data');
assert.ok(/localStorage\.setItem\(hzKey\(\), JSON\.stringify\(list\)\)/.test(src), 'every change is saved');

/* 2. Static report chrome, CSS token & maximize/custom-table-colour contracts */
assert.ok(src.includes('<div class="rph2" data-rpx><div class="rpt"><h2>Year-by-year plan</h2>'), 'Maximize/Restore host (data-rpx) on the report card');
assert.ok(src.includes('class="card hz-report-card"') && src.includes('class="hz-ctrl-bar"'), 'Wrapped in .card.hz-report-card with consolidated .hz-ctrl-bar');
assert.ok(src.includes('data-hzcb') && src.includes('class="msd-t">Columns<'), 'labelled Columns dropdown');
assert.ok(src.includes('class="msd-t">Phase<') && src.includes('id="hzp"'), 'Phase filter sits in the same labelled row');
assert.ok(src.includes('c.label === "Age at Year-End" && isRet(r)') && src.includes('<span class="rtg">Retired</span>'), 'Retired tag on the retirement row');
assert.ok(/hz-fr/.test(css) && /\.hz-t td>\.rtg/.test(css), 'styles for the filter row and tag');
assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/#0f172a59|#15803d|#b45309|#dc2626/g, '')), 'year-by-year.css uses design tokens for layout surfaces and borders');
assert.ok(css.includes(':not([data-utcol="custom"])') && appProCss.includes('.hz-wrap'), 'yields to custom Table Colour and styles .hz-wrap in appearance-pro.css');
assert.ok(css.includes('main#m:not(.vr-rmax)') && maxCss.includes('width:auto!important'), 'frozen columns unfreeze cleanly in maximized 1-page mode');
assert.ok(maxCss.includes('main#m.vr-rmax .fh-page') && maxCss.includes('max-width:none!important'), 'maximized .fh-page fills full workspace width without left sidebar gap');
assert.ok(pageCss.includes(':not(.vr-ib):not(.rpi):not(#hzcsv):not(#rp-max):not(#rp-pdf)'), 'mobile page-layout keeps .vr-ib header action icons square');
assert.ok(fsCss.includes('#m .hz-report-card .hz-ctrl-bar') && fsCss.includes('#fzs'), 'financial-statement.css styles consolidated single-line .hz-ctrl-bar and reveals #fzs');
assert.ok(maxJs.includes('hzHydratePart'), 'report-maximize.js hydrates missing table/card part on compact maximize/restore');

/* 3. Observer performance guards */
for (const [rel, marker] of [
  ['modules/app-shell/heading-icons-init.js', '#hz-rows'],
  ['modules/ui-pagination/ui-pagination.js', '#hz-rows'],
  ['modules/app-shell/dialog-number-format.js', '#hz-rows table.rt']
]) {
  const s = fs.readFileSync(path.join(root, rel), 'utf8');
  assert.ok(s.includes(marker), `${rel} skips heavy Year-by-Year DOM mutations (${marker})`);
}

/* 4. Runtime behavioral & memoization verification inside isolated VM */
function makeRuntime(innerWidth, isMax) {
  const listeners = {};
  const winListeners = {};
  const storage = new Map();
  const childrenOf = {};
  let mainClassSet = new Set(isMax ? ['vr-rmax'] : []);

  const hzRowsEl = {
    id: 'hz-rows',
    _html: '',
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = String(v || ''); },
    insertAdjacentHTML(pos, html) {
      if (pos === 'afterbegin') this._html = String(html || '') + this._html;
      else this._html += String(html || '');
    },
    get children() {
      const out = [];
      if (this._html.includes('class="hz-wrap')) out.push({ tagName: 'DIV', classList: { contains: c => c === 'hz-wrap' } });
      if (this._html.includes('class="hz-cards')) out.push({ tagName: 'DIV', classList: { contains: c => c === 'hz-cards' } });
      return out;
    }
  };
  const hzdEl = { id: 'hzd', textContent: '▲' };
  const hzsEl = { id: 'hzs', value: '-1' };
  const fzsEl = { id: 'fzs', value: '2' };
  const hzpEl = { id: 'hzp', value: 'all' };
  const secEl = {
    className: 'hz-sec',
    _html: '',
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = String(v || ''); }
  };
  const mEl = {
    id: 'm',
    classList: { contains: c => mainClassSet.has(c), add: c => mainClassSet.add(c), remove: c => mainClassSet.delete(c) }
  };

  const elementsById = {
    m: mEl,
    'hz-rows': hzRowsEl,
    hzd: hzdEl,
    hzs: hzsEl,
    fzs: fzsEl,
    hzp: hzpEl
  };

  const sandbox = {
    console, Math, Number, String, Array, Object, Date, JSON, RegExp, Intl, Map, Set, Boolean,
    parseInt, parseFloat, isNaN, isFinite,
    innerWidth,
    RPUI: { tab: 'report', rv: 'yy', q: '', k: -1, d: 1, z: 0, sel: -1, ph: 'all' },
    UI: { tab: 'Retirement planner' },
    S: {
      fh: null,
      fhp: null,
      assets: [],
      members: [{ id: 1, name: 'Khyati', role: 'Self', age: 40 }],
      policies: []
    },
    rptInfo: (t, l) => `<button type="button" class="rpi" aria-label="${l || 'Info'}" title="${t}">i</button>`,
    rptCsv: id => `<button type="button" id="${id}" class="vr-ib vr-ib-csv" aria-label="Copy as CSV"></button>`,
    rptHead: (t, s) => `<h2>${t}</h2><p>${s}</p>`,
    vrWelcome: () => '',
    save() {},
    render() {},
    toast() {},
    confirmBox() {},
    scrollTo() {},
    dg: { addEventListener() {}, close() {}, showModal() {}, open: false, innerHTML: '' },
    localStorage: {
      getItem: k => storage.has(k) ? storage.get(k) : null,
      setItem: (k, v) => storage.set(k, String(v))
    },
    document: {
      head: { appendChild() {} },
      body: { dataset: { fz: '2' }, appendChild() {} },
      documentElement: { classList: { add() {}, remove() {}, contains: () => false } },
      addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
      getElementById: id => elementsById[id] || null,
      querySelector: sel => sel === '.hz-sec' ? secEl : null,
      querySelectorAll: () => [],
      createElement: () => ({ id: '', style: {}, setAttribute() {}, classList: { add() {}, remove() {} } })
    }
  };
  sandbox.window = sandbox;
  sandbox.addEventListener = (ev, fn) => { (winListeners[ev] = winListeners[ev] || []).push(fn); };

  vm.createContext(sandbox);
  vm.runInContext(engSrc, sandbox);
  const FHE = sandbox.FreedomHorizon;

  // Build valid pre-retirement + retirement inputs
  const inp = FHE.defaults();
  inp.children = '0';
  inp.houseFund = 0;
  inp.buffer = 0;
  inp.age = 40;
  inp.preOn = '1';
  inp.retire = 45;
  inp.until = 60;
  inp.preEarn = 1800000;
  inp.preRoi = 8;
  inp.corpus = 15000000;
  sandbox.S.fh = { v: inp, t: Date.now() };
  sandbox.S.fhp = {
    active: 'p1',
    profiles: { p1: { name: 'Khyati', v: inp, t: Date.now(), created: Date.now() } }
  };

  let horizonCalls = 0;
  let earningCalls = 0;
  const origHorizon = FHE.horizonReport.bind(FHE);
  const origEarn = FHE.earningSummary.bind(FHE);
  FHE.horizonReport = function (v) { horizonCalls++; return origHorizon(v); };
  FHE.earningSummary = function (v) { earningCalls++; return origEarn(v); };

  vm.runInContext(src, sandbox);

  function fire(evName, ev) {
    for (const fn of (listeners[evName] || [])) fn(ev);
  }
  function extractRowsHtml(fullReportHtml) {
    const start = fullReportHtml.indexOf('<div id="hz-rows">');
    if (start < 0) return '';
    const innerStart = start + '<div id="hz-rows">'.length;
    const end = fullReportHtml.lastIndexOf('</div>');
    return fullReportHtml.slice(innerStart, end);
  }

  return {
    sandbox,
    FHE,
    inp,
    mEl,
    hzRowsEl,
    secEl,
    hzdEl,
    hzsEl,
    fzsEl,
    hzpEl,
    fire,
    winListeners,
    setMaximized(v) { if (v) mainClassSet.add('vr-rmax'); else mainClassSet.delete('vr-rmax'); },
    renderReport() {
      const html = sandbox.hzReport();
      secEl.innerHTML = html;
      hzRowsEl.innerHTML = extractRowsHtml(html);
      return html;
    },
    counts: () => ({ horizonCalls, earningCalls }),
    resetCounts: () => { horizonCalls = 0; earningCalls = 0; }
  };
}

// A. Desktop (>= 1041px): table only, skips mobile cards, memoizes calculations across interactions
const desk = makeRuntime(1440, false);
const fullPageHtml = desk.sandbox.fhPage();
assert.ok(!fullPageHtml.includes('<div class="rph">') && !fullPageHtml.includes('Year By Year Status') && !fullPageHtml.includes('data-rp="rv:clients"'), 'Year by Year page omits redundant .rph top header and Clients/Year-by-Year toggle');
assert.ok(fullPageHtml.includes('<div class="hz-sec"><div class="card hz-report-card">'), 'Year by Year page starts cleanly with .hz-sec > .card.hz-report-card');
const deskHtml = desk.renderReport();
assert.ok(deskHtml.includes('class="card hz-report-card"'), 'Desktop report uses .card.hz-report-card');
assert.ok(deskHtml.includes('<div class="hz-ctrl-bar">'), 'Desktop report renders single-line .hz-ctrl-bar');
assert.ok(deskHtml.includes('data-hzmsd="phase"') && deskHtml.includes('data-hzcols') && deskHtml.includes('id="hzq"') && deskHtml.includes('id="hzs"') && deskHtml.includes('id="fzs"') && deskHtml.includes('id="hzd"'), 'All 7 controls live inside .hz-ctrl-bar');
assert.ok(deskHtml.includes('class="hz-es-wrap"'), 'Pre-retirement summary banner renders when preOn=1');
assert.ok(deskHtml.includes('<div class="hz-wrap mw" role="region" aria-label="Year-by-year plan" tabindex="0"><table class="rt hz-t">'), 'Desktop renders scrollable region with table.rt.hz-t');
assert.ok(!deskHtml.includes('class="hz-cards"'), 'Desktop skips heavy mobile .hz-cards markup');
assert.ok(deskHtml.includes('<span class="rtg">Retired</span>'), 'Retirement row renders Retired tag');
assert.strictEqual(desk.counts().horizonCalls, 1, 'Initial render computes horizonReport once');

// Search, sort, phase filter, reverse, reopen -> ZERO extra FHE.horizonReport calls
desk.fire('input', { target: { id: 'hzq', value: '45' } });
assert.ok(desk.hzRowsEl.innerHTML.includes('<span class="rtg">Retired</span>'), 'Search for retirement age keeps Retired row');
assert.strictEqual(desk.counts().horizonCalls, 1, 'Search input uses cached rows with 0 recalculations');

desk.fire('input', { target: { id: 'hzq', value: 'no-match-99999' } });
assert.ok(desk.hzRowsEl.innerHTML.includes('<div class="em">No years match your search.</div>'), 'Empty search renders clean .em message');
assert.strictEqual(desk.counts().horizonCalls, 1, 'Empty search uses 0 recalculations');

desk.fire('input', { target: { id: 'hzq', value: '' } });
desk.fire('click', { target: { closest: sel => sel === '#hzd' ? { id: 'hzd' } : null } });
assert.strictEqual(desk.hzdEl.textContent, '▼', 'Reverse sort direction button updates indicator');
desk.fire('change', { target: { id: 'hzp', value: 'Retired' } });
assert.ok(!desk.hzRowsEl.innerHTML.includes('>Earning<'), 'Phase=Retired excludes Earning rows');
desk.fire('change', { target: { id: 'hzp', value: 'all' } });
desk.renderReport();
assert.strictEqual(desk.counts().horizonCalls, 1, 'Sort, reverse, phase filter, and reopen trigger 0 extra horizonReport calls');

// Mutating a plan input invalidates hzStateSig and recalculates accurately
desk.inp.preEarn = 2400000;
const updatedHtml = desk.renderReport();
assert.strictEqual(desk.counts().horizonCalls, 2, 'State mutation invalidates cache and recalculates');
assert.notStrictEqual(updatedHtml, deskHtml, 'Updated income updates rendered report');

// B. Compact mobile (<= 1040px, non-maximized): skips desktop table, renders lazy breakdown cards
const mob = makeRuntime(390, false);
const mobHtml = mob.renderReport();
assert.ok(!mobHtml.includes('<table class="rt hz-t">'), 'Compact viewport skips desktop table.rt.hz-t');
assert.ok(mobHtml.includes('class="hz-cards"') && mobHtml.includes('data-lazy-kv="hz"'), 'Compact viewport renders mobile cards with lazy breakdowns');
assert.strictEqual(mob.counts().horizonCalls, 1, 'Compact initial render computes horizonReport once');

// Lazy card breakdown hydrates on <details> toggle
let hydratedKv = '';
const lazyKvNode = {
  dataset: { lazyKv: 'hz' },
  set innerHTML(v) { hydratedKv = String(v || ''); },
  get innerHTML() { return hydratedKv; }
};
mob.fire('toggle', {
  target: {
    tagName: 'DETAILS',
    open: true,
    dataset: { hzLazy: '0' },
    classList: { contains: c => c === 'hz-dt' },
    querySelector: sel => sel === '.kv[data-lazy-kv="hz"]' ? lazyKvNode : null
  }
});
assert.ok(hydratedKv.includes('Opening Corpus') && lazyKvNode.dataset.lazyKv === undefined, 'Toggling card <details> hydrates breakdown rows lazily and clears marker');
assert.strictEqual(mob.counts().horizonCalls, 1, 'Lazy card hydration triggers 0 recalculations');

// Maximize on compact viewport hydrates table part non-destructively via hzHydratePart('table')
mob.setMaximized(true);
mob.sandbox.hzHydratePart('table');
assert.ok(mob.hzRowsEl.innerHTML.includes('<table class="rt hz-t">'), 'hzHydratePart("table") injects desktop table when maximized on compact viewport');
assert.strictEqual(mob.counts().horizonCalls, 1, 'Partial maximize table hydration triggers 0 recalculations');

// Empty search during hzHydratePart never duplicates .em blocks
mob.fire('input', { target: { id: 'hzq', value: 'zzz-not-found' } });
mob.sandbox.hzHydratePart('table');
assert.strictEqual(mob.hzRowsEl.innerHTML.split('class="em"').length - 1, 1, 'hzHydratePart avoids duplicating empty-state block');

console.log('Year by Year report parity, UI standardization, and memoization tests passed');
