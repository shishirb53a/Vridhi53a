#!/usr/bin/env node
'use strict';

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const engineSource = fs.readFileSync(path.join(ROOT, 'modules', 'retirement-planner', 'engine.js'), 'utf8');
const rpUiSource = fs.readFileSync(path.join(ROOT, 'modules', 'retirement-planner', 'ui.js'), 'utf8');
const appJsSource = fs.readFileSync(path.join(ROOT, 'modules', 'app-core', 'app.js'), 'utf8');
const plannerPageCss = fs.readFileSync(path.join(ROOT, 'modules', 'retirement-planner', 'planner-page.css'), 'utf8');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  PASS:', name);
}

console.log('Running Vriddhi Retirement Planner Start Flow & Multi-Plan tests...');

/* Minimal DOM + VM Harness capable of rendering Start Page + Dialog Wizard DOM trees */
class MockEl {
  constructor(tag, doc) {
    this.tagName = String(tag || 'div').toUpperCase();
    this._doc = doc;
    this.id = '';
    this.className = '';
    this.attrs = {};
    this.dataset = {};
    this.style = {};
    this.children = [];
    this.parentElement = null;
    this.parentNode = null;
    this.hidden = false;
    this.disabled = false;
    this.checked = false;
    this.selected = false;
    this.value = '';
    this._text = '';
    this._html = '';
    this._listeners = {};
    this.classList = {
      add: (...cls) => {
        const s = new Set(this.className.split(/\s+/).filter(Boolean));
        cls.forEach(c => s.add(c));
        this.className = [...s].join(' ');
      },
      remove: (...cls) => {
        const s = new Set(this.className.split(/\s+/).filter(Boolean));
        cls.forEach(c => s.delete(c));
        this.className = [...s].join(' ');
      },
      toggle: (c, force) => {
        const has = this.classList.contains(c);
        const on = force === undefined ? !has : !!force;
        if (on) this.classList.add(c);
        else this.classList.remove(c);
        return on;
      },
      contains: c => this.className.split(/\s+/).filter(Boolean).includes(c)
    };
  }
  get isConnected() { return true; }
  setAttribute(k, v) {
    const s = String(v);
    this.attrs[k] = s;
    if (k === 'id') this.id = s;
    else if (k === 'class') this.className = s;
    else if (k === 'hidden') this.hidden = true;
    else if (k === 'value') this.value = s;
    else if (k.startsWith('data-')) {
      const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      this.dataset[camel] = s;
    }
  }
  removeAttribute(k) {
    delete this.attrs[k];
    if (k === 'hidden') this.hidden = false;
  }
  getAttribute(k) {
    if (k === 'id' && this.id) return this.id;
    if (k === 'class' && this.className) return this.className;
    if (Object.prototype.hasOwnProperty.call(this.attrs, k)) return this.attrs[k];
    if (k && k.startsWith('data-')) {
      const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      if (Object.prototype.hasOwnProperty.call(this.dataset, camel)) return this.dataset[camel];
    }
    return null;
  }
  appendChild(ch) {
    ch.parentElement = this;
    ch.parentNode = this;
    this.children.push(ch);
    return ch;
  }
  append(...items) {
    items.forEach(it => {
      if (it && typeof it === 'object') this.appendChild(it);
      else this._text += String(it == null ? '' : it);
    });
  }
  replaceChildren(...items) {
    this.children = [];
    this._text = '';
    this.append(...items);
  }
  addEventListener(t, fn, opts) {
    if (!this._listeners[t]) this._listeners[t] = [];
    this._listeners[t].push({ fn, once: !!(opts && opts.once) });
  }
  dispatchEvent(evt) {
    evt.target = evt.target || this;
    evt.preventDefault = evt.preventDefault || (() => {});
    evt.stopPropagation = evt.stopPropagation || (() => {});
    let cur = this;
    while (cur) {
      const arr = (cur._listeners[evt.type] || []).slice();
      for (const entry of arr) {
        if (entry.once) {
          const i = cur._listeners[evt.type].indexOf(entry);
          if (i > -1) cur._listeners[evt.type].splice(i, 1);
        }
        entry.fn(evt);
      }
      cur = cur.parentElement;
    }
    this._doc._dispatch(evt);
  }
  click() { if (this.disabled) return; this.dispatchEvent({ type: 'click', target: this }); }
  focus() { this._doc.activeElement = this; }
  select() {}
  setSelectionRange() {}
  scrollIntoView() {}
  matches(selList) {
    return selList.split(',').map(s => s.trim()).filter(Boolean).some(sel => matchSimple(this, sel));
  }
  closest(selList) {
    let cur = this;
    while (cur) {
      if (cur.matches && cur.matches(selList)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  querySelectorAll(selList) {
    const out = [];
    const walk = el => {
      for (const ch of el.children) {
        if (ch.matches(selList)) out.push(ch);
        walk(ch);
      }
    };
    walk(this);
    return out;
  }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
  set textContent(v) { this._text = String(v == null ? '' : v); this.children = []; }
  get innerHTML() { return this._html; }
  set innerHTML(val) {
    this._html = String(val || '');
    this.children = [];
    this._text = '';
    parseHTML(this, this._html, this._doc);
  }
}

function matchSingle(el, part) {
  if (!part) return true;
  let rest = part;
  const tm = rest.match(/^([a-zA-Z0-9_-]+)/);
  if (tm) {
    if (el.tagName.toLowerCase() !== tm[1].toLowerCase()) return false;
    rest = rest.slice(tm[0].length);
  }
  while (rest.length) {
    if (rest[0] === '#') {
      const m = rest.match(/^#([a-zA-Z0-9_-]+)/);
      if (!m || el.id !== m[1]) return false;
      rest = rest.slice(m[0].length);
    } else if (rest[0] === '.') {
      const m = rest.match(/^\.([a-zA-Z0-9_-]+)/);
      if (!m || !el.classList.contains(m[1])) return false;
      rest = rest.slice(m[0].length);
    } else if (rest[0] === '[') {
      const m = rest.match(/^\[([a-zA-Z0-9_-]+)(?:=["']([^"']*)["'])?\]/);
      if (!m) return false;
      const av = el.getAttribute(m[1]);
      if (m[2] !== undefined) {
        if (av !== m[2]) return false;
      } else {
        if (av === null && !(m[1] === 'hidden' && el.hidden)) return false;
      }
      rest = rest.slice(m[0].length);
    } else if (rest.startsWith(':not(')) {
      const end = rest.indexOf(')');
      if (matchSingle(el, rest.slice(5, end))) return false;
      rest = rest.slice(end + 1);
    } else {
      return false;
    }
  }
  return true;
}

function matchSimple(el, sel) {
  const tokens = sel.trim().split(/\s+/);
  if (!matchSingle(el, tokens[tokens.length - 1])) return false;
  let cur = el.parentElement;
  for (let i = tokens.length - 2; i >= 0; i--) {
    if (tokens[i] === '>') {
      i--;
      if (!cur || !matchSingle(cur, tokens[i])) return false;
      cur = cur.parentElement;
      continue;
    }
    while (cur && !matchSingle(cur, tokens[i])) cur = cur.parentElement;
    if (!cur) return false;
    cur = cur.parentElement;
  }
  return true;
}

function parseHTML(rootEl, htmlStr, doc) {
  const stack = [rootEl];
  const tokenRe = /<(\/?)([a-zA-Z0-9-]+)([^>]*?)(\/?)>|([^<]+)/g;
  let m;
  while ((m = tokenRe.exec(htmlStr))) {
    const parent = stack[stack.length - 1];
    if (m[5] !== undefined) {
      parent._text += m[5]
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    } else if (m[1] === '/') {
      if (stack.length > 1) stack.pop();
    } else {
      const tag = m[2].toLowerCase();
      const el = new MockEl(tag, doc);
      if (m[3]) {
        const re = /([a-zA-Z0-9_-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
        let a;
        while ((a = re.exec(m[3]))) {
          const k = a[1], v = a[2] !== undefined ? a[2] : (a[3] !== undefined ? a[3] : (a[4] !== undefined ? a[4] : ''));
          if (k === 'disabled') el.disabled = true;
          else if (k === 'hidden') el.hidden = true;
          else if (k === 'checked') el.checked = true;
          else if (k === 'selected') el.selected = true;
          else el.setAttribute(k, v);
        }
      }
      parent.appendChild(el);
      const voidTags = ['input', 'br', 'hr', 'img', 'col', 'source'];
      if (m[4] !== '/' && !voidTags.includes(tag) && tag !== 'svg') {
        stack.push(el);
      } else if (tag === 'svg') {
        const end = htmlStr.indexOf('</svg>', tokenRe.lastIndex);
        if (end > -1) tokenRe.lastIndex = end + 6;
      }
    }
  }
}

function createHarness(initialS) {
  const docListeners = {};
  const rootClasses = new Set();
  const doc = {
    activeElement: null,
    _dispatch(evt) {
      for (const fn of (docListeners[evt.type] || []).slice()) fn(evt);
    },
    addEventListener(t, fn) {
      if (!docListeners[t]) docListeners[t] = [];
      docListeners[t].push(fn);
    },
    createElement(tag) { return new MockEl(tag, doc); },
    getElementById(id) { return body.querySelector('#' + id); },
    querySelector(sel) { return body.querySelector(sel); },
    querySelectorAll(sel) { return body.querySelectorAll(sel); },
    documentElement: {
      clientWidth: 1280,
      clientHeight: 800,
      classList: {
        add: c => rootClasses.add(c),
        remove: c => rootClasses.delete(c),
        contains: c => rootClasses.has(c)
      }
    }
  };
  const body = new MockEl('body', doc);
  body.innerHTML = '<header><div id="fhp"></div></header><main id="m"></main><dialog id="dg"></dialog>';
  doc.body = body;
  doc.head = new MockEl('head', doc);

  const dg = body.querySelector('#dg');
  dg.open = false;
  dg.showModal = function () { this.open = true; this.setAttribute('open', ''); };
  dg.close = function () {
    if (!this.open) return;
    this.open = false;
    this.removeAttribute('open');
    this.dispatchEvent({ type: 'close', target: this });
  };

  const calls = { saved: 0, rendered: 0, toasts: [], calcCount: 0, saveFail: false };
  const ctx = {
    UI: { tab: 'Retirement planner' },
    S: initialS || { fh: null, fhp: null, assets: [], members: [{ id: 1, name: 'Self', role: 'Self', age: 45 }], policies: [] },
    save() {
      if (calls.saveFail) return false;
      calls.saved++;
      return true;
    },
    render() {
      calls.rendered++;
      const m = doc.getElementById('m');
      if (m && ctx.UI.tab === 'Retirement planner') m.innerHTML = ctx.fhPage();
      if (typeof ctx.fhpBar === 'function') ctx.fhpBar();
    },
    toast(msg) { calls.toasts.push(msg); },
    confirmBox(msg, cb) { if (cb) cb(); },
    scrollTo() {},
    rptHead(t, s) { return `<h2>${t}</h2><p>${s || ''}</p>`; },
    rptInfo(t) { return `<button title="${t}">i</button>`; },
    vrWelcome() { return ''; },
    VRW_RET: {},
    dg,
    document: doc,
    addEventListener() {},
    matchMedia() { return { matches: false }; },
    setTimeout(fn) { fn(); return 1; },
    clearTimeout() {},
    Date, JSON, Object, Array, String, Number, Math, Set, Map, RegExp, Error, Intl, console
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(engineSource, ctx);

  const origCalc = ctx.FreedomHorizon.calculate;
  ctx.FreedomHorizon.calculate = function () {
    calls.calcCount++;
    return origCalc.apply(this, arguments);
  };

  vm.runInContext(rpUiSource, ctx);
  return { ctx, doc, body, dg, calls };
}

test('planner-page.css compiles with balanced braces and includes guided start/review styles', () => {
  assert.strictEqual((plannerPageCss.match(/\{/g) || []).length, (plannerPageCss.match(/\}/g) || []).length,
    'planner-page.css must have balanced braces');
  assert.ok(plannerPageCss.includes('.rp-start-page') &&
    plannerPageCss.includes('.rp-plan-bar') &&
    plannerPageCss.includes('.fh-rev-ok') &&
    plannerPageCss.includes('.fh-save-err'),
    'planner-page.css contains Start page, plan selector, review step, and save-error rules');
});

test('Case A: When no real clients exist, displays Create your first client, replaces auto placeholder without duplicates, and launches wizard', () => {
  const h = createHarness();
  h.ctx.RPUI.tab = 'start';
  h.ctx.fhpStartPrepare();
  h.ctx.render();

  const html = h.doc.getElementById('m').innerHTML;
  assert.ok(html.includes('Create your first client') && html.includes('id="rp-start-newform"'),
    'Case A renders Create your first client form even after auto placeholder is seeded');

  const input = h.doc.getElementById('rp-start-cname');
  input.value = 'Rahul Sharma';
  h.doc.getElementById('rp-start-newform').dispatchEvent({ type: 'submit' });

  const profileKeys = Object.keys(h.ctx.S.fhp.profiles);
  assert.strictEqual(profileKeys.length, 1, 'Auto placeholder is replaced; zero duplicate clients left behind');
  assert.strictEqual(h.ctx.S.fhp.profiles[profileKeys[0]].name, 'Rahul Sharma');
  assert.strictEqual(h.dg.open, true, 'Wizard dialog opens immediately after creating first client');

  // Closing untouched wizard must NOT create any blank plan record
  h.dg.close();
  const pr = h.ctx.S.fhp.profiles[profileKeys[0]];
  assert.ok(!pr.plans || Object.keys(pr.plans).length === 0, 'Untouched wizard exit creates zero blank plan records');
});

test('Case B & Plans Check: Client with 0 plans starts wizard; client with >=1 plan shows Continue & Create Another Plan with in-place search', () => {
  const h = createHarness();
  const FHE = h.ctx.FreedomHorizon;
  const completeV = {};
  for (const f of FHE.FIELDS) completeV[f.id] = String(f.initial);
  const alloc = FHE.defaultAllocation(Number(completeV.corpus), Number(completeV.children));
  Object.assign(completeV, Object.fromEntries(Object.entries(alloc).map(([k, v]) => [k, String(v)])));

  h.ctx.S.fhp = {
    active: 'c1',
    profiles: {
      c1: { name: 'Ananya Rao', v: completeV, t: 1700000000000, rep: 1, created: 1700000000000 },
      c2: { name: 'Vikram Patel', v: null, t: 0, rep: 0, created: 1700000000100 },
      c3: { name: 'Meera Nair', v: completeV, t: 1700000000200, rep: 0, created: 1700000000200 },
      c4: { name: 'Arjun Verma', v: completeV, t: 1700000000300, rep: 0, created: 1700000000300 },
      c5: { name: 'Kavita Iyer', v: completeV, t: 1700000000400, rep: 0, created: 1700000000400 }
    }
  };
  h.ctx.S.fh = { v: Object.assign({}, completeV), t: 1700000000000, rep: 1 };

  h.ctx.RPUI.tab = 'start';
  h.ctx.fhpStartPrepare();
  h.ctx.render();

  const rendersBeforeSearch = h.calls.rendered;
  const searchEl = h.doc.getElementById('rp-start-q');
  assert.ok(searchEl, 'Search box displays when >4 clients exist');
  searchEl.value = 'vikram';
  searchEl.dispatchEvent({ type: 'input' });
  assert.strictEqual(h.calls.rendered, rendersBeforeSearch, 'Typing in Start page client search filters in-place without full render()');
  const hiddenCards = h.doc.querySelectorAll('.rp-start-client').filter(c => c.hidden);
  assert.strictEqual(hiddenCards.length, 4, 'Non-matching client cards hide in-place');
  searchEl.value = '';
  searchEl.dispatchEvent({ type: 'input' });

  // Selecting client with 0 plans launches wizard directly
  h.doc.querySelector('[data-rp-start-client="c2"]').click();
  assert.strictEqual(h.ctx.S.fhp.active, 'c2');
  assert.strictEqual(h.dg.open, true, 'Client with no plans opens planning wizard directly');
  h.dg.close();

  // Selecting client with existing plan presents Continue Existing Plan & Create Another Plan
  h.doc.querySelector('[data-rp-start-client="c1"]').click();
  const planChoiceHtml = h.doc.getElementById('m').innerHTML;
  assert.ok(planChoiceHtml.includes('Continue Existing Plan') && planChoiceHtml.includes('Create Another Plan'),
    'Client with existing plan displays both Continue Existing Plan and Create Another Plan options');
});

test('Multi-plan Draft Save, Resume, Review Step, Double-Submit Lock, Dashboard Transition, and Save Failure Handling', () => {
  const h = createHarness();
  const FHE = h.ctx.FreedomHorizon;
  const baseV = {};
  for (const f of FHE.FIELDS) baseV[f.id] = String(f.initial);
  const alloc = FHE.defaultAllocation(Number(baseV.corpus), Number(baseV.children));
  Object.assign(baseV, Object.fromEntries(Object.entries(alloc).map(([k, v]) => [k, String(v)])));

  h.ctx.S.fhp = {
    active: 'ananya',
    profiles: {
      ananya: { name: 'Ananya Rao', v: Object.assign({}, baseV), t: 1700000000000, rep: 1, created: 1700000000000 }
    }
  };
  h.ctx.S.fh = { v: Object.assign({}, baseV), t: 1700000000000, rep: 1 };

  h.ctx.RPUI.tab = 'start';
  h.ctx.fhpStartPrepare();
  h.ctx.render();

  // Pick client Ananya -> Create Another Plan named "Early Exit Plan"
  h.doc.querySelector('[data-rp-start-client="ananya"]').click();
  h.doc.getElementById('rp-start-pname').value = 'Early Exit Plan';
  h.doc.getElementById('rp-start-pform').dispatchEvent({ type: 'submit' });
  assert.strictEqual(h.dg.open, true, 'Creating another plan opens wizard');

  // Verify typing does NOT trigger save()
  const savesBeforeInput = h.calls.saved;
  const ageInput = h.doc.getElementById('fh-age');
  ageInput.value = '44';
  ageInput.dispatchEvent({ type: 'input' });
  assert.strictEqual(h.calls.saved, savesBeforeInput, 'Keystroke input must trigger zero save() writes');

  // Advancing step persists draft to separate plan record without touching plan-1
  h.doc.getElementById('fh-next').click();
  assert.strictEqual(h.calls.saved, savesBeforeInput + 1, 'Advancing wizard step saves dirty draft once');

  const ananya = h.ctx.S.fhp.profiles.ananya;
  const planIds = Object.keys(ananya.plans);
  assert.strictEqual(planIds.length, 2, 'Two independent plans stored on client profile');
  assert.strictEqual(ananya.plans['plan-1'].v.age, String(baseV.age), 'Existing plan-1 remains completely untouched');
  assert.strictEqual(ananya.plans['plan-2'].name, 'Early Exit Plan');
  assert.strictEqual(ananya.plans['plan-2'].status, 'draft');
  assert.strictEqual(ananya.plans['plan-2'].step, 'planning', 'Draft records current wizard step for resume');

  // Close and resume draft from Start page -> restores exact step & edits
  h.dg.close();
  h.ctx.RPUI.tab = 'start';
  h.ctx.render();
  h.doc.querySelector('[data-rp-start-continue="plan-2"]').click();
  assert.strictEqual(h.dg.open, true);
  assert.strictEqual(h.doc.getElementById('fh-age').value, '44', 'Resumed draft loads saved input values');
  assert.strictEqual(h.doc.getElementById('fh-p-planning').hidden, false, 'Resumed draft restores saved step');

  // Advance to Review step: first verify Step 3 validation stops at empty Money Buckets if unallocated
  for (let g = 0; g < 4; g++) h.doc.getElementById('fh-next').click();
  assert.strictEqual(h.doc.getElementById('fh-p-buckets').hidden, false, 'Validation stops at Step 3 Money Buckets when allocations are blank');
  assert.ok(h.doc.getElementById('fh-educationFund1-e').textContent.length > 0, 'Required bucket field displays validation error');

  // Tick Auto-allocate Corpus to populate buckets via FreedomHorizon.defaultAllocation
  const defCb = h.doc.getElementById('fh-defalloc');
  defCb.checked = true;
  defCb.dispatchEvent({ type: 'change' });

  // Test explicit Save Draft button keeps wizard open and saves draft state
  const savesBeforeDraft = h.calls.saved;
  h.doc.getElementById('fh-draft').click();
  assert.strictEqual(h.calls.saved, savesBeforeDraft + 1, 'Save Draft button persists immediately');
  assert.strictEqual(h.dg.open, true, 'Save Draft keeps wizard open');

  for (let guard = 0; guard < 15 && !h.doc.getElementById('fh-next').hidden; guard++) {
    h.doc.getElementById('fh-next').click();
  }
  assert.strictEqual(h.doc.getElementById('fh-next').hidden, true, 'Continue button hides once Review step is reached');
  assert.strictEqual(h.doc.getElementById('fh-p-review').hidden, false, 'Final step opens Review panel');
  const revHtml = h.doc.getElementById('fh-rev-body').innerHTML;
  assert.ok(revHtml.includes('Basic Details & Family') && revHtml.includes('Edit') && revHtml.includes('Required corpus'),
    'Review step renders summary sections, Edit buttons, and live calculation KPIs');

  // Test Edit jump back to Planning step & back to Review
  h.doc.querySelector('[data-fh-step="planning"]').click();
  assert.strictEqual(h.doc.getElementById('fh-p-planning').hidden, false, 'Clicking Edit on Review jumps back to section');
  h.doc.getElementById('fh-t-review').click();

  // Test failed save handling preserves in-memory entries and displays inline error
  h.calls.saveFail = true;
  h.doc.getElementById('fh-finish').click();
  assert.strictEqual(h.dg.open, true, 'Failed save keeps wizard dialog open');
  assert.strictEqual(h.doc.getElementById('fh-save-err').hidden, false, 'Failed save displays visible inline error');
  assert.strictEqual(h.doc.getElementById('fh-age').value, '44', 'Failed save preserves user inputs');

  // Recover save and verify single-render transition to Retirement Planner dashboard
  h.calls.saveFail = false;
  const rendersBeforeFinish = h.calls.rendered;
  const finishBtn = h.doc.getElementById('fh-finish');
  finishBtn.click();
  finishBtn.click(); // rapid double-click guard check

  assert.strictEqual(h.dg.open, false, 'Generate Retirement Plan closes wizard');
  assert.strictEqual(h.ctx.RPUI.tab, 'status', 'Transitions to Retirement Planner dashboard');
  assert.strictEqual(h.ctx.UI.tab, 'Retirement planner');
  assert.strictEqual(h.calls.rendered, rendersBeforeFinish + 1, 'Dialog close + dashboard switch performs exactly 1 render()');
  assert.strictEqual(Object.keys(h.ctx.S.fhp.profiles.ananya.plans).length, 2, 'Rapid double-click creates zero duplicate plans');
  assert.strictEqual(h.ctx.S.fhp.profiles.ananya.plans['plan-2'].status, 'completed');

  const dashHtml = h.doc.getElementById('m').innerHTML;
  assert.ok(dashHtml.includes('Ananya Rao') && dashHtml.includes('id="rp-plan-sel"') && dashHtml.includes('Early Exit Plan'),
    'Dashboard shows active client, multi-plan dropdown switcher, and active plan');

  // Switch active plan on dashboard via dropdown back to plan-1
  const sel = h.doc.getElementById('rp-plan-sel');
  sel.value = 'plan-1';
  sel.dispatchEvent({ type: 'change' });
  assert.strictEqual(h.ctx.S.fhp.profiles.ananya.activePlan, 'plan-1');
  assert.strictEqual(h.ctx.S.fh.v.age, String(baseV.age), 'Switching plan dropdown loads plan-1 corpus/age cleanly');
});

test('app-core cleanFhp/clean preserves multi-plan structures across state reload and sanitization', () => {
  // Extract cleanFh / cleanFhpPlans / cleanFhp from modules/app-core/app.js in an isolated VM
  const numLine = appJsSource.slice(appJsSource.indexOf('const num='), appJsSource.indexOf('function cleanFh('));
  const cleanFhFn = appJsSource.slice(appJsSource.indexOf('function cleanFh('), appJsSource.indexOf('function cleanStress('));
  const cleanPlansFn = appJsSource.slice(appJsSource.indexOf('function cleanFhpPlans('), appJsSource.indexOf('function cleanFhp('));
  const cleanFhpFn = appJsSource.slice(appJsSource.indexOf('function cleanFhp('), appJsSource.indexOf('const GPP_KEYS'));

  const sbx = { Object, String, Number, Math, Array, isFinite };
  vm.createContext(sbx);
  vm.runInContext(`${numLine}\n${cleanFhFn}\n${cleanPlansFn}\n${cleanFhpFn}`, sbx);

  const sanitized = sbx.cleanFhp({
    active: 'ananya',
    profiles: {
      ananya: {
        name: 'Ananya Rao',
        activePlan: 'plan-2',
        created: 1700000000000,
        plans: {
          'plan-1': { name: 'Base Plan', v: { age: '42', until: '85' }, t: 1700000000000, rep: 1, step: 'review', status: 'completed', created: 1700000000000 },
          'plan-2': { name: 'Dream Plan', v: { age: '42', until: '90' }, t: 1700000100000, rep: 0, step: 'planning', status: 'draft', created: 1700000100000 }
        }
      }
    }
  });

  assert.ok(sanitized && sanitized.profiles.ananya && sanitized.profiles.ananya.plans);
  assert.strictEqual(sanitized.profiles.ananya.activePlan, 'plan-2');
  assert.strictEqual(sanitized.profiles.ananya.v.until, '90', 'Active plan v mirrors selected activePlan');
  assert.strictEqual(sanitized.profiles.ananya.plans['plan-2'].step, 'planning');
  assert.strictEqual(sanitized.profiles.ananya.plans['plan-2'].status, 'draft');
  assert.strictEqual(sanitized.profiles.ananya.plans['plan-1'].status, 'completed');
});

console.log(`All ${passed} Retirement Start Flow tests passed.`);
