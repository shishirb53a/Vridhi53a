#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.join(__dirname, '..');
const gppJs = fs.readFileSync(path.join(root, 'modules/goal-planner-clients/goal-planner-clients.js'), 'utf8');
const famJs = fs.readFileSync(path.join(root, 'modules/family-management/family-management.js'), 'utf8');
const appJs = fs.readFileSync(path.join(root, 'modules/app-core/app.js'), 'utf8');
const vodJs = fs.readFileSync(path.join(root, 'modules/value-on-date/value-on-date.js'), 'utf8');
const rpEngJs = fs.readFileSync(path.join(root, 'modules/retirement-planner/engine.js'), 'utf8');
const rpUiJs = ['ui-core.js', 'ui-wizard.js', 'ui-summary.js', 'ui-wizard-flow.js', 'ui-sim-alloc.js', 'ui-horizon.js', 'ui-clients.js', 'ui-clients-drawer.js', 'ui-page.js'].map(f => fs.readFileSync(path.join(root, 'modules/retirement-planner', f), 'utf8')).join('\n');
const landingJs = fs.readFileSync(path.join(root, 'modules/landing/landing.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'modules/goal-planner-clients/client-compare.css'), 'utf8');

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
    get value() {
      if (this._value !== undefined) return this._value;
      return '';
    },
    set value(v) { this._value = String(v == null ? '' : v); },
    get textContent() { return this._text || this.children.map(c => c.textContent).join(''); },
    set textContent(v) { this._text = String(v == null ? '' : v); this.children = []; },
    get innerHTML() { return this._html; },
    set innerHTML(html) {
      this._html = String(html == null ? '' : html);
      this._text = '';
      this.children = parseHTMLFragment(this._html, ownerDoc, this);
    },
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
    appendChild(child) { child.parentNode = this; this.children.push(child); return child; },
    append(...nodes) { for (const n of nodes) if (n && typeof n === 'object') this.appendChild(n); },
    replaceChildren(...nodes) {
      this.children = []; this._text = '';
      for (const n of nodes) {
        if (typeof n === 'string') this._text += n;
        else if (n && typeof n === 'object') this.appendChild(n);
      }
    },
    focus() { ownerDoc.activeElement = this; },
    select() {},
    scrollIntoView() {},
    addEventListener(type, cb) { (this._listeners[type] = this._listeners[type] || []).push(cb); },
    removeEventListener(type, cb) { if (this._listeners[type]) this._listeners[type] = this._listeners[type].filter(fn => fn !== cb); },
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
    click() { this.dispatchEvent({ type: 'click', target: this }); },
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
  if (tagMatch) { if (el.tagName !== tagMatch[0].toUpperCase()) return false; rem = rem.slice(tagMatch[0].length); }
  while (rem.length) {
    if (rem.startsWith('#')) {
      const m = /^#([A-Za-z0-9_-]+)/.exec(rem); if (!m || el.id !== m[1]) return false; rem = rem.slice(m[0].length);
    } else if (rem.startsWith('.')) {
      const m = /^\.([A-Za-z0-9_-]+)/.exec(rem); if (!m || !el.classList.contains(m[1])) return false; rem = rem.slice(m[0].length);
    } else if (rem.startsWith('[')) {
      const closeIdx = rem.indexOf(']'); if (closeIdx < 0) return false;
      const inner = rem.slice(1, closeIdx), eq = inner.indexOf('=');
      if (eq < 0) {
        const attr = inner.trim();
        const has = attr === 'hidden' ? el.hidden : attr === 'disabled' ? el.disabled : attr === 'open' ? el.open : el.hasAttribute(attr);
        if (!has) return false;
      } else {
        const attr = inner.slice(0, eq).trim();
        let val = inner.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
        if (el.getAttribute(attr) !== val) return false;
      }
      rem = rem.slice(closeIdx + 1);
    } else return false;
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

function matchesSelector(el, sel) { return String(sel).split(',').some(s => matchChain(el, s)); }
function queryTree(rootEl, sel, single) {
  const out = [], selectors = String(sel).split(',').map(s => s.trim()).filter(Boolean);
  function walk(node) {
    for (const child of node.children) {
      if (selectors.some(s => matchChain(child, s))) { if (single) return child; out.push(child); }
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
      for (let i = stack.length - 1; i >= 1; i--) { if (stack[i].tagName === closeTag) { stack.length = i; break; } }
    } else if (m[2]) {
      const tag = m[2].toLowerCase(), el = makeElement(tag, doc), attrStr = m[3] || '';
      const attrRe = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
      let am;
      while ((am = attrRe.exec(attrStr)) !== null) {
        const val = am[2] !== undefined ? am[2] : am[3] !== undefined ? am[3] : am[4] !== undefined ? am[4] : '';
        el.setAttribute(am[1], decodeEnt(val));
      }
      const top = stack[stack.length - 1];
      el.parentNode = stack.length > 1 ? top : parent;
      top.children.push(el);
      if (!m[4] && !voidTags.has(tag)) stack.push(el);
    } else if (m[5]) {
      const top = stack[stack.length - 1];
      if (top && top !== stack[0]) top._text += decodeEnt(m[5]);
    }
  }
  return stack[0].children;
}

function createDoc() {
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
  return doc;
}

console.log('Running Zero-Client Guided Onboarding tests (Goal Planner & Retirement Planner)...');

// 1. Static checks
assert.ok(appJs.includes('gp-profile-setup') && appJs.includes('data-gp-unconfigured') && appJs.includes('Set up your first client goal profile'), 'app.js renders unconfigured Goal Planner setup banner when zero clients exist');
assert.ok(appJs.includes('hasGoalClient') && appJs.includes('delete S.fhp;delete S.gpp'), 'app.js passes hasGoalClient to Family Info and clears client stores on Clear ALL data');
assert.ok(!vodJs.includes("'My portfolio'"), 'value-on-date.js removes hardcoded My portfolio fallback');
assert.ok(css.includes('.gp-profile-banner.gp-profile-setup') && css.includes('.gpp-empty-box'), 'client-compare.css styles zero-client onboarding banner and empty boxes using design tokens');

// 2. Goal Planner: Zero-client state
{
  const doc = createDoc();
  const dg = makeElement('dialog', doc); dg.id = 'dg';
  dg.showModal = function () { this.open = true; this.attrs.open = ''; };
  dg.close = function () {
    if (!this.open) return;
    this.open = false; delete this.attrs.open;
    (this._listeners.close || []).slice().forEach(cb => cb({ type: 'close', target: this }));
  };
  doc.body.appendChild(dg);

  let saves = 0, renders = 0, formCalls = 0;
  const toasts = [];
  const S = {
    members: [{ id: 1, name: 'Self', role: 'Self', age: 48 }],
    start: 2026, end: 2049, ret: 57, retP: 57, hor: 6, goal: 50000000,
    link: false, grat: { basic: 0, svc: 0, rem: 0, cap: 0 }, policies: [], assets: []
  };
  const UI = { tab: 'Dashboard', rv: 'year', q: '', cat: 'All', sel: null, rq: '' };
  const ctx = {
    window: {}, document: doc, S, UI, dg,
    GPP_KEYS: ['members', 'start', 'end', 'ret', 'retP', 'hor', 'goal', 'link', 'grat', 'assets', 'policies'],
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    tr: s => s,
    save: () => { saves++; },
    render: () => { renders++; },
    form: () => { formCalls++; },
    toast: m => { toasts.push(m); },
    confirmBox: () => {},
    MB: (id, name, role, age) => ({ id, name, role, age }),
    DEF: () => ({ start: 2026, end: 2049, ret: 57, retP: 57, hor: 6, goal: 50000000, members: [{ age: 48 }] }),
    f: v => '₹ ' + Math.round(v).toLocaleString('en-IN'),
    cr: v => '₹ ' + (v / 1e7).toFixed(2) + ' Cr',
    Number, String, Object, Array, Math, Date, JSON, isFinite, parseInt, parseFloat, console
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(gppJs, ctx);
  vm.runInContext(famJs, ctx);

  // Zero-client list & bar assertions
  assert.strictEqual(ctx.gppClientList().length, 0, 'First-time user with no assets and no profiles gets empty Goal Planner client list');
  assert.strictEqual(S.gpp, undefined, 'Reading gppClientList() does not fabricate S.gpp default profile');
  assert.strictEqual(ctx.gppActiveName(), '', 'gppActiveName() is empty when zero Goal Planner clients exist');
  assert.strictEqual(ctx.gppClientSelectHTML(), '', 'gppClientSelectHTML() omits report dropdown when zero clients exist');

  const dashHTML = ctx.gppDashClient();
  assert.ok(dashHTML.includes('Add your first client') && !dashHTML.includes('My portfolio'), 'Dashboard client picker prompts Add your first client instead of My portfolio');

  const drawerHTML = ctx.gppDrawerHTML();
  assert.ok(drawerHTML.includes('id="gpp-drawer-overlay" data-gpp-overlay hidden'), 'Goal Planner drawer does NOT auto-open when zero clients exist');
  assert.ok(drawerHTML.includes('gpp-empty-box') && drawerHTML.includes('Start Your Goal Plan'), 'Empty Goal Planner drawer renders guided setup CTA');
  assert.strictEqual(saves, 0, 'Zero-client read calls perform zero save() calls');
  assert.strictEqual(renders, 0, 'Zero-client read calls perform zero render() calls');

  // Family Info unconfigured setup card
  const famHtml = ctx.VRFamily.goalProfileCard({
    state: S, hasGoalClient: false, escape: ctx.esc, formatMoney: ctx.f, formatCrore: ctx.cr
  });
  assert.ok(famHtml.includes('data-gp-unconfigured') && famHtml.includes('data-gpp="add"'), 'Family Info renders guided Goal Profile setup card when zero clients exist');
  assert.ok(!famHtml.includes('48 yrs') && !famHtml.includes('57 yrs') && !famHtml.includes('5.00 Cr'), 'Family Info hides fake 48/57/5.00 Cr defaults when unconfigured');

  // Clicking Start Your Goal Plan opens Add client modal with BLANK inputs and placeholders
  ctx.gppOpenAddClient();
  assert.strictEqual(dg.open, true, 'gppOpenAddClient opens Add client modal');
  const form = dg.querySelector('#gpp-f');
  assert.ok(form && form.dataset.mode === 'add', 'Modal is Add client mode');
  assert.strictEqual(dg.querySelector('#gpp-n').value, '', 'Name input is blank');
  assert.strictEqual(dg.querySelector('#gpp-age').value, '', 'Current age input is blank (not 48)');
  assert.strictEqual(dg.querySelector('#gpp-ret').value, '', 'Target retirement age input is blank (not 57)');
  assert.strictEqual(dg.querySelector('#gpp-goal').value, '', 'Target corpus input is blank (not 5)');
  assert.strictEqual(dg.querySelector('#gpp-age').getAttribute('placeholder'), 'e.g. 35', 'Age input uses placeholder');
  assert.strictEqual(dg.querySelector('#gpp-ret').getAttribute('placeholder'), 'e.g. 60', 'Retirement age input uses placeholder');
  assert.strictEqual(dg.querySelector('#gpp-goal').getAttribute('placeholder'), 'e.g. 5', 'Target corpus input uses placeholder');

  // Submitting blank profile shows validation; submitting real values creates client & opens Add Holding
  form.dispatchEvent({ type: 'submit', target: form });
  assert.strictEqual(dg.open, true, 'Submitting blank name keeps modal open');
  assert.ok(dg.querySelector('#gpp-e').textContent.length > 0, 'Shows validation error');

  dg.querySelector('#gpp-n').value = 'Aarav';
  dg.querySelector('#gpp-age').value = '34';
  dg.querySelector('#gpp-ret').value = '58';
  dg.querySelector('#gpp-goal').value = '6';
  form.dispatchEvent({ type: 'submit', target: form });

  assert.strictEqual(dg.open, false, 'Add client modal closes after valid submit');
  assert.strictEqual(S.gpp.active, 'aarav', 'Created client Aarav becomes active');
  assert.strictEqual(S.members[0].age, 34, 'Entered age persisted');
  assert.strictEqual(S.ret, 58, 'Entered retirement age persisted');
  assert.strictEqual(S.goal, 60000000, 'Entered goal persisted');
  assert.strictEqual(formCalls, 1, 'After creating first Goal Planner client, opens Add Holding modal cleanly');
  assert.strictEqual(saves, 1, 'Creates and switches client with exactly 1 save() call');

  console.log('  PASS: Goal Planner zero-client onboarding hides My portfolio & hardcoded defaults, blanks inputs, and launches Add Holding on submit');
}

// 3. Goal Planner: Legacy account migration
{
  const doc = createDoc();
  const dg = makeElement('dialog', doc); dg.id = 'dg';
  doc.body.appendChild(dg);
  const S = {
    members: [{ id: 1, name: 'Self', role: 'Self', age: 42 }],
    start: 2026, end: 2049, ret: 57, retP: 57, hor: 6, goal: 40000000,
    link: false, grat: { basic: 0, svc: 0, rem: 0, cap: 0 }, policies: [],
    assets: [{ id: 1, name: 'Index Fund', cat: 'Equity', value: 1000000, add: 0, ret: 0.1, yrs: 5 }]
  };
  const ctx = {
    window: {}, document: doc, S, UI: { tab: 'Dashboard', rv: 'year' }, dg,
    GPP_KEYS: ['members', 'start', 'end', 'ret', 'retP', 'hor', 'goal', 'link', 'grat', 'assets', 'policies'],
    esc: s => String(s == null ? '' : s), tr: s => s, save() {}, render() {}, toast() {}, confirmBox() {},
    MB: (id, name, role, age) => ({ id, name, role, age }),
    DEF: () => ({ start: 2026, end: 2049, ret: 57, retP: 57, hor: 6, goal: 50000000, members: [{ age: 48 }] })
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(gppJs, ctx);
  const clients = ctx.gppClientList();
  assert.strictEqual(clients.length, 1, 'Legacy Goal Planner data with existing holdings migrates into 1 profile');
  assert.strictEqual(clients[0].name, 'Primary portfolio', 'Migrated fallback name is Primary portfolio (never My portfolio)');
  console.log('  PASS: Legacy Goal Planner holdings migrate safely without losing data');
}

// 4. Retirement Planner: Zero-client state & Legacy migration
{
  const doc = createDoc();
  const fhpEl = makeElement('div', doc); fhpEl.id = 'fhp';
  const mainEl = makeElement('main', doc); mainEl.id = 'm';
  const dg = makeElement('dialog', doc); dg.id = 'dg';
  dg.showModal = function () { this.open = true; this.attrs.open = ''; };
  dg.close = function () {
    if (!this.open) return;
    this.open = false; delete this.attrs.open;
    (this._listeners.close || []).slice().forEach(cb => cb({ type: 'close', target: this }));
  };
  doc.body.appendChild(fhpEl);
  doc.body.appendChild(mainEl);
  doc.body.appendChild(dg);

  let saves = 0, renders = 0, calcCalls = 0;
  const toasts = [];
  const S = {
    fh: null, fhp: null, assets: [],
    members: [{ id: 1, name: 'Self', role: 'Self', age: 48 }],
    policies: []
  };
  const UI = { tab: 'Retirement planner', rv: 'year' };
  const ctx = {
    window: {}, document: doc, S, UI, dg,
    GP: ['Dashboard', 'Holdings', 'Reports', 'Family'],
    VRPolicy: { hasPayouts: () => false },
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    tr: s => s,
    save: () => { saves++; },
    render: () => {
      renders++;
      mainEl.innerHTML = ctx.fhPage();
      ctx.fhpBar();
    },
    toast: m => { toasts.push(m); },
    confirmBox: (m, cb) => { if (cb) cb(); },
    rptInfo: () => '<i>i</i>',
    rptCsv: id => `<button id="${id}" type="button">CSV</button>`,
    scrollTo() {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    matchMedia: () => ({ matches: false }),
    addEventListener() {},
    setTimeout: cb => { cb(); return 1; },
    clearTimeout() {},
    Date, JSON, Object, Array, String, Number, Math, Set, Map, RegExp, Error, console,
    Intl, isFinite, isNaN, parseInt, parseFloat, encodeURIComponent
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(landingJs, ctx);
  vm.runInContext(rpEngJs, ctx);
  const origCalc = ctx.FreedomHorizon.calculate;
  ctx.FreedomHorizon.calculate = function () { calcCalls++; return origCalc.apply(this, arguments); };
  vm.runInContext(rpUiJs, ctx);

  // Zero-client checks
  assert.strictEqual(ctx.fhpClientList().length, 0, 'First-time user gets empty Retirement Planner client list');
  assert.strictEqual(S.fhp, null, 'Reading fhpClientList() does not fabricate S.fhp My plan profile');
  assert.strictEqual(ctx.fhpClientSelectHTML(), '', 'fhpClientSelectHTML() omits report dropdown when zero clients exist');

  // Drawer does NOT auto-open on 0 clients
  const rpDrawerHtml = ctx.fhpDrawerHTML();
  assert.ok(rpDrawerHtml.includes('id="fhp-drawer-overlay" data-fhp-overlay hidden'), 'Retirement Planner drawer does NOT auto-open when zero clients exist');
  assert.ok(rpDrawerHtml.includes('Start Your Retirement Plan') && rpDrawerHtml.includes('Load 5 sample clients'), 'Empty Retirement Planner drawer shows Add & Sample CTAs');

  // Render Planner tab (status)
  ctx.RPUI.tab = 'status';
  mainEl.innerHTML = ctx.fhPage();
  ctx.fhpBar();
  assert.ok(!mainEl.innerHTML.includes('My plan') && !fhpEl.innerHTML.includes('My plan'), 'Planner screen never displays My plan');
  assert.ok(mainEl.innerHTML.includes('gp-profile-setup') && mainEl.innerHTML.includes('Add your first client'), 'Planner screen shows guided setup card for zero clients');
  assert.ok(mainEl.innerHTML.includes('Start Your Retirement Plan'), 'Welcome CTA Start Your Retirement Plan is shown');
  assert.strictEqual(fhpEl.hidden, true, 'Top #fhp bar stays hidden when setup card handles Client trigger');
  assert.strictEqual(doc.getElementById('fhp-drawer-portal').__fhpLazy, true, 'Portal remains lazy on zero-client Planner render');

  // Render Clients subview
  ctx.RPUI.tab = 'report';
  ctx.RPUI.rv = 'clients';
  const clientsPage = ctx.fhPage();
  assert.ok(clientsPage.includes('Add your first client') && clientsPage.includes('Load 5 sample clients') && !clientsPage.includes('My plan'), 'Clients page renders guided zero-client state without My plan');

  // Render Year-by-year subview
  ctx.RPUI.rv = 'yy';
  const yyEmpty = ctx.fhPage();
  ctx.fhpBar();
  assert.ok(yyEmpty.includes('Add your first client') && yyEmpty.includes('Start Your Retirement Plan') && yyEmpty.includes('Load 5 sample clients') && !yyEmpty.includes('My plan'), 'Year-by-year shows zero-client setup card without My plan');
  assert.strictEqual(fhpEl.hidden, true, 'Top #fhp bar stays hidden on zero-client Year-by-year view');
  assert.strictEqual(calcCalls, 0, 'Rendering zero-client Planner, Clients, and Year-by-year triggers ZERO FreedomHorizon.calculate calls');
  assert.strictEqual(saves, 0, 'Rendering zero-client Retirement Planner triggers ZERO save() calls');

  // Clicking welcome Start Your Retirement Plan prompts for Client Name first
  ctx.RPUI.tab = 'status';
  mainEl.innerHTML = ctx.fhPage();
  const welcomeBtn = mainEl.querySelector('[data-fh-open]');
  assert.ok(welcomeBtn, 'Welcome button [data-fh-open] exists');
  welcomeBtn.click();
  assert.strictEqual(dg.open, true, 'Clicking Start Your Retirement Plan with 0 clients opens modal');
  const addForm = dg.querySelector('#fhp-f');
  assert.ok(addForm && addForm.dataset.mode === 'add', 'Opens Add person client-name modal BEFORE retirement wizard');

  // Canceling keeps zero-client state untouched
  dg.querySelector('#fhp-x').click();
  assert.strictEqual(dg.open, false, 'Cancel closes modal cleanly');
  assert.strictEqual(ctx.fhpClientList().length, 0, 'Canceling name prompt creates zero clients');

  // Entering client name and creating opens Step 1 of 6 wizard
  welcomeBtn.click();
  dg.querySelector('#fhp-n').value = 'Kavya';
  dg.querySelector('#fhp-f').dispatchEvent({ type: 'submit', target: dg.querySelector('#fhp-f') });
  assert.strictEqual(S.fhp.active, 'kavya', 'Kavya becomes active Retirement Planner client');
  assert.strictEqual(S.fhp.profiles.kavya.v, null, 'New client starts with null saved plan');
  assert.strictEqual(dg.open, true, 'Wizard opens automatically after client creation');
  assert.strictEqual(dg.querySelector('#fh-count').textContent, 'Step 1 of 6', 'Opens Step 1 of 6 Retirement Planner wizard');

  // Loading 5 sample clients from zero-client state activates first sample & populates S.fh
  const savesBeforeSample = saves;
  S.fhp = null; S.fh = null;
  dg.close();
  mainEl.innerHTML = ctx.fhPage();
  const sampleBtn = ctx.fhPage.call(ctx) && mainEl.querySelector('[data-fhp="add"]');
  assert.ok(sampleBtn, 'Setup add button present');
  ctx.RPUI.tab = 'report'; ctx.RPUI.rv = 'yy';
  mainEl.innerHTML = ctx.fhPage();
  mainEl.querySelector('[data-fhp="samples"]').click();
  assert.strictEqual(Object.keys(S.fhp.profiles).length, 5, 'Load 5 sample clients adds all 5 samples from zero-client state');
  assert.strictEqual(S.fhp.active, 'shishir', 'First sample client becomes active');
  assert.ok(S.fh && S.fh.v && S.fh.v.age === '48', 'Active S.fh syncs immediately when loading samples from zero-client state');
  assert.strictEqual(saves, savesBeforeSample + 1, 'Loading sample clients calls save() once');

  // Legacy migration test
  const v = {};
  for (const f of ctx.FreedomHorizon.FIELDS) v[f.id] = String(f.initial);
  const a = ctx.FreedomHorizon.defaultAllocation(Number(v.corpus), Number(v.children)) || {};
  for (const k of Object.keys(a)) v[k] = String(a[k]);
  S.fhp = null;
  S.fh = { v, t: 999, rep: 1 };
  const legacyList = ctx.fhpClientList();
  assert.strictEqual(legacyList.length, 1, 'Legacy S.fh plan migrates into 1 profile');
  assert.strictEqual(legacyList[0].name, 'Primary plan', 'Migrated fallback uses Primary plan (never My plan)');

  console.log('  PASS: Retirement Planner zero-client onboarding avoids My plan, prompts client name before wizard, loads samples cleanly, and migrates legacy S.fh');
}

console.log('All zero-client onboarding regression tests passed!');
