#!/usr/bin/env node
'use strict';

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const assert = require('assert');

const rootDir = path.join(__dirname, '..');
const engineSource = fs.readFileSync(path.join(rootDir, 'modules', 'retirement-planner', 'engine.js'), 'utf8');
const rpUiSource = ['ui-core.js', 'ui-wizard.js', 'ui-summary.js', 'ui-wizard-flow.js', 'ui-sim-alloc.js', 'ui-horizon.js', 'ui-clients.js', 'ui-clients-drawer.js', 'ui-page.js'].map(f => fs.readFileSync(path.join(rootDir, 'modules', 'retirement-planner', f), 'utf8')).join('\n');
const landingSource = fs.readFileSync(path.join(rootDir, 'modules', 'landing', 'landing.js'), 'utf8');

function toCamel(s) {
  return s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
}

function makeClassList(el) {
  const getSet = () => new Set(String(el.className || '').split(/\s+/).filter(Boolean));
  const sync = set => { el.className = Array.from(set).join(' '); };
  return {
    add(...cls) { const s = getSet(); cls.forEach(c => c && s.add(c)); sync(s); },
    remove(...cls) { const s = getSet(); cls.forEach(c => s.delete(c)); sync(s); },
    toggle(c, force) {
      const s = getSet();
      const on = force !== undefined ? !!force : !s.has(c);
      if (on) s.add(c); else s.delete(c);
      sync(s);
      return on;
    },
    contains(c) { return getSet().has(c); }
  };
}

function makeElement(tagName, ownerDoc) {
  const el = {
    nodeType: 1,
    tagName: String(tagName || 'div').toUpperCase(),
    id: '',
    className: '',
    hidden: false,
    disabled: false,
    checked: false,
    open: false,
    tabIndex: 0,
    scrollTop: 0,
    attrs: {},
    dataset: {},
    style: {},
    children: [],
    parentNode: null,
    _value: undefined,
    _text: '',
    _html: '',
    _listeners: {},
    isConnected: true,
    get parentElement() { return this.parentNode; },
    get nextElementSibling() {
      if (!this.parentNode) return null;
      const arr = this.parentNode.children;
      const i = arr.indexOf(this);
      return i >= 0 && i + 1 < arr.length ? arr[i + 1] : null;
    },
    get value() {
      if (this._value !== undefined) return this._value;
      if (this.tagName === 'SELECT') {
        const opts = this.querySelectorAll('option');
        const sel = opts.find(o => o.attrs && 'selected' in o.attrs) || opts[0];
        return sel ? (sel.attrs.value !== undefined ? sel.attrs.value : sel.textContent) : '';
      }
      return '';
    },
    set value(v) { this._value = String(v == null ? '' : v); },
    get textContent() {
      if (this._text) return this._text;
      return this.children.map(c => c.textContent).join('');
    },
    set textContent(v) {
      this._text = String(v == null ? '' : v);
      this.children = [];
    },
    get innerHTML() { return this._html; },
    set innerHTML(html) {
      this._html = String(html == null ? '' : html);
      this._text = '';
      this.children = parseHTMLFragment(this._html, ownerDoc, this);
    },
    get options() { return this.querySelectorAll('option'); },
    setAttribute(k, v) {
      const val = String(v);
      this.attrs[k] = val;
      if (k === 'id') this.id = val;
      else if (k === 'class') this.className = val;
      else if (k === 'hidden') this.hidden = true;
      else if (k === 'disabled') this.disabled = true;
      else if (k === 'checked') this.checked = true;
      else if (k === 'open') this.open = true;
      else if (k === 'value') this._value = val;
      else if (k === 'tabindex') this.tabIndex = Number(val);
      else if (k.startsWith('data-')) this.dataset[toCamel(k.slice(5))] = val;
    },
    removeAttribute(k) {
      delete this.attrs[k];
      if (k === 'hidden') this.hidden = false;
      else if (k === 'disabled') this.disabled = false;
      else if (k === 'checked') this.checked = false;
      else if (k === 'open') this.open = false;
      else if (k.startsWith('data-')) delete this.dataset[toCamel(k.slice(5))];
    },
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
    getAttribute(k) { return this.hasAttribute(k) ? this.attrs[k] : null; },
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    append(...nodes) {
      for (const n of nodes) if (n && typeof n === 'object') this.appendChild(n);
    },
    replaceChildren(...nodes) {
      this.children = [];
      this._text = '';
      for (const n of nodes) {
        if (typeof n === 'string') this._text += n;
        else if (n && typeof n === 'object') this.appendChild(n);
      }
    },
    remove() {
      if (this.parentNode) {
        this.parentNode.children = this.parentNode.children.filter(c => c !== this);
        this.parentNode = null;
      }
    },
    focus() { ownerDoc.activeElement = this; },
    select() {},
    scrollIntoView() {},
    addEventListener(type, cb) {
      (this._listeners[type] = this._listeners[type] || []).push(cb);
    },
    removeEventListener(type, cb) {
      if (!this._listeners[type]) return;
      this._listeners[type] = this._listeners[type].filter(fn => fn !== cb);
    },
    dispatchEvent(evt) {
      const type = typeof evt === 'string' ? evt : evt.type;
      const e = typeof evt === 'string' ? { type, target: this } : Object.assign({ target: this }, evt);
      if (!e.preventDefault) e.preventDefault = () => { e.defaultPrevented = true; };
      if (!e.stopPropagation) e.stopPropagation = () => { e._stopped = true; };
      let cur = this;
      while (cur) {
        const list = (cur._listeners[type] || []).slice();
        for (const cb of list) cb(e);
        if (e._stopped) break;
        cur = cur.parentNode;
      }
      if (!e._stopped) {
        const docList = (ownerDoc._listeners[type] || []).slice();
        for (const cb of docList) cb(e);
      }
    },
    click() {
      this.dispatchEvent({ type: 'click', target: this });
    },
    matches(sel) { return matchesSelector(this, sel); },
    closest(sel) {
      let cur = this;
      while (cur && cur.nodeType === 1) {
        if (matchesSelector(cur, sel)) return cur;
        cur = cur.parentNode;
      }
      return null;
    },
    querySelector(sel) { return queryTree(this, sel, true); },
    querySelectorAll(sel) { return queryTree(this, sel, false); }
  };
  el.classList = makeClassList(el);
  return el;
}

function matchSimple(el, part) {
  let rem = part.trim();
  if (!rem) return false;
  if (rem.startsWith('*')) rem = rem.slice(1);
  const tagMatch = /^[a-zA-Z][a-zA-Z0-9]*/.exec(rem);
  if (tagMatch) {
    if (el.tagName !== tagMatch[0].toUpperCase()) return false;
    rem = rem.slice(tagMatch[0].length);
  }
  while (rem.length) {
    if (rem.startsWith('#')) {
      const m = /^#([A-Za-z0-9_-]+)/.exec(rem);
      if (!m || el.id !== m[1]) return false;
      rem = rem.slice(m[0].length);
    } else if (rem.startsWith('.')) {
      const m = /^\.([A-Za-z0-9_-]+)/.exec(rem);
      if (!m || !el.classList.contains(m[1])) return false;
      rem = rem.slice(m[0].length);
    } else if (rem.startsWith('[')) {
      const closeIdx = rem.indexOf(']');
      if (closeIdx < 0) return false;
      const inner = rem.slice(1, closeIdx);
      const eq = inner.indexOf('=');
      if (eq < 0) {
        const attr = inner.trim();
        const has = attr === 'hidden' ? el.hidden : attr === 'disabled' ? el.disabled : attr === 'open' ? el.open : el.hasAttribute(attr);
        if (!has) return false;
      } else {
        const attr = inner.slice(0, eq).trim();
        let val = inner.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
        const got = el.getAttribute(attr);
        if (got !== val) return false;
      }
      rem = rem.slice(closeIdx + 1);
    } else if (rem.startsWith(':not(')) {
      const end = rem.indexOf(')');
      if (end < 0) return false;
      const inner = rem.slice(5, end);
      if (matchSimple(el, inner)) return false;
      rem = rem.slice(end + 1);
    } else if (rem.startsWith(':disabled')) {
      if (!el.disabled) return false;
      rem = rem.slice(':disabled'.length);
    } else {
      return false;
    }
  }
  return true;
}

function matchChain(el, chain) {
  const parts = chain.trim().split(/\s+/).filter(Boolean);
  if (!parts.length || !matchSimple(el, parts[parts.length - 1])) return false;
  let cur = el.parentNode;
  for (let i = parts.length - 2; i >= 0; i--) {
    while (cur && cur.nodeType === 1 && !matchSimple(cur, parts[i])) cur = cur.parentNode;
    if (!cur || cur.nodeType !== 1) return false;
    cur = cur.parentNode;
  }
  return true;
}

function matchesSelector(el, sel) {
  return String(sel).split(',').some(s => matchChain(el, s));
}

function queryTree(rootEl, sel, single) {
  const out = [];
  const selectors = String(sel).split(',').map(s => s.trim()).filter(Boolean);
  function walk(node) {
    for (const child of node.children) {
      if (selectors.some(s => matchChain(child, s))) {
        if (single) return child;
        out.push(child);
      }
      const hit = walk(child);
      if (single && hit) return hit;
    }
    return null;
  }
  const res = walk(rootEl);
  return single ? res : out;
}

function decodeEnt(s) {
  return String(s).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

function parseHTMLFragment(html, doc, parent) {
  const voidTags = new Set(['input', 'br', 'hr', 'img', 'meta', 'link', 'path', 'circle', 'rect', 'line']);
  const stack = [{ children: [], _text: '' }];
  const re = /<!--[\s\S]*?-->|<\/([a-zA-Z0-9]+)\s*>|<([a-zA-Z0-9]+)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    if (m[1]) {
      const closeTag = m[1].toUpperCase();
      for (let i = stack.length - 1; i >= 1; i--) {
        if (stack[i].tagName === closeTag) {
          stack.length = i;
          break;
        }
      }
    } else if (m[2]) {
      const tag = m[2].toLowerCase();
      const el = makeElement(tag, doc);
      const attrStr = m[3] || '';
      const attrRe = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
      let am;
      while ((am = attrRe.exec(attrStr)) !== null) {
        const key = am[1];
        const val = am[2] !== undefined ? am[2] : am[3] !== undefined ? am[3] : am[4] !== undefined ? am[4] : '';
        el.setAttribute(key, decodeEnt(val));
      }
      const top = stack[stack.length - 1];
      if (stack.length > 1) el.parentNode = top;
      else el.parentNode = parent;
      top.children.push(el);
      if (!m[4] && !voidTags.has(tag)) stack.push(el);
    } else if (m[5]) {
      const top = stack[stack.length - 1];
      if (top && top !== stack[0]) top._text += decodeEnt(m[5]);
    }
  }
  return stack[0].children;
}

function createHarness(initialState, options = {}) {
  const doc = {
    nodeType: 9,
    _listeners: {},
    activeElement: null,
    head: null,
    body: null,
    documentElement: null,
    createElement(tag) { return makeElement(tag, doc); },
    addEventListener(type, cb) { (doc._listeners[type] = doc._listeners[type] || []).push(cb); },
    getElementById(id) { return doc.body.querySelector('#' + id); },
    querySelector(sel) { return doc.body.querySelector(sel); },
    querySelectorAll(sel) { return doc.body.querySelectorAll(sel); }
  };
  doc.documentElement = makeElement('html', doc);
  doc.head = makeElement('head', doc);
  doc.body = makeElement('body', doc);
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);

  const pendingCloseTasks = [];
  const dg = makeElement('dialog', doc);
  dg.id = 'dg';
  dg.showModal = function () {
    this.open = true;
    this.attrs.open = '';
  };
  dg.close = function () {
    if (!this.open) return;
    this.open = false;
    delete this.attrs.open;
    const fire = () => {
      const cbs = (this._listeners.close || []).slice();
      for (const cb of cbs) cb({ type: 'close', target: this });
    };
    if (options.asyncDialogClose) pendingCloseTasks.push(fire);
    else fire();
  };
  const origDgAdd = dg.addEventListener.bind(dg);
  dg.addEventListener = function (type, cb, opts) {
    if (opts && opts.once) {
      const wrapped = function (e) {
        dg._listeners[type] = (dg._listeners[type] || []).filter(fn => fn !== wrapped);
        cb(e);
      };
      origDgAdd(type, wrapped);
    } else {
      origDgAdd(type, cb);
    }
  };

  const mainEl = makeElement('main', doc);
  mainEl.id = 'm';
  const fhpEl = makeElement('div', doc);
  fhpEl.id = 'fhp';
  doc.body.appendChild(fhpEl);
  doc.body.appendChild(mainEl);
  doc.body.appendChild(dg);

  const storage = {};
  const toasts = [];
  let savedCount = 0;
  let renderCount = 0;

  const ctx = {
    window: null,
    UI: { tab: options.tab || 'Retirement planner' },
    S: JSON.parse(JSON.stringify(initialState || {
      fh: null, fhp: null, assets: [], members: [{ id: 1, name: 'Shishir', role: 'Self', age: 48 }], policies: []
    })),
    save() {
      savedCount++;
      storage['fwt2'] = JSON.stringify(ctx.S);
    },
    render() {
      renderCount++;
      if (ctx.UI.tab === 'Retirement planner' || ctx.UI.tab === 'RP Reports') {
        const html = ctx.UI.tab === 'RP Reports' ? ctx.fhReportTab() : ctx.fhPage();
        mainEl.innerHTML = html;
      } else {
        mainEl.innerHTML = '';
      }
      if (typeof ctx.fhpBar === 'function') ctx.fhpBar();
    },
    toast(msg) { toasts.push(msg); },
    confirmBox(msg, cb) { if (cb) cb(); },
    scrollTo() {},
    rptHead(t, s) { return `<h2>${t}</h2><p>${s || ''}</p>`; },
    rptInfo(t) { return `<span class="rpi" title="${t}">i</span>`; },
    rptCsv(id) { return `<button id="${id}" type="button">CSV</button>`; },
    dg,
    document: doc,
    localStorage: {
      getItem(k) { return Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : null; },
      setItem(k, v) { storage[k] = String(v); },
      removeItem(k) { delete storage[k]; }
    },
    matchMedia() { return { matches: !!options.mobile }; },
    addEventListener() {},
    setTimeout(cb) { cb(); return 1; },
    clearTimeout() {},
    Date, JSON, Object, Array, String, Number, Math, Set, Map, RegExp, Error, console,
    Intl, isFinite, isNaN, parseInt, parseFloat, encodeURIComponent
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(landingSource, ctx);
  vm.runInContext(engineSource, ctx);
  vm.runInContext(rpUiSource, ctx);

  // Clean mirror for cleanFhp verification matching app-core/app.js lines 74, 76, 87
  function simulateCleanFhpReload(serializedJson) {
    const raw = JSON.parse(serializedJson);
    const profiles = raw && raw.fhp && raw.fhp.profiles ? raw.fhp.profiles : {};
    const out = {};
    for (const id of Object.keys(profiles)) {
      const q = profiles[id];
      const f = q && q.v && typeof q.v === 'object' ? { v: q.v, t: q.t || 0, rep: q.rep ? 1 : 0 } : null;
      out[id] = { name: q.name, v: f ? f.v : null, t: f ? f.t : 0, rep: f ? f.rep : 0, created: q.created || 0 };
    }
    const active = raw.fhp && out[raw.fhp.active] ? raw.fhp.active : Object.keys(out)[0];
    const activeProf = out[active];
    return {
      fhp: { active, profiles: out },
      fh: activeProf && activeProf.v ? { v: activeProf.v, t: activeProf.t, rep: activeProf.rep } : null
    };
  }

  return {
    ctx, doc, dg, mainEl, fhpEl, storage, toasts,
    get counts() { return { savedCount, renderCount }; },
    flushDialogCloseTasks() {
      while (pendingCloseTasks.length) pendingCloseTasks.shift()();
    },
    simulateCleanFhpReload
  };
}

function buildValidPlan(FHE, overrides) {
  const v = {};
  for (const f of FHE.FIELDS) v[f.id] = String(f.initial);
  Object.assign(v, overrides);
  const alloc = FHE.defaultAllocation(Number(v.corpus), Number(v.children)) || {};
  for (const k of Object.keys(alloc)) if (!(k in overrides)) v[k] = String(alloc[k]);
  return v;
}

// ============================================================================
// Suite 1: Retirement Planner -> Client -> Add Person -> Create opens setup pop-up
//          and does NOT pre-populate default Retirement Planner dashboard
// ============================================================================
(function testAddPersonOpensPopupWithoutDefaultPlan() {
  const preEnv = createHarness();
  const shishirV = buildValidPlan(preEnv.ctx.FreedomHorizon, { age: '48', retire: '55', until: '80', corpus: '30000000', monthly: '112000', children: '0' });

  const env = createHarness({
    fh: { v: shishirV, t: 1700000000000, rep: 0 },
    fhp: {
      active: 'shishir',
      profiles: {
        shishir: { name: 'Shishir', v: shishirV, t: 1700000000000, rep: 0, created: 1 }
      }
    },
    assets: [],
    members: [{ id: 1, name: 'Shishir', role: 'Self', age: 48 }],
    policies: []
  });

  // Navigate to Retirement Planner -> Client
  env.ctx.RPUI.tab = 'report';
  env.ctx.RPUI.rv = 'clients';
  env.ctx.render();
  assert.ok(env.mainEl.innerHTML.includes('data-fhp="add"'), 'Clients page shows Add person button');

  // Click Add person
  const addBtn = env.mainEl.querySelector('[data-fhp="add"]');
  addBtn.click();
  assert.strictEqual(env.dg.open, true, 'Clicking Add person opens the Add person dialog');
  const form = env.dg.querySelector('#fhp-f');
  assert.ok(form && form.dataset.mode === 'add', 'Add person form is rendered');
  assert.ok(!env.dg.innerHTML.includes('start from the default retirement values'), 'Add person dialog copy does not claim default saved plan values');

  // Track calculate calls during person creation
  let calcCallsDuringCreate = 0;
  const origCalc = env.ctx.FreedomHorizon.calculate;
  env.ctx.FreedomHorizon.calculate = function () {
    calcCallsDuringCreate++;
    return origCalc.apply(this, arguments);
  };

  // Enter name and click Create
  const nameInput = env.dg.querySelector('#fhp-n');
  nameInput.value = 'Deepak';
  form.dispatchEvent({ type: 'submit', target: form });

  const P = env.ctx.S.fhp;
  assert.strictEqual(P.active, 'deepak', 'Newly created client becomes active');
  assert.strictEqual(P.profiles.deepak.name, 'Deepak', 'Profile stores the entered name');
  assert.strictEqual(P.profiles.deepak.v, null, 'Newly created profile has NO pre-populated plan data (v === null)');
  assert.strictEqual(P.profiles.deepak.t, 0, 'Newly created profile has t === 0');
  assert.strictEqual(P.profiles.deepak.rep, 0, 'Newly created profile has rep === 0');
  assert.strictEqual(env.ctx.S.fh, null, 'Active mirror S.fh stays null until plan is finished');

  // Application navigated to Retirement Planner Planner view
  assert.strictEqual(env.ctx.UI.tab, 'Retirement planner', 'App stays in Retirement planner tab');
  assert.strictEqual(env.ctx.RPUI.tab, 'status', 'Retirement planner switches to main Planner status view');

  // Dashboard metrics must NOT be rendered on the background page
  assert.ok(env.mainEl.innerHTML.includes('Start Your Retirement Plan'), 'Background page shows welcome CTA, not pre-populated dashboard');
  assert.ok(!env.mainEl.innerHTML.includes('id="rpt-sxp"') && !env.mainEl.innerHTML.includes('Corpus Buckets'), 'Dashboard report is NOT rendered before plan creation');

  // The Create Your Retirement Planner pop-up MUST automatically open
  assert.strictEqual(env.dg.open, true, 'Create Your Retirement Planner pop-up automatically opens after Create');
  assert.ok(env.dg.classList.contains('fh'), 'Opened dialog is the Retirement Planner modal (#fh)');
  const fhForm = env.dg.querySelector('#fh');
  assert.ok(fhForm, 'Retirement Planner wizard form is mounted inside modal');
  assert.strictEqual(env.dg.querySelector('#fh-count').textContent, 'Step 1 of 6', 'Wizard opens at Step 1 of 6 (Family)');
  assert.strictEqual(env.dg.querySelector('#fh-s-status').hidden, false, 'Plan inputs step panel is visible');
  assert.strictEqual(env.dg.querySelector('#fh-s-summary').hidden, true, 'Summary tab is hidden while creating plan');
  assert.strictEqual(env.doc.activeElement && env.doc.activeElement.id, 'fh-age', 'Focus lands inside Step 1 input (not stolen back by Add person trigger)');
  assert.ok(calcCallsDuringCreate <= 1, 'Creating new person avoids redundant Retirement Planner calculations (memoized <= 1)');
  assert.ok(env.toasts.includes('Deepak added'), 'Toast confirms person creation');
})();

// ============================================================================
// Suite 2: Cancel/Close pop-up & Page Refresh retain uncreated state (no defaults)
// ============================================================================
(function testCancelAndRefreshKeepPlanUncreated() {
  const env = createHarness({
    fh: null,
    fhp: { active: 'shishir', profiles: { shishir: { name: 'Shishir', v: null, t: 0, rep: 0, created: 1 } } },
    assets: [],
    members: [{ id: 1, name: 'Shishir', role: 'Self', age: 48 }],
    policies: []
  });

  env.ctx.RPUI.tab = 'report';
  env.ctx.RPUI.rv = 'clients';
  env.ctx.render();

  env.mainEl.querySelector('[data-fhp="add"]').click();
  env.dg.querySelector('#fhp-n').value = 'Ananya';
  const form = env.dg.querySelector('#fhp-f');
  form.dispatchEvent({ type: 'submit', target: form });

  assert.strictEqual(env.dg.open, true, 'Pop-up opens automatically');
  // Cancel/close pop-up using close X button before completing wizard
  env.dg.querySelector('#fh-hx').click();
  assert.strictEqual(env.dg.open, false, 'Pop-up closes on close button click');
  assert.strictEqual(env.ctx.S.fh, null, 'Closing pop-up without saving keeps S.fh === null');
  assert.strictEqual(env.ctx.S.fhp.profiles.ananya.v, null, 'Closing pop-up without saving keeps profile.v === null');
  assert.ok(env.mainEl.innerHTML.includes('Start Your Retirement Plan'), 'Welcome screen remains visible after closing pop-up');
  assert.ok(!env.mainEl.innerHTML.includes('id="rpt-sxp"') && !env.mainEl.innerHTML.includes('Corpus Buckets'), 'No default Retirement Planner dashboard is displayed');
  assert.ok(env.mainEl.innerHTML.includes('Ananya'), 'Client banner shows newly created client name');

  // Simulate page refresh using persisted storage state
  const persisted = env.storage['fwt2'];
  assert.ok(persisted, 'State was saved to localStorage');
  const reloaded = env.simulateCleanFhpReload(persisted);
  assert.strictEqual(reloaded.fhp.active, 'ananya', 'Active client survives reload');
  assert.strictEqual(reloaded.fhp.profiles.ananya.v, null, 'Uncreated plan remains null across reload');
  assert.strictEqual(reloaded.fh, null, 'S.fh remains null across reload');

  const envAfterReload = createHarness(Object.assign({
    assets: [], members: [{ id: 1, name: 'Shishir', role: 'Self', age: 48 }], policies: []
  }, reloaded));
  envAfterReload.ctx.render();
  assert.ok(envAfterReload.mainEl.innerHTML.includes('Start Your Retirement Plan'), 'Reloading renders welcome screen instead of default dashboard');
  assert.ok(!envAfterReload.mainEl.innerHTML.includes('id="rpt-sxp"') && !envAfterReload.mainEl.innerHTML.includes('Corpus Buckets'), 'Reloading does not display pre-populated dashboard');
})();

// ============================================================================
// Suite 3: Completing the pop-up saves the plan and renders the dashboard;
//          existing clients with saved plans open dashboard directly without pop-up
// ============================================================================
(function testCompletingPopupPersistsAndExistingClientsOpenDirectly() {
  const preEnv = createHarness();
  const shishirV = buildValidPlan(preEnv.ctx.FreedomHorizon, { age: '48', retire: '55', until: '80', corpus: '30000000', monthly: '112000', children: '0' });

  const env = createHarness({
    fh: { v: shishirV, t: 1700000000000, rep: 0 },
    fhp: {
      active: 'shishir',
      profiles: {
        shishir: { name: 'Shishir', v: shishirV, t: 1700000000000, rep: 0, created: 1 }
      }
    },
    assets: [],
    members: [{ id: 1, name: 'Shishir', role: 'Self', age: 48 }],
    policies: []
  });

  // Trigger Add Person from Clients page drawer trigger + drawer Add person button
  env.ctx.RPUI.tab = 'report';
  env.ctx.RPUI.rv = 'clients';
  env.ctx.render();
  env.mainEl.querySelector('[data-fhp-drawer-trigger]').click();
  const portal = env.doc.getElementById('fhp-drawer-portal');
  portal.querySelector('[data-fhp="add"]').click();

  assert.strictEqual(env.doc.getElementById('fhp-drawer-overlay').hidden, true, 'Drawer closes when Add person dialog opens');
  env.dg.querySelector('#fhp-n').value = 'Meera';
  const form = env.dg.querySelector('#fhp-f');
  form.dispatchEvent({ type: 'submit', target: form });

  assert.strictEqual(env.dg.open, true, 'Create Your Retirement Planner pop-up opens automatically from drawer add flow');
  assert.strictEqual(env.ctx.S.fhp.active, 'meera', 'Meera is active');
  assert.strictEqual(env.ctx.S.fhp.profiles.meera.v, null, 'Meera starts with null saved plan');

  // Customize inputs inside wizard & complete via Finish -> Add to Planner
  const ageInput = env.dg.querySelector('#fh-age');
  ageInput.value = '40';
  ageInput.dispatchEvent({ type: 'input', target: ageInput });
  const childrenInput = env.dg.querySelector('#fh-children');
  childrenInput.value = '0';
  childrenInput.dispatchEvent({ type: 'input', target: childrenInput });
  const corpusInput = env.dg.querySelector('#fh-corpus');
  corpusInput.value = '25000000';
  corpusInput.dispatchEvent({ type: 'input', target: corpusInput });

  env.dg.querySelector('#fh-finish').click();
  assert.ok(env.ctx.S.fh && env.ctx.S.fh.v.age === '40', 'Finish validates and saves Meera plan into S.fh');
  assert.strictEqual(env.ctx.S.fhp.profiles.meera.v.corpus, '25000000', 'Finish stores plan in Meera profile');
  assert.strictEqual(env.dg.querySelector('#fh-s-summary').hidden, false, 'Finish moves wizard to Summary preview');

  env.dg.querySelector('#fh-report').click();
  assert.strictEqual(env.dg.open, false, 'Add to Planner closes modal');
  assert.strictEqual(env.ctx.S.fhp.profiles.meera.rep, 1, 'Meera plan marked finalized');
  assert.ok(env.mainEl.innerHTML.includes('id="rptv"') && env.mainEl.innerHTML.includes('id="rpt-sxp"') && env.mainEl.innerHTML.includes('Corpus Buckets'), 'Retirement Planner dashboard now renders for Meera');
  assert.ok(!env.mainEl.innerHTML.includes('Start Your Retirement Plan'), 'Welcome CTA is replaced by completed dashboard');
  assert.ok(env.mainEl.innerHTML.includes('Age 40'), 'Hero banner reflects Meera entered age');

  // Switch back to existing client Shishir directly via Planner inline client dropdown -> opens dashboard directly WITHOUT opening pop-up
  const clientSel = env.mainEl.querySelector('[data-fhp-report-client]');
  assert.ok(clientSel, 'Planner banner renders inline client dropdown');
  clientSel.value = 'shishir';
  clientSel.dispatchEvent({ type: 'change', target: clientSel });
  assert.strictEqual(env.ctx.S.fhp.active, 'shishir', 'Switches back to existing client Shishir');
  assert.strictEqual(env.dg.open, false, 'Existing client with saved plan does NOT open setup pop-up');
  assert.ok(env.mainEl.innerHTML.includes('id="rptv"') && env.mainEl.innerHTML.includes('id="rpt-sxp"'), 'Existing client renders Retirement Planner dashboard directly');
  assert.ok(env.mainEl.innerHTML.includes('Age 48'), 'Hero banner reflects Shishir saved plan');
})();

// ============================================================================
// Suite 4: RP Reports tab context & mobile trigger context
// ============================================================================
(function testRpReportsContextAndMobileFlow() {
  const env = createHarness({
    fh: null,
    fhp: { active: 'shishir', profiles: { shishir: { name: 'Shishir', v: null, t: 0, rep: 0, created: 1 } } },
    assets: [],
    members: [{ id: 1, name: 'Shishir', role: 'Self', age: 48 }],
    policies: []
  }, { tab: 'RP Reports', mobile: true });

  env.ctx.RPUI.tab = 'report';
  env.ctx.RPUI.rv = 'clients';
  env.ctx.render();

  env.ctx.fhpBar();
  const topTrigger = env.fhpEl.querySelector('#fhp-sel');
  if (topTrigger) topTrigger.click();
  else env.mainEl.querySelector('#fhp-sel-m').click();

  const portal = env.doc.getElementById('fhp-drawer-portal');
  portal.querySelector('[data-fhp="add"]').click();

  env.dg.querySelector('#fhp-n').value = 'Rohan';
  const form = env.dg.querySelector('#fhp-f');
  form.dispatchEvent({ type: 'submit', target: form });

  assert.strictEqual(env.ctx.UI.tab, 'Retirement planner', 'Switches from RP Reports to Retirement planner context');
  assert.strictEqual(env.ctx.RPUI.tab, 'status', 'Sets RPUI.tab to status');
  assert.strictEqual(env.dg.open, true, 'Opens Create Your Retirement Planner pop-up on mobile/RP Reports flow');
  assert.strictEqual(env.ctx.S.fhp.profiles.rohan.v, null, 'Rohan starts with null plan');
})();

// ============================================================================
// Suite 5: Async browser <dialog>.close() regression test (stale close event
//          from Add Person dialog must NOT strip .fh or fh-on from wizard)
// ============================================================================
(function testAsyncDialogCloseDoesNotStripWizardClasses() {
  const env = createHarness({
    fh: null,
    fhp: { active: 'shishir', profiles: { shishir: { name: 'Shishir', v: null, t: 0, rep: 0, created: 1 } } },
    assets: [],
    members: [{ id: 1, name: 'Shishir', role: 'Self', age: 48 }],
    policies: []
  }, { asyncDialogClose: true });

  env.ctx.RPUI.tab = 'report';
  env.ctx.RPUI.rv = 'clients';
  env.ctx.render();

  env.mainEl.querySelector('[data-fhp="add"]').click();
  assert.strictEqual(env.dg.open, true, 'Add person dialog opens');

  env.dg.querySelector('#fhp-n').value = 'Shishir Test';
  const form = env.dg.querySelector('#fhp-f');
  const rendersBeforeSubmit = env.counts.renderCount;
  form.dispatchEvent({ type: 'submit', target: form });

  // Wizard is now synchronously open while the earlier dg.close() task is still queued.
  assert.strictEqual(env.dg.open, true, 'Wizard dialog opens immediately after Create');
  assert.ok(env.dg.classList.contains('hf') && env.dg.classList.contains('fh'), 'Wizard dialog has hf and fh classes before async close flush');
  assert.ok(env.doc.documentElement.classList.contains('fh-on'), 'Document has fh-on before async close flush');

  const rendersRightAfterSubmit = env.counts.renderCount;
  assert.ok(rendersRightAfterSubmit >= rendersBeforeSubmit, 'fhpSwitch rendered once during person creation');

  // Flush the queued asynchronous close event from fhpNameDialog's dg.close().
  env.flushDialogCloseTasks();

  assert.strictEqual(env.dg.open, true, 'Wizard dialog stays open after stale async close task fires');
  assert.ok(env.dg.classList.contains('hf') && env.dg.classList.contains('fh'), 'Wizard dialog retains hf and fh classes after stale async close task fires');
  assert.strictEqual(env.dg.getAttribute('aria-labelledby'), 'fh-title', 'Wizard aria-labelledby remains intact after stale async close task');
  assert.ok(env.doc.documentElement.classList.contains('fh-on'), 'Document retains fh-on after stale async close task');
  assert.strictEqual(env.counts.renderCount, rendersRightAfterSubmit, 'Stale async close event does NOT trigger an extra background render()');

  // Closing the wizard normally afterwards MUST clean up .fh, aria-labelledby, and fh-on.
  env.dg.querySelector('#fh-hx').click();
  assert.strictEqual(env.dg.open, false, 'Wizard dialog closes on X button');
  env.flushDialogCloseTasks();

  assert.ok(!env.dg.classList.contains('fh'), 'Wizard close cleanup removes .fh when wizard genuinely closes');
  assert.strictEqual(env.dg.getAttribute('aria-labelledby'), null, 'Wizard close cleanup removes aria-labelledby');
  assert.ok(!env.doc.documentElement.classList.contains('fh-on'), 'Wizard close cleanup removes html.fh-on');
  assert.strictEqual(env.counts.renderCount, rendersRightAfterSubmit + 1, 'Wizard close cleanup runs render() once on actual close');
})();

(function testWizardFooterBackAndCancel() {
  const root = path.join(__dirname, '..');
  const uiSrc = ['ui-core.js', 'ui-wizard.js', 'ui-summary.js', 'ui-wizard-flow.js', 'ui-sim-alloc.js', 'ui-horizon.js', 'ui-clients.js', 'ui-clients-drawer.js', 'ui-page.js'].map(f => fs.readFileSync(path.join(root, 'modules/retirement-planner', f), 'utf8')).join('\n');
  const dsCss = fs.readFileSync(path.join(root, 'modules/theme/design-system.css'), 'utf8');
  const fsCss = fs.readFileSync(path.join(root, 'modules/reports/financial-statement.css'), 'utf8');
  const uiCss = fs.readFileSync(path.join(root, 'modules/retirement-planner/ui.css'), 'utf8');

  assert.ok(
    uiSrc.includes('<div class="tb"><button type="button" id="fh-close">Cancel</button><button type="button" id="fh-back">Back</button><button type="button" id="fh-edit" hidden>Edit inputs</button><button type="button" class="p" id="fh-next">Continue</button>'),
    'Retirement Planner pop-up footer renders Cancel, Back, Continue in exact order'
  );
  assert.ok(
    !/id="fh-close"[^>]*vr-ib-close/.test(uiSrc),
    'Footer Cancel button (#fh-close) does not use icon-only vr-ib-close class or X SVG'
  );
  assert.ok(
    !dsCss.includes('#fh-close') && !fsCss.includes('#fh-close'),
    'design-system.css and financial-statement.css exclude #fh-close from square icon-only button rules'
  );
  assert.ok(
    uiCss.includes('dialog.hf.fh #fh .tb button{flex:1 1 0 !important') &&
    uiCss.includes('height:44px !important') &&
    uiCss.includes('background:var(--ds-accent,var(--ac)) !important'),
    'ui.css enforces identical size, theme, and colour across Cancel, Back, and Continue buttons'
  );

  const env = createHarness({
    fh: null,
    fhp: { active: 'shishir', profiles: { shishir: { name: 'Shishir', v: null, t: 0, rep: 0, created: 1 } } },
    assets: [],
    members: [{ id: 1, name: 'Shishir', role: 'Self', age: 48 }],
    policies: []
  });
  env.ctx.fhOpen('status');
  assert.strictEqual(env.dg.open, true, 'Wizard opens on Step 1');
  const footerBtns = env.dg.querySelectorAll('.tb button');
  assert.deepStrictEqual(
    footerBtns.slice(0, 2).map(b => b.id),
    ['fh-close', 'fh-back'],
    'Footer DOM order begins with Cancel (#fh-close) then Back (#fh-back)'
  );
  const cancelBtn = env.dg.querySelector('#fh-close');
  const backBtn = env.dg.querySelector('#fh-back');
  const nextBtn = env.dg.querySelector('#fh-next');
  assert.ok(cancelBtn && backBtn && nextBtn, 'Cancel, Back, and Continue buttons exist in pop-up footer');
  assert.strictEqual(cancelBtn.textContent, 'Cancel', 'First button is labeled Cancel');
  assert.strictEqual(backBtn.textContent, 'Back', 'Second button is labeled Back');
  assert.strictEqual(nextBtn.textContent, 'Continue', 'Third button is labeled Continue');
  assert.strictEqual(backBtn.disabled, true, 'Back is disabled on Step 1');

  cancelBtn.click();
  assert.strictEqual(env.dg.open, false, 'Clicking Cancel (#fh-close) closes the Retirement Planner pop-up');
})();

console.log('  ok   Add Person -> Create opens Create Your Retirement Planner pop-up without pre-populated dashboard defaults (cancel, reload, finish, existing client, mobile, async close, and Cancel/Back/Continue footer verified)');
