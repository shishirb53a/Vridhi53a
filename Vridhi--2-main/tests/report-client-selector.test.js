#!/usr/bin/env node
'use strict';
/* Regression tests: Inline client selection dropdown on Monthly Portfolio Projection
   (Goal Planner) and Year-by-year Plan (Retirement Planner). */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.join(__dirname, '..');
const appJs = fs.readFileSync(path.join(root, 'modules', 'app-core', 'app.js'), 'utf8');
const gppJs = fs.readFileSync(path.join(root, 'modules', 'goal-planner-clients', 'goal-planner-clients.js'), 'utf8');
const rpEngJs = fs.readFileSync(path.join(root, 'modules', 'retirement-planner', 'engine.js'), 'utf8');
const rpUiJs = ['ui-core.js', 'ui-wizard.js', 'ui-summary.js', 'ui-wizard-flow.js', 'ui-sim-alloc.js', 'ui-horizon.js', 'ui-clients.js', 'ui-clients-drawer.js', 'ui-page.js'].map(f => fs.readFileSync(path.join(root, 'modules', 'retirement-planner', f), 'utf8')).join('\n');
const maxJs = fs.readFileSync(path.join(root, 'modules', 'report-maximize', 'report-maximize.js'), 'utf8');
const fsCss = fs.readFileSync(path.join(root, 'modules', 'reports', 'financial-statement.css'), 'utf8');
const maxCss = fs.readFileSync(path.join(root, 'modules', 'report-maximize', 'report-maximize.css'), 'utf8');

/* ---------- 1. Static integration & security/style checks ---------- */
assert.ok(
  appJs.includes("${window.gppClientSelectHTML?window.gppClientSelectHTML():''}"),
  'app.js rep() renders Goal Planner client selector inside report header'
);
assert.ok(
  appJs.includes("'vr-rpt-gpp-client','vr-rpt-fhp-client'") &&
  appJs.includes('[data-gpp-report-client],[data-fhp-report-client]'),
  'app.js allowReadOnlyControl permits client switching on reports for read-only accounts'
);
assert.ok(
  maxJs.includes('#vr-rpt-gpp-client,#vr-rpt-fhp-client'),
  'report-maximize.js detectClient reads inline report client dropdown for PDF exports'
);
assert.ok(
  maxJs.includes('.vr-rpt-client'),
  'report-maximize.js MutationObserver ignores .vr-rpt-client mutations'
);
assert.ok(
  fsCss.includes('.vr-rpt-client') && fsCss.includes('select.vr-rpt-client-sel') && maxCss.includes('html body .vr-rpt-client'),
  'Responsive and print-hide styles exist for .vr-rpt-client'
);
const famJs = fs.readFileSync(path.join(root, 'modules', 'family-management', 'family-management.js'), 'utf8');
assert.ok(
  appJs.includes("const clientSel=(UI.tab==='Dashboard'||UI.tab==='Holdings')?(window.gppClientSelectHTML?gppClientSelectHTML():") &&
  appJs.includes('<div class="dz-hr">${window.gppClientSelectHTML?gppClientSelectHTML():') &&
  appJs.includes('const clientSel=window.gppClientSelectHTML?gppClientSelectHTML():') &&
  appJs.includes('<div class="hd-top-right"><span class="hd-kicker">PORTFOLIO <span aria-hidden="true">/</span> HOLDING DETAILS</span>${window.gppClientSelectHTML?gppClientSelectHTML():\'\'}</div>') &&
  appJs.includes('<div class="rph gp-family-head"><div><h1>Family Info</h1></div>${window.gppClientSelectHTML?gppClientSelectHTML():\'\'}</div>'),
  'app.js renders inline client dropdown across Dashboard (normal & empty), Holdings (table, empty & detail), and Family Info'
);
assert.ok(
  !famJs.includes('gppClientSelectHTML') && !famJs.includes('vr-rpt-gpp-client'),
  'family-management.js stays free of Goal Planner client selector so Settings > Family is unaffected'
);

/* ---------- 2. Goal Planner Monthly Projection client switching ---------- */
{
  const listeners = {};
  let saves = 0, renders = 0, clears = 0;
  const toasts = [];
  const portal = { id: 'gpp-drawer-portal', __gppLazy: false, innerHTML: '' };
  const doc = {
    body: { appendChild() {} },
    getElementById: id => (id === 'gpp-drawer-portal' ? portal : null),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); }
  };
  const S = {
    members: [{ id: 1, name: 'Deepak', role: 'Self', age: 42 }],
    start: 2026, end: 2049, ret: 57, retP: 57, hor: 6, goal: 50000000,
    link: false, grat: { basic: 0, svc: 0, rem: 0, cap: 0 }, policies: [],
    assets: [{ id: 1, name: 'Deepak Equity', cat: 'Equity', value: 12000000, add: 0, ret: 0.1, yrs: 6 }],
    gpp: {
      active: 'deepak',
      profiles: {
        deepak: {
          name: 'Deepak',
          created: 1,
          d: {
            members: [{ id: 1, name: 'Deepak', role: 'Self', age: 42 }],
            start: 2026, end: 2049, ret: 57, retP: 57, hor: 6, goal: 50000000,
            link: false, grat: { basic: 0, svc: 0, rem: 0, cap: 0 }, policies: [],
            assets: [{ id: 1, name: 'Deepak Equity', cat: 'Equity', value: 12000000, add: 0, ret: 0.1, yrs: 6 }]
          }
        },
        meera: {
          name: 'Meera',
          created: 2,
          d: {
            members: [{ id: 1, name: 'Meera', role: 'Self', age: 36 }],
            start: 2026, end: 2052, ret: 55, retP: 55, hor: 6, goal: 35000000,
            link: false, grat: { basic: 0, svc: 0, rem: 0, cap: 0 }, policies: [],
            assets: [{ id: 1, name: 'Meera Debt', cat: 'Fixed income', value: 6500000, add: 0, ret: 0.075, yrs: 6 }]
          }
        }
      }
    }
  };
  const UI = { tab: 'Reports', rv: 'month', q: '', cat: 'All', sel: null, rq: '' };
  const ctx = {
    window: {},
    document: doc,
    S,
    UI,
    GPP_KEYS: ['members', 'start', 'end', 'ret', 'retP', 'hor', 'goal', 'link', 'grat', 'assets', 'policies'],
    dg: { addEventListener() {}, showModal() {}, close() {} },
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    tr: s => s,
    save: () => { saves++; },
    render: () => { renders++; },
    toast: msg => { toasts.push(msg); },
    confirmBox: () => {},
    MB: (id, name, role, age) => ({ id, name, role, age }),
    DEF: () => ({ start: 2026, end: 2049, ret: 57, retP: 57, hor: 6, goal: 50000000, members: [{ age: 48 }] })
  };
  ctx.window = ctx;
  ctx.vrClearRrDomCache = () => { clears++; };
  vm.createContext(ctx);
  vm.runInContext(gppJs, ctx);

  const selHtml = ctx.gppClientSelectHTML();
  assert.ok(selHtml.includes('id="vr-rpt-gpp-client"'), 'Renders Goal Planner report client dropdown');
  assert.ok(selHtml.includes('<option value="deepak" selected>Deepak</option>'), 'Active client is selected');
  assert.ok(selHtml.includes('<option value="meera">Meera</option>'), 'Other clients are listed');
  assert.strictEqual(portal.__gppLazy, true, 'gppClientSelectHTML keeps drawer portal lazy (0 eager calc calls)');

  // Switch from deepak -> meera while on Reports > Monthly Projection
  const target = {
    value: 'meera',
    matches: sel => sel === '[data-gpp-report-client]'
  };
  listeners.change.forEach(fn => fn({ target }));

  assert.strictEqual(S.gpp.active, 'meera', 'Active Goal Planner client updated to meera');
  assert.strictEqual(S.assets[0].name, 'Meera Debt', 'Top-level S updated with new client holdings');
  assert.strictEqual(UI.tab, 'Reports', 'Stays on Reports tab');
  assert.strictEqual(UI.rv, 'month', 'Stays on Monthly Portfolio Projection view');
  assert.strictEqual(saves, 1, 'Calls save() exactly once (no duplicate API calls)');
  assert.strictEqual(renders, 1, 'Calls render() exactly once');
  assert.strictEqual(clears, 1, 'Clears stale report DOM cache once');
  assert.strictEqual(portal.__gppLazy, true, 'Marks client drawer lazy instead of eagerly rebuilding');
  assert.ok(toasts.some(t => t.includes('Meera')), 'Shows switch confirmation toast');

  // Switch while on Holdings detail view -> stays on Holdings and clears UI.hv / UI.hpMenu / UI.q
  UI.tab = 'Holdings';
  UI.hv = 1;
  UI.hpMenu = 1;
  UI.q = 'debt';
  listeners.change.forEach(fn => fn({ target: { value: 'deepak', matches: sel => sel === '[data-gpp-report-client]' } }));
  assert.strictEqual(S.gpp.active, 'deepak', 'Switched back to deepak from Holdings detail');
  assert.strictEqual(UI.tab, 'Holdings', 'Stays on Holdings tab');
  assert.strictEqual(UI.hv, null, 'Clears holding detail view id on client switch');
  assert.strictEqual(UI.hpMenu, null, 'Clears open holding action menu on client switch');
  assert.strictEqual(UI.q, '', 'Clears holdings search query on client switch');
  assert.strictEqual(saves, 2, 'Calls save() once for Holdings switch');
  assert.strictEqual(renders, 2, 'Calls render() once for Holdings switch');

  // Switch while on Family Info -> stays on Family and resets UI.fq / UI.frl
  UI.tab = 'Family';
  UI.fq = 'son';
  UI.frl = 'Child';
  listeners.change.forEach(fn => fn({ target: { value: 'meera', matches: sel => sel === '[data-gpp-report-client]' } }));
  assert.strictEqual(S.gpp.active, 'meera', 'Switched to meera from Family Info');
  assert.strictEqual(UI.tab, 'Family', 'Stays on Family tab');
  assert.strictEqual(UI.fq, '', 'Resets Family search query on client switch');
  assert.strictEqual(UI.frl, 'All', 'Resets Family relationship filter on client switch');
  assert.strictEqual(saves, 3, 'Calls save() once for Family Info switch');
  assert.strictEqual(renders, 3, 'Calls render() once for Family Info switch');

  // Re-selecting already-active client must be a complete no-op
  UI.tab = 'Dashboard';
  listeners.change.forEach(fn => fn({ target: { value: 'meera', matches: sel => sel === '[data-gpp-report-client]' } }));
  assert.strictEqual(saves, 3, 'Re-selecting active client does not call save()');
  assert.strictEqual(renders, 3, 'Re-selecting active client does not call render()');

  // Read-only viewer can switch clients on Dashboard without triggering save()
  ctx.VR_PROD = true;
  ctx.VRSB = {};
  ctx.VR_ACCESS = { permissions: ['read_data'] };
  ctx.__vrReportCalcCache = { stale: true };
  listeners.change.forEach(fn => fn({ target: { value: 'deepak', matches: sel => sel === '[data-gpp-report-client]' } }));
  assert.strictEqual(S.gpp.active, 'deepak', 'Read-only viewer switches active client in memory');
  assert.strictEqual(UI.tab, 'Dashboard', 'Stays on Dashboard tab');
  assert.strictEqual(saves, 3, 'Read-only viewer does not call save()');
  assert.strictEqual(renders, 4, 'Read-only viewer re-renders Dashboard with selected client');
  assert.strictEqual(ctx.__vrReportCalcCache, null, 'Read-only switch clears calculation cache');
}

/* ---------- 3. Retirement Planner Year-by-year client switching ---------- */
{
  const listeners = {};
  let saves = 0, renders = 0;
  const toasts = [];
  const fhpEl = { hidden: false, innerHTML: '' };
  let hasInlineReportClient = true;
  const portal = { id: 'fhp-drawer-portal', __fhpLazy: false, innerHTML: '' };
  const doc = {
    body: { dataset: {}, appendChild() {} },
    documentElement: { classList: { add() {}, remove() {} } },
    head: { appendChild() {} },
    createElement: () => ({ id: '', setAttribute() {}, style: {} }),
    getElementById: id => (id === 'fhp' ? fhpEl : id === 'fhp-drawer-portal' ? portal : null),
    querySelector: sel => (sel === '#m .vr-rpt-client' ? (hasInlineReportClient ? {} : null) : null),
    querySelectorAll: () => [],
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); }
  };

  // Build two complete retirement plans using the real Retirement Planner engine
  const engCtx = { window: {} };
  engCtx.window = engCtx;
  vm.createContext(engCtx);
  vm.runInContext(rpEngJs, engCtx);
  const FHE = engCtx.FreedomHorizon;

  const mkPlan = overrides => {
    const v = {};
    for (const f of FHE.FIELDS) v[f.id] = String(f.initial);
    Object.assign(v, Object.fromEntries(Object.entries(overrides).map(([k, val]) => [k, String(val)])));
    const a = FHE.defaultAllocation(Number(v.corpus), Number(v.children)) || {};
    for (const k of Object.keys(a)) if (!(k in overrides)) v[k] = String(a[k]);
    assert.strictEqual(FHE.validateAll(v).length, 0, 'Test retirement plan is valid');
    return v;
  };

  const vAlpha = mkPlan({ age: 48, retire: 55, until: 74, corpus: 30000000, monthly: 112000, preEarn: 2000000, children: 0 });
  const vBeta = mkPlan({ age: 40, retire: 58, until: 85, corpus: 12000000, monthly: 75000, preEarn: 1600000, children: 0 });

  const S = {
    fh: { v: Object.assign({}, vAlpha), t: 100, rep: 0 },
    fhp: {
      active: 'alpha',
      profiles: {
        alpha: { name: 'Alpha', v: vAlpha, t: 100, rep: 0, created: 1 },
        beta: { name: 'Beta', v: vBeta, t: 200, rep: 0, created: 2 },
        empty: { name: 'Empty Plan', v: null, t: 0, rep: 0, created: 3 }
      }
    }
  };
  const UI = { tab: 'Retirement planner', rv: 'year' };
  const ctx = {
    window: {},
    document: doc,
    S,
    UI,
    GP: ['Dashboard', 'Holdings', 'Reports', 'Family'],
    FreedomHorizon: FHE,
    VRPolicy: { hasPayouts: () => false },
    dg: { open: false, className: '', innerHTML: '', addEventListener() {}, showModal() {}, close() {} },
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    tr: s => s,
    save: () => { saves++; },
    render: () => { renders++; },
    toast: msg => { toasts.push(msg); },
    confirmBox: () => {},
    rptInfo: () => '<button type="button" class="rpi">i</button>',
    rptCsv: id => `<button type="button" id="${id}" class="vr-ib vr-ib-csv"></button>`,
    vrWelcome: () => '<div class="vr-welcome">Start your retirement plan</div>',
    localStorage: { getItem: () => null, setItem() {} },
    addEventListener() {},
    scrollTo() {}
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(rpUiJs, ctx);

  // Navigate to Retirement Planner -> Year-by-year report
  ctx.RPUI.tab = 'report';
  ctx.RPUI.rv = 'yy';
  ctx.RPUI.sel = 3;

  const pageAlpha = ctx.fhPage();
  assert.ok(pageAlpha.includes('id="vr-rpt-fhp-client"'), 'Year-by-year renders inline client dropdown');
  assert.ok(pageAlpha.includes('<option value="alpha" selected>Alpha</option>'), 'Active Retirement client is selected');
  assert.ok(pageAlpha.includes('<option value="beta">Beta</option>'), 'Other Retirement clients are listed');
  assert.ok(!pageAlpha.includes('class="fhp fhp-m"'), 'Does not render duplicate mobile .fhp-m bar when inline report selector is present');

  // Verify fhpBar hides #fhp when #m .vr-rpt-client is mounted (no duplicate client dropdown)
  hasInlineReportClient = true;
  ctx.fhpBar();
  assert.strictEqual(fhpEl.hidden, true, 'Header #fhp is hidden while inline report client selector is mounted');

  // Switch client directly from Year-by-year dropdown: alpha -> beta
  listeners.change.forEach(fn => fn({ target: { value: 'beta', matches: sel => sel === '[data-fhp-report-client]' } }));

  assert.strictEqual(S.fhp.active, 'beta', 'Active Retirement client updated to beta');
  assert.strictEqual(S.fh.v.age, '40', 'S.fh updated to Beta plan data');
  assert.strictEqual(ctx.RPUI.tab, 'report', 'Stays on report tab (does NOT kick back to status)');
  assert.strictEqual(ctx.RPUI.rv, 'yy', 'Stays on Year-by-year view');
  assert.strictEqual(ctx.RPUI.sel, -1, 'Resets row selection index on client switch');
  assert.strictEqual(saves, 1, 'Calls save() exactly once');
  assert.strictEqual(renders, 1, 'Calls render() exactly once');
  assert.ok(toasts.some(t => t.includes('Beta')), 'Shows switch confirmation toast');

  const pageBeta = ctx.fhPage();
  assert.ok(pageBeta.includes('<option value="beta" selected>Beta</option>'), 'Updated report marks Beta as selected');
  assert.notStrictEqual(pageBeta, pageAlpha, 'Year-by-year table data refreshed for Beta');

  // Re-selecting already-active client is a no-op
  listeners.change.forEach(fn => fn({ target: { value: 'beta', matches: sel => sel === '[data-fhp-report-client]' } }));
  assert.strictEqual(saves, 1, 'Re-selecting active Retirement client does not call save()');
  assert.strictEqual(renders, 1, 'Re-selecting active Retirement client does not call render()');

  // Switching via drawer while on Year-by-year ALSO keeps user on Year-by-year
  const switchBtn = { dataset: { fhp: 'switch:alpha' }, closest: sel => (sel === '[data-fhp]' ? switchBtn : null) };
  listeners.click.forEach(fn => fn({ target: switchBtn }));
  assert.strictEqual(S.fhp.active, 'alpha', 'Drawer switch updates active client');
  assert.strictEqual(ctx.RPUI.tab, 'report', 'Drawer switch while on Year-by-year keeps report tab');
  assert.strictEqual(ctx.RPUI.rv, 'yy', 'Drawer switch while on Year-by-year keeps yy view');

  // Switching to a client with NO saved plan shows empty state + mobile switcher + allows header #fhp
  listeners.change.forEach(fn => fn({ target: { value: 'empty', matches: sel => sel === '[data-fhp-report-client]' } }));
  assert.strictEqual(S.fhp.active, 'empty', 'Switched to client without saved plan');
  assert.strictEqual(ctx.RPUI.tab, 'report', 'Stays on report tab');
  assert.strictEqual(ctx.RPUI.rv, 'yy', 'Stays on yy view');
  const pageEmpty = ctx.fhPage();
  assert.ok(pageEmpty.includes('No saved retirement plan yet'), 'Shows empty state when client has no saved plan');
  assert.ok(pageEmpty.includes('class="fhp fhp-m"'), 'Restores mobile .fhp-m bar on empty state so user can switch back');
  assert.ok(!pageEmpty.includes('id="vr-rpt-fhp-client"'), 'Empty state omits inline table selector');

  hasInlineReportClient = false;
  ctx.fhpBar();
  assert.strictEqual(fhpEl.hidden, false, 'Header #fhp becomes visible when empty state has no inline report selector');

  // --- Retirement Planner -> Planner screen (RPUI.tab === 'status') ---
  ctx.RPUI.tab = 'status';
  portal.__fhpLazy = false;
  const statusEmpty = ctx.fhPage();
  assert.ok(statusEmpty.includes('class="rp-ban-client"><div class="vr-rpt-client">'), 'Planner screen renders inline client dropdown in .rp-ban-client even for incomplete client');
  assert.ok(statusEmpty.includes('<option value="empty" selected>Empty Plan</option>'), 'Incomplete client is selected in Planner dropdown');
  assert.strictEqual(portal.__fhpLazy, true, 'fhpClientSelectHTML keeps #fhp-drawer-portal lazy on Planner render');

  hasInlineReportClient = true;
  ctx.fhpBar();
  assert.strictEqual(fhpEl.hidden, true, 'Header #fhp stays hidden on Planner screen (no duplicate client dropdown)');

  const savesBeforeStatus = saves, rendersBeforeStatus = renders;
  // Switch from incomplete client -> Alpha directly on Planner screen
  listeners.change.forEach(fn => fn({ target: { value: 'alpha', matches: sel => sel === '[data-fhp-report-client]' } }));
  assert.strictEqual(S.fhp.active, 'alpha', 'Switched to Alpha on Planner screen');
  assert.strictEqual(ctx.RPUI.tab, 'status', 'Stays on Planner screen (RPUI.tab === status)');
  assert.strictEqual(saves, savesBeforeStatus + 1, 'Calls save() once on Planner client switch');
  assert.strictEqual(renders, rendersBeforeStatus + 1, 'Calls render() once on Planner client switch');

  const statusAlpha = ctx.fhPage();
  assert.ok(statusAlpha.includes('<option value="alpha" selected>Alpha</option>'), 'Planner dropdown selects Alpha');
  assert.ok(statusAlpha.includes('Age 48') && statusAlpha.includes('retiring at 55'), 'Planner banner refreshes for Alpha');

  // No-op when selecting already active client on Planner screen
  listeners.change.forEach(fn => fn({ target: { value: 'alpha', matches: sel => sel === '[data-fhp-report-client]' } }));
  assert.strictEqual(saves, savesBeforeStatus + 1, 'No-op selection does not call save()');
  assert.strictEqual(renders, rendersBeforeStatus + 1, 'No-op selection does not call render()');

  // Read-only viewer switches Alpha -> Beta on Planner screen without calling save()
  ctx.VR_PROD = true;
  ctx.VRSB = {};
  ctx.VR_ACCESS = { permissions: ['read_data'] };
  ctx.__vrReportCalcCache = { stale: true };
  listeners.change.forEach(fn => fn({ target: { value: 'beta', matches: sel => sel === '[data-fhp-report-client]' } }));
  assert.strictEqual(S.fhp.active, 'beta', 'Read-only viewer switches to Beta on Planner screen');
  assert.strictEqual(ctx.RPUI.tab, 'status', 'Read-only switch stays on Planner screen');
  assert.strictEqual(saves, savesBeforeStatus + 1, 'Read-only switch does not call save()');
  assert.strictEqual(renders, rendersBeforeStatus + 2, 'Read-only switch re-renders Planner screen');
  assert.strictEqual(ctx.__vrReportCalcCache, null, 'Read-only switch clears calculation cache');
}

console.log('Inline client selector works across Goal Planner (Dashboard, Holdings, Family Info, Monthly Projection) and Retirement Planner (Planner, Year-by-year)');
