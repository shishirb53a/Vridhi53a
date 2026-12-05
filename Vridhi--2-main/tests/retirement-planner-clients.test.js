#!/usr/bin/env node
'use strict';

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const engineSource = fs.readFileSync(path.join(root, 'modules', 'retirement-planner', 'engine.js'), 'utf8');
const rpUiSource = ['ui-core.js', 'ui-wizard.js', 'ui-summary.js', 'ui-wizard-flow.js', 'ui-sim-alloc.js', 'ui-horizon.js', 'ui-clients.js', 'ui-clients-drawer.js', 'ui-page.js'].map(f => fs.readFileSync(path.join(root, 'modules', 'retirement-planner', f), 'utf8')).join('\n');
const compareCss = fs.readFileSync(path.join(root, 'modules', 'goal-planner-clients', 'client-compare.css'), 'utf8');
const plannerPageCss = fs.readFileSync(path.join(root, 'modules', 'retirement-planner', 'planner-page.css'), 'utf8');
const appearanceProCss = fs.readFileSync(path.join(root, 'modules', 'theme', 'appearance-pro.css'), 'utf8');
const baseCss = fs.readFileSync(path.join(root, 'modules', 'app-shell', 'base.css'), 'utf8');

// 1. CSS & responsive selector checks
assert.ok(
  compareCss.includes(':is(.gpp-drawer,.fhp-inline-clients)') &&
  compareCss.includes(':is(#gpp-drawer,.rp-clients-page) .gpp-head-icon svg') &&
  compareCss.includes('width:24px;height:24px') &&
  compareCss.includes('.fhp-plan-link') &&
  compareCss.includes('.fhp-drawer-footer-row'),
  'client-compare.css styles both drawer and inline Retirement Planner Clients views and constrains header SVGs cleanly'
);
assert.ok(
  plannerPageCss.includes('.fhp.fhp-m .fhp-client-trigger') &&
  plannerPageCss.includes('.rp-ban .rp-ban-client .fhp-client-trigger'),
  'planner-page.css sizes .fhp-client-trigger cleanly on mobile and desktop'
);
assert.ok(
  appearanceProCss.includes(':is(.gpp-drawer,.fhp-inline-clients) .gpp-table tr.gpp-row > td'),
  'appearance-pro.css preserves mobile card layout for inline Retirement Planner Clients table'
);
const swSource = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const gppJsSource = fs.readFileSync(path.join(root, 'modules', 'goal-planner-clients', 'goal-planner-clients.js'), 'utf8');
assert.ok(
  baseCss.includes('#fhp:not(:has(.gpp-client-trigger))'),
  'base.css still restricts mobile header client exposure exclusively to Goal Planner'
);
assert.ok(
  swSource.includes("const CACHE_NAME = 'vriddhi-shell-v2'") &&
  swSource.includes("url.pathname.endsWith('.css')") &&
  swSource.includes("url.pathname.endsWith('.js')") &&
  swSource.includes('networkFirst('),
  'sw.js uses network-first with cache fallback for local CSS/JS to prevent stale-asset split-brain rendering'
);
assert.ok(
  gppJsSource.includes('<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"'),
  'goal-planner-clients.js header SVG declares intrinsic width, height, fill, and stroke attributes'
);

// 2. Runtime behavior in isolated VM
function makeContext() {
  const listeners = {};
  const triggerEl = {
    id: 'fhp-sel',
    attrs: {},
    focused: false,
    focus() { this.focused = true; },
    setAttribute(k, v) { this.attrs[k] = String(v); }
  };
  const closeBtnEl = {
    focused: false,
    focus() { this.focused = true; },
    closest() { return null; }
  };
  const searchEl = {
    value: '',
    focused: false,
    focus() { this.focused = true; },
    matches(s) { return s === '[data-fhp-search]'; },
    closest(s) { return s === '#fhp-drawer-portal' ? portalEl : null; }
  };

  let portalEl = null;
  let overlayEl = null;
  let dialogDrawerEl = null;
  let rowEls = [];
  let detailEls = [];
  let noneEl = null;
  let kebabEl = null;
  let kebabSummaryEl = null;

  function parsePortalState(html) {
    const isHidden = /id="fhp-drawer-overlay"[^>]*\bhidden\b/.test(html);
    overlayEl = {
      id: 'fhp-drawer-overlay',
      hidden: isHidden,
      classList: {
        _set: new Set(),
        toggle(c, on) { if (on) this._set.add(c); else this._set.delete(c); },
        remove(c) { this._set.delete(c); }
      },
      matches(sel) { return sel === '[data-fhp-overlay]'; }
    };

    const rowMatches = Array.from(html.matchAll(/<tr class="gpp-row[^"]*" data-fhp-card="([^"]+)" data-fhp-card-name="([^"]*)"/g));
    rowEls = rowMatches.map(m => ({
      hidden: false,
      dataset: { fhpCard: m[1], fhpCardName: m[2] }
    }));

    const detMatches = Array.from(html.matchAll(/<tr class="gpp-detail-row" data-fhp-card-detail="([^"]+)"/g));
    detailEls = detMatches.map(m => ({
      hidden: false,
      dataset: { fhpCardDetail: m[1] }
    }));

    noneEl = { hidden: /data-fhp-none\s+hidden/.test(html) };
    kebabEl = null;
    kebabSummaryEl = null;

    dialogDrawerEl = {
      id: 'fhp-drawer',
      focused: false,
      focus() { this.focused = true; },
      querySelector(sel) {
        if (sel === '[data-fhp-search]') return html.includes('data-fhp-search') ? searchEl : null;
        if (sel === '[data-fhp-close]') return closeBtnEl;
        if (sel === 'details.fhp-kebab[open]') return kebabEl && kebabEl.open ? kebabEl : null;
        if (sel === '[data-fhp-none]') return noneEl;
        return null;
      },
      querySelectorAll(sel) {
        if (sel === 'button:not(:disabled),input:not(:disabled),summary') return [closeBtnEl, searchEl];
        return [];
      }
    };
  }

  function makeScopeHelpers(el, isPortal) {
    el.querySelector = function (sel) {
      if (sel === '[data-fhp-client-list]') return { scrollTop: 0 };
      if (sel === '[data-fhp-none]') return noneEl;
      if (sel && sel.startsWith('[data-fhp-card-detail="')) {
        const id = sel.slice('[data-fhp-card-detail="'.length, -2);
        return detailEls.find(d => d.dataset.fhpCardDetail === id) || null;
      }
      if (sel && sel.startsWith('[data-fhp-sel="')) {
        return { focus() {} };
      }
      if (sel === '[data-fhp-search]') return searchEl;
      if (sel === '[data-fhp-close]') return closeBtnEl;
      return null;
    };
    el.querySelectorAll = function (sel) {
      if (sel === '[data-fhp-card]') return rowEls;
      return [];
    };
    return el;
  }

  const headerBarEl = { hidden: true, innerHTML: '' };
  const inlineEl = makeScopeHelpers({ _html: '' }, false);
  Object.defineProperty(inlineEl, 'innerHTML', {
    get() { return this._html; },
    set(val) { this._html = val; parsePortalState(val); }
  });

  const dg = {
    innerHTML: '', className: '', open: false, _closeCbs: [],
    addEventListener(name, cb) { if (name === 'close') this._closeCbs.push(cb); },
    showModal() { this.open = true; },
    close() { this.open = false; this._closeCbs.forEach(cb => cb()); },
    querySelector() { return null; }
  };

  let inputElValue = '';
  const formEl = { id: 'fhp-f', dataset: { mode: 'add', id: '' } };
  const errEl = { textContent: '' };

  let toasts = [];
  let confirmCallback = null;
  let confirmMsg = '';
  let undoCallback = null;
  let saved = 0;
  let rendered = 0;
  let scrolled = 0;

  const context = {
    window: null,
    UI: { tab: 'Retirement planner' },
    S: { fh: null, fhp: null, assets: [], members: [{ id: 1, name: 'Shishir', role: 'Self', age: 48 }], policies: [] },
    save() { saved++; },
    render() {
      rendered++;
      context.fhPage();
      context.fhpBar();
    },
    toast(msg, undo) { toasts.push(msg); undoCallback = undo || null; },
    confirmBox(msg, cb) { confirmMsg = msg; confirmCallback = cb; },
    scrollTo() { scrolled++; },
    rptHead(t, s) { return `<h2>${t}</h2><p>${s || ''}</p>`; },
    rptInfo(t) { return `<button class="rpi" title="${t}">i</button>`; },
    vrWelcome() { return ''; },
    VRW_RET: {},
    dg,
    document: {
      activeElement: null,
      addEventListener(name, cb) { (listeners[name] = listeners[name] || []).push(cb); },
      getElementById(id) {
        if (id === 'fhp') return headerBarEl;
        if (id === 'fhp-drawer-portal') return portalEl;
        if (id === 'fhp-drawer-overlay') return overlayEl;
        if (id === 'fhp-drawer') return dialogDrawerEl;
        if (id === 'fhp-sel') return triggerEl;
        if (id === 'fhp-n') return { value: inputElValue, focus() {}, select() {} };
        if (id === 'fhp-e') return errEl;
        if (id === 'dg') return dg;
        return null;
      },
      createElement(tag) {
        const el = makeScopeHelpers({ tagName: tag, id: '', _html: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = String(v); } }, true);
        Object.defineProperty(el, 'innerHTML', {
          get() { return this._html; },
          set(val) { this._html = val; parsePortalState(val); }
        });
        return el;
      },
      head: { appendChild() {} },
      body: {
        appendChild(el) { if (el.id === 'fhp-drawer-portal') portalEl = el; }
      },
      querySelector(sel) {
        if (sel === '[data-fhp-drawer-trigger]') return triggerEl;
        if (sel === '[data-fhp-inline]') return inlineEl._html ? inlineEl : null;
        if (sel === 'details.fhp-kebab[open]') return kebabEl && kebabEl.open ? kebabEl : null;
        if (sel === '[data-fhp-none]') return noneEl;
        return null;
      },
      querySelectorAll(sel) {
        if (sel === '[data-fhp-drawer-trigger]') return [triggerEl];
        if (sel === '[data-fhp-card]') return rowEls;
        if (sel === 'details.fhp-kebab[open]') return kebabEl && kebabEl.open ? [kebabEl] : [];
        return [];
      },
      documentElement: { clientWidth: 1280, clientHeight: 800, classList: { add() {}, remove() {} } }
    },
    addEventListener() {},
    matchMedia() { return { matches: false }; },
    setTimeout(cb) { cb(); return 1; },
    clearTimeout() {},
    Date, JSON, Object, Array, String, Number, Math, Set, Map, RegExp, Error, console
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(engineSource, context);

  return {
    context, listeners, headerBarEl, triggerEl, closeBtnEl, searchEl, inlineEl, dg, errEl, formEl,
    get portal() { return portalEl; },
    get overlay() { return overlayEl; },
    get drawer() { return dialogDrawerEl; },
    get rows() { return rowEls; },
    get details() { return detailEls; },
    get none() { return noneEl; },
    get toasts() { return toasts; },
    get confirm() { return { msg: confirmMsg, run: () => confirmCallback && confirmCallback() }; },
    get undo() { return undoCallback; },
    get counts() { return { saved, rendered, scrolled }; },
    setKebabOpen(open) {
      kebabSummaryEl = { focused: false, focus() { this.focused = true; } };
      kebabEl = {
        open,
        removeAttribute(a) { if (a === 'open') this.open = false; },
        querySelector(sel) { return sel === 'summary' ? kebabSummaryEl : null; }
      };
      return { kebabEl, kebabSummaryEl };
    },
    setDialogInput(val, mode, id) {
      inputElValue = val;
      formEl.dataset.mode = mode || 'add';
      formEl.dataset.id = id || '';
    }
  };
}

function buildPlan(FHE, overrides) {
  const v = {};
  for (const f of FHE.FIELDS) v[f.id] = String(f.initial);
  Object.assign(v, overrides);
  const alloc = FHE.defaultAllocation(Number(v.corpus), Number(v.children)) || {};
  for (const k of Object.keys(alloc)) if (!(k in overrides)) v[k] = String(alloc[k]);
  return v;
}

function dispatch(listeners, type, evt) {
  for (const cb of (listeners[type] || [])) cb(evt);
}

(function runSuite() {
  const env = makeContext();
  const { context, listeners } = env;
  const FHE = context.FreedomHorizon;

  const shishirV = buildPlan(FHE, { age: '48', retire: '55', until: '80', corpus: '30000000', monthly: '112000', children: '0' });
  const feasibleV = buildPlan(FHE, { age: '42', retire: '58', until: '85', corpus: '55000000', monthly: '80000', children: '0' });
  const meeraV = buildPlan(FHE, { age: '40', retire: '55', until: '85', corpus: '12000000', monthly: '95000', children: '0' });

  context.S.fh = { v: Object.assign({}, shishirV), t: 1700000000000, rep: 0 };
  context.S.fhp = {
    active: 'shishir-major',
    profiles: {
      'shishir-major': { name: 'Shishir_Major', v: shishirV, t: 1700000000000, rep: 0, created: 1 },
      feasible: { name: 'feasible', v: feasibleV, t: 1700000100000, rep: 1, created: 2 },
      meera: { name: 'Meera', v: meeraV, t: 1700000200000, rep: 0, created: 3 },
      incomplete: { name: 'IncompleteClient', v: null, t: 0, rep: 0, created: 4 }
    }
  };

  let calcCount = 0;
  const origCalc = FHE.calculate;
  FHE.calculate = function () { calcCount++; return origCalc.apply(this, arguments); };

  vm.runInContext(rpUiSource, context);

  // A. Lazy portal check on normal plan Status render
  const statusHtml = context.fhPage();
  assert.ok(statusHtml.includes('data-fhp-report-client'), 'Banner renders inline client select dropdown');
  assert.ok(statusHtml.includes('id="vr-rpt-fhp-client"') && !statusHtml.includes('gpp-client-trigger'), 'Banner uses Retirement Planner inline client dropdown without .gpp-client-trigger');
  assert.ok(statusHtml.includes('Shishir Major'), 'Dropdown formats underscore client name nicely');
  assert.strictEqual(env.portal.__fhpLazy, true, 'Drawer portal stays lazy before first open');
  assert.strictEqual(calcCount, 1, 'Normal plan load calculates only the active client (never O(N) all clients)');

  // B. Open drawer lazily via trigger click
  dispatch(listeners, 'click', {
    target: { closest(sel) { return sel === '[data-fhp-drawer-trigger]' ? env.triggerEl : null; } }
  });
  assert.strictEqual(env.overlay.hidden, false, 'Clicking client trigger opens full-screen Clients overlay');
  assert.strictEqual(env.portal.__fhpLazy, false, 'Opening drawer hydrates the portal HTML');
  assert.strictEqual(env.triggerEl.attrs['aria-expanded'], 'true', 'Trigger sets aria-expanded="true"');
  assert.strictEqual(env.searchEl.focused, true, 'Search input receives focus on open');

  const drawerHtml = env.portal.innerHTML;
  assert.ok(
    drawerHtml.includes('data-fhp-table') &&
    drawerHtml.includes('Corpus Today') &&
    drawerHtml.includes('Needed Today') &&
    drawerHtml.includes('Funded') &&
    drawerHtml.includes('Lasts Until') &&
    drawerHtml.includes('Load 5 sample clients') &&
    drawerHtml.includes('Add person'),
    'Drawer renders Retirement Planner Clients table columns and footer actions'
  );
  assert.ok(
    drawerHtml.includes('class="fhp-plan-link"') &&
    drawerHtml.includes('data-fhp="switch:feasible"') &&
    drawerHtml.includes('>feasible</button>') &&
    drawerHtml.includes('\u2605 Best') &&
    drawerHtml.includes('Incomplete') &&
    drawerHtml.includes('Complete the plan to compare'),
    'Drawer marks Best plan, Active badge, clickable plan link, and disables compare for incomplete client'
  );
  assert.ok(
    drawerHtml.includes('data-fhp="del:shishir-major" disabled'),
    'Active client Delete button is disabled with accessible reason'
  );

  // C. Search filtering works without destroying input focus
  env.searchEl.value = 'feas';
  dispatch(listeners, 'input', { target: env.searchEl });
  const rFeas = env.rows.find(r => r.dataset.fhpCard === 'feasible');
  const rMeera = env.rows.find(r => r.dataset.fhpCard === 'meera');
  assert.strictEqual(rFeas.hidden, false, 'Matching client stays visible');
  assert.strictEqual(rMeera.hidden, true, 'Non-matching client is hidden');
  assert.strictEqual(env.none.hidden, true, 'Empty-search notice stays hidden when matches exist');

  env.searchEl.value = 'zzzzzz';
  dispatch(listeners, 'input', { target: env.searchEl });
  assert.strictEqual(env.none.hidden, false, 'Empty-search notice appears when 0 clients match');
  env.searchEl.value = '';
  dispatch(listeners, 'input', { target: env.searchEl });

  // D. Expand Details row
  dispatch(listeners, 'click', {
    target: { closest(sel) { return sel === '[data-fhp]' ? { dataset: { fhp: 'det:feasible' }, closest: () => env.portal } : null; } }
  });
  assert.ok(
    env.portal.innerHTML.includes('data-fhp-card-detail="feasible"') &&
    env.portal.innerHTML.includes('Monthly expenses') &&
    env.portal.innerHTML.includes('Growth engine'),
    'Details button expands inline detail grid for selected client'
  );

  // E. Multi-select & Side-by-side Compare matrix
  for (const id of ['shishir-major', 'feasible', 'meera']) {
    dispatch(listeners, 'change', {
      target: {
        checked: true,
        dataset: { fhpSel: id },
        matches(s) { return s === '[data-fhp-sel]'; },
        closest(s) { return s === '#fhp-drawer-portal' ? env.portal : null; }
      }
    });
  }
  assert.deepStrictEqual(Array.from(context.fhpCompareState().selected), ['shishir-major', 'feasible', 'meera']);
  dispatch(listeners, 'click', {
    target: { closest(sel) { return sel === '[data-fhp]' ? { dataset: { fhp: 'compare' }, closest: () => env.portal } : null; } }
  });
  assert.strictEqual(context.fhpCompareState().comparing, true, 'Compare button enters compare mode');
  const cmpHtml = env.portal.innerHTML;
  assert.ok(
    cmpHtml.includes('data-fhp-cmp-table') &&
    cmpHtml.includes('is the best performing plan') &&
    cmpHtml.includes('Surplus / Shortfall') &&
    cmpHtml.includes('Expected Return') &&
    cmpHtml.includes('Back to clients'),
    'Compare view renders comparison table, best-performing banner, and RP-specific metrics'
  );

  // Exit compare & clear selection
  dispatch(listeners, 'click', {
    target: { closest(sel) { return sel === '[data-fhp]' ? { dataset: { fhp: 'cmpback' }, closest: () => env.portal } : null; } }
  });
  assert.strictEqual(context.fhpCompareState().comparing, false);
  dispatch(listeners, 'click', {
    target: { closest(sel) { return sel === '[data-fhp]' ? { dataset: { fhp: 'cmpclear' }, closest: () => env.portal } : null; } }
  });
  assert.deepStrictEqual(Array.from(context.fhpCompareState().selected), []);

  // F. Load sample clients, Duplicate, Delete + Undo, and Escape handling
  dispatch(listeners, 'click', {
    target: { closest(sel) { return sel === '[data-fhp]' ? { dataset: { fhp: 'samples' }, closest: () => env.portal } : null; } }
  });
  assert.ok(Object.keys(context.S.fhp.profiles).length >= 6, 'Sample clients load into S.fhp');

  dispatch(listeners, 'click', {
    target: { closest(sel) { return sel === '[data-fhp]' ? { dataset: { fhp: 'dup:meera' }, closest: () => env.portal } : null; } }
  });
  const copyId = Object.keys(context.S.fhp.profiles).find(id => context.S.fhp.profiles[id].name.includes('(copy)'));
  assert.ok(copyId, 'Duplicate creates copy profile');

  // Cannot delete active client
  dispatch(listeners, 'click', {
    target: { closest(sel) { return sel === '[data-fhp]' ? { dataset: { fhp: 'del:shishir-major' }, closest: () => env.portal } : null; } }
  });
  assert.ok(context.S.fhp.profiles['shishir-major'], 'Active client cannot be deleted');

  // Delete duplicated copy with confirmation + Undo
  dispatch(listeners, 'click', {
    target: { closest(sel) { return sel === '[data-fhp]' ? { dataset: { fhp: 'del:' + copyId }, closest: () => env.portal } : null; } }
  });
  assert.ok(env.confirm.msg.includes('Meera (copy)'), 'Confirm dialog names the client to delete');
  env.confirm.run();
  assert.strictEqual(context.S.fhp.profiles[copyId], undefined, 'Deleted client removed after confirmation');
  env.undo();
  assert.ok(context.S.fhp.profiles[copyId], 'Undo restores deleted client');

  // Escape closes open kebab menu first, then drawer on second Escape
  const { kebabEl, kebabSummaryEl } = env.setKebabOpen(true);
  dispatch(listeners, 'keydown', { key: 'Escape', preventDefault() {} });
  assert.strictEqual(kebabEl.open, false, 'First Escape closes open kebab menu');
  assert.strictEqual(kebabSummaryEl.focused, true, 'First Escape restores focus to kebab summary');
  assert.strictEqual(env.overlay.hidden, false, 'Drawer remains open when closing kebab menu');

  env.triggerEl.focused = false;
  dispatch(listeners, 'keydown', { key: 'Escape', preventDefault() {} });
  assert.strictEqual(env.overlay.hidden, true, 'Second Escape closes Clients drawer');
  assert.strictEqual(env.triggerEl.focused, true, 'Closing drawer via Escape returns focus to trigger');

  // Tab trap wraps focus cleanly at boundaries
  dispatch(listeners, 'click', {
    target: { closest(sel) { return sel === '[data-fhp-drawer-trigger]' ? env.triggerEl : null; } }
  });
  context.document.activeElement = env.searchEl;
  env.closeBtnEl.focused = false;
  dispatch(listeners, 'keydown', { key: 'Tab', shiftKey: false, preventDefault() {} });
  assert.strictEqual(env.closeBtnEl.focused, true, 'Tab wraps from last focusable element to first inside drawer');

  // G. Clicking plan link switches to target plan and closes drawer
  dispatch(listeners, 'click', {
    target: { closest(sel) { return sel === '[data-fhp]' ? { dataset: { fhp: 'switch:feasible' }, closest: () => env.portal } : null; } }
  });
  assert.strictEqual(context.S.fhp.active, 'feasible', 'Active plan switches to feasible');
  assert.strictEqual(context.S.fh.v.corpus, '55000000', 'Loaded S.fh matches feasible corpus');
  assert.strictEqual(env.overlay.hidden, true, 'Switching closes Clients drawer');
  assert.strictEqual(env.portal.__fhpLazy, true, 'Drawer portal returns to lazy state after switch');
  assert.ok(env.counts.scrolled > 0, 'Switching scrolls page to top');
  assert.ok(env.toasts.some(t => t === 'Switched to feasible'), 'Toast confirms client switch');

  // H. Inline Reports -> Clients view renders unified experience cleanly
  context.RPUI.tab = 'report';
  context.RPUI.rv = 'clients';
  const inlineHtml = context.fhPage();
  assert.ok(
    inlineHtml.includes('class="fh-page rp2-pagew rp-clients-page"') &&
    inlineHtml.includes('<header class="gpp-head">') &&
    inlineHtml.includes('<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"') &&
    inlineHtml.includes('id="fhp-sel-page"') &&
    !inlineHtml.includes('id="fhp-sel"') &&
    inlineHtml.includes('class="gpp-main-card"') &&
    inlineHtml.includes('class="fhp-inline-clients" data-fhp-inline') &&
    inlineHtml.includes('placeholder="Search clients..."') &&
    inlineHtml.includes('data-fhp-sel-all') &&
    inlineHtml.includes('data-fhp-table') &&
    inlineHtml.includes('class="fhp-plan-link"') &&
    inlineHtml.includes('data-fhp="switch:feasible"') &&
    !inlineHtml.includes('Year by Year') &&
    !inlineHtml.includes('data-fhp-close') &&
    !inlineHtml.includes('class="rp2-nav"') &&
    !inlineHtml.includes('fhp-inline-footer'),
    'Inline Reports -> Clients renders scoped header card, self-contained SVG, unique trigger ID, toolbar, select-all, and main table without redundant toggles or footer clutter'
  );
  context.fhpBar();
  assert.strictEqual(env.headerBarEl.hidden, true, 'Inline Clients hides duplicate #fhp header bar');
  assert.strictEqual(env.headerBarEl.innerHTML, '', 'Inline Clients clears duplicate #fhp markup');
  assert.strictEqual(env.portal.__fhpLazy, true, 'Hiding duplicate #fhp keeps drawer portal lazy');

  // I. Metric caching avoids redundant engine recalculation on client switch & repeated drawer redraws
  let valCount = 0;
  const origVal = FHE.validateAll;
  FHE.validateAll = function () { valCount++; return origVal.apply(this, arguments); };

  const beforeReopenCalc = calcCount;
  const beforeReopenVal = valCount;
  dispatch(listeners, 'click', {
    target: { closest(sel) { return sel === '[data-fhp-drawer-trigger]' ? env.triggerEl : null; } }
  });
  const afterFirstReopenCalc = calcCount;
  assert.strictEqual(
    afterFirstReopenCalc,
    beforeReopenCalc,
    'Switching active client causes zero redundant FHE.calculate recomputations when reopening Clients drawer'
  );
  assert.strictEqual(
    valCount,
    beforeReopenVal,
    'Opening Clients drawer hits FHP_METRICS_CACHE without pre-validating every client plan'
  );

  dispatch(listeners, 'click', {
    target: { closest(sel) { return sel === '[data-fhp]' ? { dataset: { fhp: 'det:meera' }, closest: () => env.portal } : null; } }
  });
  assert.strictEqual(
    calcCount,
    afterFirstReopenCalc,
    'Expanding details reuses FHP_METRICS_CACHE without recomputing every client plan'
  );
  assert.strictEqual(
    valCount,
    beforeReopenVal,
    'Expanding details triggers zero FHE.validateAll calls'
  );

  // J. O(1) scroll handler skips DOM queries when no kebab menu is open
  let kebabQueryCount = 0;
  const origDocQS = context.document.querySelector;
  context.document.querySelector = function (sel) {
    if (sel && sel.includes('fhp-kebab')) kebabQueryCount++;
    return origDocQS.apply(this, arguments);
  };
  dispatch(listeners, 'scroll', {});
  assert.strictEqual(kebabQueryCount, 0, 'Global scroll listener exits O(1) without querying DOM when no kebab menu is open');
  context.document.querySelector = origDocQS;

  // K. Duplicate mutation rebuilds drawer HTML only once per render/sync cycle
  let drawerBuildCount = 0;
  const origDrawerHTML = context.fhpDrawerHTML;
  context.fhpDrawerHTML = function () { drawerBuildCount++; return origDrawerHTML.apply(this, arguments); };
  dispatch(listeners, 'click', {
    target: { closest(sel) { return sel === '[data-fhp]' ? { dataset: { fhp: 'dup:feasible' }, closest: () => env.portal } : null; } }
  });
  assert.strictEqual(drawerBuildCount, 1, 'Duplicate mutation rebuilds open drawer once, not multiple times');
  context.fhpDrawerHTML = origDrawerHTML;

  // L. 30-client LRU engine cache & FHP_METRICS_CACHE stability + surgical checkbox selection
  for (let idx = Object.keys(context.S.fhp.profiles).length; idx < 30; idx++) {
    const pid = 'client-' + idx;
    context.S.fhp.profiles[pid] = {
      name: 'Client ' + idx,
      v: buildPlan(FHE, { age: String(35 + (idx % 20)), retire: '60', until: '85', corpus: String(15000000 + idx * 1000000), monthly: '85000', children: '0' }),
      t: 1700000000000 + idx * 1000,
      rep: 0,
      created: idx + 10
    };
  }
  const before30Calc = calcCount;
  env.portal.__fhpLazy = true;
  dispatch(listeners, 'click', { target: { closest(sel) { return sel === '[data-fhp-close]' ? env.closeBtnEl : null; } } });
  dispatch(listeners, 'click', { target: { closest(sel) { return sel === '[data-fhp-drawer-trigger]' ? env.triggerEl : null; } } });
  const addedPlansComputed = calcCount - before30Calc;
  assert.ok(addedPlansComputed > 0 && addedPlansComputed <= 23, 'Only newly added plans compute on 30-client drawer open');

  const after30OpenCalc = calcCount;
  // Re-open after closing without edits: 0 calculations and 0 validations across all 30 clients
  dispatch(listeners, 'click', { target: { closest(sel) { return sel === '[data-fhp]' ? { dataset: { fhp: 'switch:client-25' }, closest: () => env.portal } : null; } } });
  const afterSwitch30Calc = calcCount;
  const afterSwitch30Val = valCount;
  dispatch(listeners, 'click', { target: { closest(sel) { return sel === '[data-fhp-drawer-trigger]' ? env.triggerEl : null; } } });
  assert.strictEqual(calcCount, afterSwitch30Calc, 'Reopening 30-client drawer after switching client incurs 0 recalculations');
  assert.strictEqual(valCount, afterSwitch30Val, 'Reopening 30-client drawer incurs 0 duplicate validations');
  assert.ok(afterSwitch30Calc - after30OpenCalc <= 2, 'Switching active client among 30 clients only evaluates the newly active plan (LRU cache retained)');

  // M. Surgical checkbox DOM update avoids full innerHTML rebuild when toolbar elements are present
  const cmpBtnStub = { disabled: true, textContent: 'Compare', parentNode: { insertBefore() {}, removeChild() {} } };
  const selHintStub = { textContent: 'Select 2–5 plans to compare' };
  const cbStub = {
    checked: true,
    disabled: false,
    title: '',
    dataset: { fhpSel: 'feasible' },
    matches(s) { return s === '[data-fhp-sel]'; },
    closest(s) {
      if (s === '#fhp-drawer-portal') return env.portal;
      if (s === '[data-fhp-card]') return { classList: { toggle() {} } };
      return null;
    }
  };
  const origPortalQS = env.portal.querySelector;
  const origPortalQSA = env.portal.querySelectorAll;
  env.portal.querySelector = function (sel) {
    if (sel === '[data-fhp="compare"]') return cmpBtnStub;
    if (sel === '.gpp-sel-hint') return selHintStub;
    if (sel === '[data-fhp="cmpclear"]') return null;
    return origPortalQS.apply(this, arguments);
  };
  const cbStub2 = {
    checked: true,
    disabled: false,
    title: '',
    dataset: { fhpSel: 'meera' },
    matches(s) { return s === '[data-fhp-sel]'; },
    closest(s) {
      if (s === '#fhp-drawer-portal') return env.portal;
      if (s === '[data-fhp-card]') return { classList: { toggle() {} } };
      return null;
    }
  };
  env.portal.querySelectorAll = function (sel) {
    if (sel === '[data-fhp-sel]') return [cbStub, cbStub2];
    return origPortalQSA.apply(this, arguments);
  };
  const beforeSurgicalDrawer = env.portal.innerHTML;
  let surgicalBuilds = 0;
  context.fhpDrawerHTML = function () { surgicalBuilds++; return origDrawerHTML.apply(this, arguments); };
  dispatch(listeners, 'change', { target: cbStub });
  assert.strictEqual(surgicalBuilds, 0, 'Compare checkbox toggle updates DOM surgically without rebuilding table HTML');
  assert.strictEqual(env.portal.innerHTML, beforeSurgicalDrawer, 'Surgical update preserves existing table DOM');
  assert.strictEqual(selHintStub.textContent, 'Select 2\u20135 plans to compare', 'Surgical update preserves hint when fewer than 2 selected');
  assert.strictEqual(cmpBtnStub.textContent, 'Compare (1)', 'Surgical update refreshes Compare button count');
  assert.strictEqual(cmpBtnStub.disabled, true, 'Compare button stays disabled with 1 selected');

  cbStub2.checked = true;
  dispatch(listeners, 'change', { target: cbStub2 });
  assert.strictEqual(surgicalBuilds, 0, 'Second compare checkbox toggle also updates DOM surgically');
  assert.strictEqual(selHintStub.textContent, '2 selected', 'Surgical update refreshes selection hint when 2+ plans selected');
  assert.strictEqual(cmpBtnStub.textContent, 'Compare (2)', 'Surgical update refreshes Compare button count to 2');
  assert.strictEqual(cmpBtnStub.disabled, false, 'Compare button enables once 2 plans are selected');

  console.log('  ok   Retirement Planner Clients drawer, inline table, compare matrix, lazy portal, caching, surgical updates, and keyboard access work cleanly');
})();
