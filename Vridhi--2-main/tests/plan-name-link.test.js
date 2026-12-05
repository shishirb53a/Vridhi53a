#!/usr/bin/env node
'use strict';

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const gppSource = fs.readFileSync(path.join(root, 'modules', 'goal-planner-clients', 'goal-planner-clients.js'), 'utf8');
const engineSource = fs.readFileSync(path.join(root, 'modules', 'retirement-planner', 'engine.js'), 'utf8');
const rpUiSource = ['ui-core.js', 'ui-wizard.js', 'ui-summary.js', 'ui-wizard-flow.js', 'ui-sim-alloc.js', 'ui-horizon.js', 'ui-clients.js', 'ui-clients-drawer.js', 'ui-page.js'].map(f => fs.readFileSync(path.join(root, 'modules', 'retirement-planner', f), 'utf8')).join('\n');
const goalTimelineCss = fs.readFileSync(path.join(root, 'modules', 'app-shell', 'goal-timeline.css'), 'utf8');

// 1. Verify CSS rules for .fhp-plan-link exist and preserve link aesthetics & accessibility
assert.ok(
  goalTimelineCss.includes('.fhp-card h3 .fhp-plan-link') &&
  goalTimelineCss.includes('background:transparent!important') &&
  goalTimelineCss.includes('text-decoration:underline'),
  'goal-timeline.css styles .fhp-plan-link as a clean interactive link inside card headings'
);

// 2. Test Goal Planner lazy Clients drawer plan-name link switching ("Shishir Major" -> "feasible")
(function testGoalPlannerLazyDrawerSwitch() {
  const keys = ['members', 'start', 'end', 'ret', 'retP', 'hor', 'goal', 'link', 'grat', 'assets', 'policies'];
  function snap(name, value, goal, emptyAssets) {
    return {
      members: [{ id: 1, name, role: 'Self', age: 45 }],
      start: 2026,
      end: 2049,
      ret: 58,
      retP: 58,
      hor: 6,
      goal,
      link: false,
      grat: { basic: 0, svc: 0, rem: 0, cap: 0 },
      assets: emptyAssets ? [] : [{ id: 1, name: 'Core Equity', cat: 'Equity', value, add: 0, ret: 0.1, type: 'fund' }],
      policies: []
    };
  }

  const shishir = snap('Shishir_Major', 5000000, 30000000, false);
  const feasible = snap('feasible', 9000000, 25000000, false);
  const emptyPlan = snap('NewEmpty', 0, 10000000, true);

  const state = Object.assign({}, shishir, {
    gpp: {
      active: 'shishir-major',
      profiles: {
        'shishir-major': { name: 'Shishir_Major', d: JSON.parse(JSON.stringify(shishir)), created: 1 },
        feasible: { name: 'feasible', d: JSON.parse(JSON.stringify(feasible)), created: 2 },
        newempty: { name: 'NewEmpty', d: JSON.parse(JSON.stringify(emptyPlan)), created: 3 }
      }
    }
  });

  const listeners = {};
  let portalEl = null;
  let overlayEl = null;
  const triggerEl = {
    id: 'gpp-sel',
    focused: false,
    attrs: {},
    focus() { this.focused = true; },
    setAttribute(k, v) { this.attrs[k] = String(v); }
  };
  const closeBtn = { focus() {} };
  let calcCalls = 0;
  let renderCalls = 0;
  let toastMsg = '';
  let currentUseDashMode = true;

  function syncOverlayFromHTML(html) {
    const isHidden = /<div class="gpp-overlay"[^>]*\bhidden\b/.test(html);
    overlayEl = {
      hidden: isHidden,
      classList: {
        _set: new Set(),
        toggle(c, on) { if (on) this._set.add(c); else this._set.delete(c); },
        remove(c) { this._set.delete(c); }
      },
      matches(sel) { return sel === '[data-gpp-overlay]'; }
    };
  }

  const dialog = {
    innerHTML: '', className: '', open: false,
    addEventListener() {},
    showModal() { this.open = true; },
    close() { this.open = false; }
  };

  const context = {
    window: null,
    S: state,
    UI: { tab: 'Dashboard', rv: 'year', q: '', cat: 'All', sel: null, rq: '', rsel: undefined, rcl: undefined },
    GPP_KEYS: keys,
    ROLES: ['Self', 'Spouse', 'Child', 'Parent', 'Other'],
    DEF() { return { start: 2026, end: 2049, ret: 58, retP: 58, hor: 6, goal: 50000000, members: [{ age: 40 }], assets: [] }; },
    MB(id, name, role, age) { return { id, name, role, age }; },
    save() { if (context.window.gppSync) context.window.gppSync(); },
    render() {
      renderCalls++;
      if (currentUseDashMode) context.gppDashClient();
      else context.gppBarHTML(true);
    },
    calc(plan) { calcCalls++; return { rows: [{ v: plan.assets.map(a => a.value) }] }; },
    ctx() {
      calcCalls++;
      return { r0: { tot: context.S.assets[0] ? context.S.assets[0].value : 0 }, rr: { tot: 30000000, year: 2044 }, G: context.S.goal, yr: 18, tm: 120 };
    },
    cr(v) { return '\u20b9 ' + v; },
    esc(v) { return String(v); },
    document: {
      addEventListener(name, cb) { listeners[name] = cb; },
      getElementById(id) {
        if (id === 'gpp-drawer-portal') return portalEl;
        if (id === 'gpp-drawer-overlay') return overlayEl;
        if (id === 'gpp-sel') return triggerEl;
        return null;
      },
      createElement(tag) {
        const el = { tagName: tag, id: '', _html: '' };
        Object.defineProperty(el, 'innerHTML', {
          get() { return this._html; },
          set(val) { this._html = val; syncOverlayFromHTML(val); }
        });
        return el;
      },
      body: {
        appendChild(el) { if (el.id === 'gpp-drawer-portal') portalEl = el; }
      },
      querySelector(sel) { return sel === '.gpp-close' ? closeBtn : null; },
      querySelectorAll() { return []; },
      activeElement: null
    },
    dg: dialog,
    toast(m) { toastMsg = m; },
    confirmBox() {},
    scrollTo() {},
    matchMedia() { return { matches: false }; },
    setTimeout(cb) { cb(); return 1; },
    clearTimeout() {},
    Date, JSON, Object, Array, String, Number, Math
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(gppSource, context);

  // Initial Dashboard render uses lazy portal (gppDashClient)
  const triggerHTML = context.gppDashClient();
  assert.ok(triggerHTML.includes('Shishir Major'), 'Active client trigger displays formatted Shishir Major');
  assert.strictEqual(portalEl.__gppLazy, true, 'Portal stays lazy before Clients page is opened');
  assert.strictEqual(calcCalls, 0, 'Lazy dashboard render avoids upfront calc() across all clients');

  // Open Client Page via trigger click
  listeners.click({
    target: { closest(sel) { return sel === '[data-gpp-drawer-trigger]' ? triggerEl : null; } }
  });
  assert.strictEqual(overlayEl.hidden, false, 'Clicking Client trigger opens Clients overlay');
  assert.ok(portalEl.innerHTML.includes('data-gpp="switch:feasible"'), 'Clients table renders Plan Name link for feasible');
  const calcAfterOpen = calcCalls;
  assert.ok(calcAfterOpen > 0, 'Opening drawer computes metrics for client rows');

  // Click Plan Name link "feasible"
  triggerEl.focused = false;
  listeners.click({
    target: { closest(sel) { return sel === '[data-gpp]' ? { dataset: { gpp: 'switch:feasible' } } : null; } }
  });
  assert.strictEqual(overlayEl.hidden, true, 'Clicking plan name link closes the Clients overlay on lazy Dashboard');
  assert.strictEqual(state.gpp.active, 'feasible', 'Active profile switches to feasible');
  assert.strictEqual(state.members[0].name, 'feasible', 'Plan member data switches to feasible');
  assert.strictEqual(state.goal, 25000000, 'Plan goal loads feasible configuration');
  assert.strictEqual(state.assets[0].value, 9000000, 'Plan holdings load feasible values');
  assert.strictEqual(triggerEl.attrs['aria-expanded'], 'false', 'Client trigger aria-expanded resets to false');
  assert.strictEqual(triggerEl.focused, true, 'Focus returns to client trigger after switch');
  assert.strictEqual(toastMsg, 'Switched to feasible', 'Toast confirms switch to feasible');
  assert.strictEqual(calcCalls, calcAfterOpen, 'Lazy switch does not trigger redundant O(N) calc() on dashboard');

  // Reopen drawer -> should rebuild lazily with feasible marked Active
  listeners.click({
    target: { closest(sel) { return sel === '[data-gpp-drawer-trigger]' ? triggerEl : null; } }
  });
  assert.strictEqual(overlayEl.hidden, false, 'Clients overlay reopens cleanly');
  assert.ok(
    portalEl.innerHTML.includes('data-gpp="switch:feasible"') &&
    portalEl.innerHTML.includes('<tr class="gpp-row is-active" data-gpp-card="feasible"'),
    'Reopened Clients table marks feasible as the active plan'
  );

  // Clicking the already-active plan name link still closes overlay and preserves client
  listeners.click({
    target: { closest(sel) { return sel === '[data-gpp]' ? { dataset: { gpp: 'switch:feasible' } } : null; } }
  });
  assert.strictEqual(overlayEl.hidden, true, 'Clicking active plan name link closes overlay');
  assert.strictEqual(state.gpp.active, 'feasible', 'Active client remains feasible');

  // Reopen and switch by clicking the table row [data-gpp-card] back to Shishir_Major
  listeners.click({
    target: { closest(sel) { return sel === '[data-gpp-drawer-trigger]' ? triggerEl : null; } }
  });
  listeners.click({
    target: { closest(sel) { return sel === '[data-gpp-card]' ? { dataset: { gppCard: 'shishir-major' } } : null; } }
  });
  assert.strictEqual(overlayEl.hidden, true, 'Clicking plan row closes Clients overlay');
  assert.strictEqual(state.gpp.active, 'shishir-major', 'Clicking plan row switches back to Shishir_Major');
  assert.strictEqual(toastMsg, 'Switched to Shishir Major', 'Toast shows displayName of Shishir_Major');

  // Switching to a 0-holding plan marks portal lazy so reopening refreshes active state
  listeners.click({
    target: { closest(sel) { return sel === '[data-gpp-drawer-trigger]' ? triggerEl : null; } }
  });
  currentUseDashMode = false;
  // Simulate gpEmpty() skipping gppBarHTML / gppDashClient on render
  context.render = function () { renderCalls++; };
  listeners.click({
    target: { closest(sel) { return sel === '[data-gpp]' ? { dataset: { gpp: 'switch:newempty' } } : null; } }
  });
  assert.strictEqual(overlayEl.hidden, true, 'Switching to empty plan closes overlay');
  assert.strictEqual(portalEl.__gppLazy, true, 'Portal is marked lazy when view has zero holdings');
})();

// 3. Test Retirement Planner Clients page ("Shishir Major" -> plan name link "feasible")
(function testRetirementPlannerClientsCardPlanLink() {
  const listeners = {};
  const fakeEl = () => ({ hidden: false, innerHTML: '', value: '', textContent: '', focus() {}, setAttribute() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, classList: { add() {}, remove() {}, toggle() {} } });
  const dialog = {
    innerHTML: '', className: '', open: false,
    addEventListener() {},
    showModal() { this.open = true; },
    close() { this.open = false; },
    querySelector() { return null; }
  };

  let savedCount = 0;
  let renderCount = 0;
  let scrolledTop = false;

  const context = {
    window: null,
    document: {
      addEventListener(name, cb) { (listeners[name] = listeners[name] || []).push(cb); },
      getElementById(id) { return id === 'dg' ? dialog : fakeEl(); },
      createElement() { return fakeEl(); },
      head: { appendChild() {} },
      body: { appendChild() {} },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      documentElement: { classList: { add() {}, remove() {} } }
    },
    UI: { tab: 'Retirement planner' },
    S: { fh: null, fhp: null, assets: [], members: [] },
    save() { savedCount++; },
    render() { renderCount++; },
    toast() {},
    confirmBox() {},
    scrollTo() { scrolledTop = true; },
    addEventListener() {},
    rptHead(t, s) { return `<h2>${t}</h2><p>${s || ''}</p>`; },
    vrWelcome() { return ''; },
    VRW_RET: {},
    dg: dialog,
    Date, JSON, Object, Array, String, Number, Math, Set, Map, RegExp, Error, console
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(engineSource, context);

  // Build valid retirement profiles: Shishir Major (active) & feasible (target)
  function buildPlan(overrides) {
    const v = {};
    for (const f of context.FreedomHorizon.FIELDS) v[f.id] = String(f.initial);
    Object.assign(v, overrides);
    const alloc = context.FreedomHorizon.defaultAllocation(Number(v.corpus), Number(v.children)) || {};
    for (const k of Object.keys(alloc)) if (!(k in overrides)) v[k] = String(alloc[k]);
    return v;
  }

  const shishirV = buildPlan({ age: '48', retire: '55', until: '80', corpus: '30000000', monthly: '112000', children: '0' });
  const feasibleV = buildPlan({ age: '42', retire: '58', until: '85', corpus: '45000000', monthly: '95000', children: '0' });

  context.S.fh = { v: Object.assign({}, shishirV), t: 1700000000000, rep: 0 };
  context.S.fhp = {
    active: 'shishir-major',
    profiles: {
      'shishir-major': { name: 'Shishir Major', v: shishirV, t: 1700000000000, rep: 0, created: 1 },
      feasible: { name: 'feasible', v: feasibleV, t: 1700000100000, rep: 1, created: 2 }
    }
  };

  vm.runInContext(rpUiSource, context);

  // Navigate to Retirement Planner -> Clients page
  context.RPUI.tab = 'report';
  context.RPUI.rv = 'clients';
  const clientsHtml = context.fhPage();

  assert.ok(
    clientsHtml.includes('class="fhp-plan-link"') &&
    clientsHtml.includes('data-fhp="switch:feasible"') &&
    clientsHtml.includes('>feasible</button>'),
    'Retirement Planner Clients page renders clickable plan-name link for "feasible"'
  );

  // Click the plan name link "feasible"
  for (const cb of (listeners.click || [])) {
    cb({
      target: {
        closest(sel) {
          if (sel === '[data-fhp]') return { dataset: { fhp: 'switch:feasible' } };
          return null;
        }
      }
    });
  }

  assert.strictEqual(context.S.fhp.active, 'feasible', 'Clicking plan name link activates "feasible"');
  assert.strictEqual(context.S.fh.v.age, '42', 'Loads feasible plan age configuration');
  assert.strictEqual(context.S.fh.v.retire, '58', 'Loads feasible retirement age assumption');
  assert.strictEqual(context.S.fh.v.corpus, '45000000', 'Loads feasible corpus data');
  assert.strictEqual(context.S.fh.v.monthly, '95000', 'Loads feasible monthly expenses');
  assert.strictEqual(context.RPUI.tab, 'status', 'Navigates to the Retirement Planner status/plan view');
  assert.ok(savedCount > 0 && renderCount > 0 && scrolledTop, 'Persists selection, rerenders view, and scrolls to top');

  const planHtml = context.fhPage();
  assert.ok(
    planHtml.includes('feasible') && planHtml.includes('Age 42') && planHtml.includes('retiring at 58'),
    'Landed plan view renders feasible client details and projections'
  );
})();

console.log('  ok   Plan name links open the selected client plan cleanly across both Client Page flows');
