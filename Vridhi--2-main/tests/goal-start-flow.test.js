#!/usr/bin/env node
'use strict';

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const gppSource = fs.readFileSync(path.join(ROOT, 'modules', 'goal-planner-clients', 'goal-planner-clients.js'), 'utf8');
const appJsSource = fs.readFileSync(path.join(ROOT, 'modules', 'app-core', 'app.js'), 'utf8');
const compareCss = fs.readFileSync(path.join(ROOT, 'modules', 'goal-planner-clients', 'client-compare.css'), 'utf8');
const calcCoreSource = fs.readFileSync(path.join(ROOT, 'modules', 'portfolio-calculations', 'engine.js'), 'utf8');
const policyCoreSource = fs.readFileSync(path.join(ROOT, 'modules', 'policy', 'policy-core.js'), 'utf8');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  PASS:', name);
}

console.log('Running Vriddhi Goal Planner Start Flow & Multi-Plan tests...');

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

  const baseCtx = {
    UI: { tab: 'GoalStart', rv: 'year', cat: 'All', q: '', k: 'name', d: 1 },
    document: doc,
    dg,
    navigator: {},
    localStorage: { getItem: () => null, setItem: () => {} },
    Date, JSON, Object, Array, String, Number, Math, Set, Map, RegExp, Error, Intl, console,
    setTimeout(fn) { fn(); return 1; },
    clearTimeout() {},
    addEventListener() {},
    matchMedia() { return { matches: false }; },
    scrollTo() {}
  };
  baseCtx.window = baseCtx;
  vm.createContext(baseCtx);
  vm.runInContext(calcCoreSource, baseCtx);
  vm.runInContext(policyCoreSource, baseCtx);

  const PC = baseCtx.VRCalcCore;
  const stg = (m, a) => {
    const c = m.cls + a - 1;
    return c <= 12 ? 'School · Class ' + c : 'College · Yr ' + (c - 12);
  };

  baseCtx.GPP_KEYS = ['members', 'start', 'end', 'ret', 'retP', 'hor', 'goal', 'link', 'grat', 'assets', 'policies'];
  baseCtx.CATS = ['Equity', 'Fixed income', 'Retirement', 'Gold / Metal', 'Cash', 'Other'];
  baseCtx.ROLES = ['Self', 'Spouse', 'Child', 'Parent', 'Other'];
  baseCtx.MB = (id, name, role, age, cls = 1, college = 4) => ({ id, name, role, age, cls, college });
  baseCtx.A = (id, name, cat, value, add, ret, yrs, type, madd = 0, amon = 4, edate = '', icr, mfrom = '', mto = '', cmp, yauto, ycnt, ca, ma, kind, yfrom, yto, mat, comments) => {
    const c = ['ppf', 'annual', 'monthly', 'oa'].includes(cmp) ? cmp : (icr ? 'ppf' : 'annual');
    return {
      id, name, cat, value, add, ret, yrs, type, madd, amon, edate, icr: c === 'ppf',
      mfrom, mto, cmp: c, yauto: !!yauto, ycnt: Math.max(0, Math.round(+ycnt || 0)),
      kind: ['monthly', 'yearly', 'both'].includes(kind) ? kind : '',
      yfrom: PC.vm(yfrom), yto: PC.vm(yto), mat: Math.max(0, Math.round(+mat || 0)),
      comments: Array.isArray(comments) ? comments : [], ca: ca || '', ma: ma || ''
    };
  };
  baseCtx.DEF = () => ({
    members: [baseCtx.MB(1, 'Self', 'Self', 40)],
    start: 2026, end: 2049, ret: 57, retP: 57, hor: 6, goal: 50000000,
    link: false, grat: { basic: 0, svc: 0, rem: 0, cap: 2000000 }, policies: [], assets: []
  });
  baseCtx.S = initialS || baseCtx.DEF();
  baseCtx.yrsOf = PC.yrsOf;
  baseCtx.vd = t => (/^\d{4}-\d{2}-\d{2}$/.test(t || '') && !isNaN(new Date(t)) ? t : '');
  baseCtx.esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  baseCtx.cr = n => (Math.abs(n) >= 1e7 ? '\u20b9 ' + (n / 1e7).toFixed(2) + ' Cr' : '\u20b9 ' + Math.round(n).toLocaleString('en-IN'));
  baseCtx.tr = k => k;
  baseCtx.calc = s => {
    calls.calcCount++;
    return PC.calculate(s, { stage: stg, policy: baseCtx.VRPolicy, yearsOf: PC.yrsOf });
  };
  baseCtx.vrReportCalc = () => baseCtx.calc(baseCtx.S);
  baseCtx.ctx = () => {
    const D = baseCtx.vrReportCalc();
    return { D, R: D.rows, r0: D.rows[0], rr: D.rows[D.ri], G: baseCtx.S.goal, yr: baseCtx.S.ret - baseCtx.S.members[0].age, tm: null };
  };
  baseCtx.save = () => {
    if (calls.saveFail) return false;
    calls.saved++;
    try { if (typeof baseCtx.gppSync === 'function') baseCtx.gppSync(); } catch (e) {}
    return true;
  };
  baseCtx.toast = msg => { calls.toasts.push(msg); };
  baseCtx.confirmBox = (msg, cb) => { if (cb) cb(); };
  baseCtx.render = () => {
    calls.rendered++;
    const m = doc.getElementById('m');
    if (!m) return;
    if (baseCtx.UI.tab === 'GoalStart') {
      m.innerHTML = baseCtx.gpStartPage();
    } else if (baseCtx.UI.tab === 'Dashboard') {
      m.innerHTML = `<div class="dz-hero"><div class="dz-hl">${baseCtx.gppHeroInner()}</div><div class="dz-hr">${baseCtx.gppDashClient()}</div></div>`;
    }
  };

  vm.runInContext(gppSource, baseCtx);
  return { ctx: baseCtx, doc, body, dg, calls };
}

test('client-compare.css compiles with balanced braces and includes Goal Wizard, Start form, and switcher styles', () => {
  assert.strictEqual((compareCss.match(/\{/g) || []).length, (compareCss.match(/\}/g) || []).length,
    'client-compare.css must have balanced braces');
  assert.ok(compareCss.includes('dialog.gp-wiz') &&
    compareCss.includes('.dz-client .rp-plan-bar') &&
    compareCss.includes('.dz-hero .rp-plan-pill') &&
    compareCss.includes('#gp-start-pform'),
    'client-compare.css contains Goal Wizard, plan switcher, pill, and Create Another Plan form rules');
});

test('Case A: Fresh untouched profile seeds auto:1, displays Create your first client, replaces auto cleanly, and closing untouched wizard leaves zero plans', () => {
  const h = createHarness();
  h.ctx.UI.tab = 'GoalStart';
  h.ctx.gppStartPrepare();
  h.ctx.render();

  const html = h.doc.getElementById('m').innerHTML;
  assert.ok(html.includes('Create your first client') && html.includes('id="gp-start-newform"'),
    'Case A renders Create your first client form when only untouched auto:1 exists');

  h.doc.getElementById('gp-start-cname').value = 'Ananya Rao';
  h.doc.getElementById('gp-start-newform').dispatchEvent({ type: 'submit' });

  const keys = Object.keys(h.ctx.S.gpp.profiles);
  assert.strictEqual(keys.length, 1, 'Auto placeholder replaced without duplicate clients');
  assert.strictEqual(h.ctx.S.gpp.profiles[keys[0]].name, 'Ananya Rao');
  assert.strictEqual(h.dg.open, true, '4-step Goal Planning Wizard opens immediately after creating first client');

  // Closing untouched wizard must NOT create blank plan records
  h.dg.close();
  const pr = h.ctx.S.gpp.profiles[keys[0]];
  assert.ok(!pr.plans || Object.keys(pr.plans).length === 0, 'Closing untouched wizard creates zero blank plans');
});

test('Case B: Multi-client in-place search performs 0 renders; 0-plan client launches wizard directly; >=1-plan client offers Continue & Create Another Plan', () => {
  const h = createHarness();
  const makeAsset = n => h.ctx.A(1, n, 'Equity', 1500000, 0, 0.12, 10, undefined, 25000, 4, '2026-04-01', false, '', '2043-03', 'annual');
  const dWithAsset = Object.assign(h.ctx.DEF(), { assets: [makeAsset('Flexi Cap')] });
  const dEmpty = h.ctx.DEF();

  h.ctx.S.gpp = {
    active: 'c1',
    profiles: {
      c1: { name: 'Ananya Rao', d: JSON.parse(JSON.stringify(dWithAsset)), created: 1700000000000 },
      c2: { name: 'Vikram Patel', d: JSON.parse(JSON.stringify(dEmpty)), created: 1700000000100 },
      c3: { name: 'Meera Nair', d: JSON.parse(JSON.stringify(dWithAsset)), created: 1700000000200 },
      c4: { name: 'Arjun Verma', d: JSON.parse(JSON.stringify(dWithAsset)), created: 1700000000300 },
      c5: { name: 'Kavita Iyer', d: JSON.parse(JSON.stringify(dWithAsset)), created: 1700000000400 }
    }
  };
  Object.assign(h.ctx.S, JSON.parse(JSON.stringify(dWithAsset)));

  h.ctx.UI.tab = 'GoalStart';
  h.ctx.gppStartPrepare();
  h.ctx.render();

  const rendersBefore = h.calls.rendered;
  const searchEl = h.doc.getElementById('gp-start-q');
  assert.ok(searchEl, 'Search box appears when >4 real clients exist');
  searchEl.value = 'vikram';
  searchEl.dispatchEvent({ type: 'input' });
  assert.strictEqual(h.calls.rendered, rendersBefore, 'In-place client search triggers zero full render() calls');
  const hiddenCount = h.doc.querySelectorAll('.rp-start-client').filter(c => c.hidden).length;
  assert.strictEqual(hiddenCount, 4, 'Non-matching client cards hide in-place');

  searchEl.value = '';
  searchEl.dispatchEvent({ type: 'input' });

  // 0-plan client c2 launches wizard directly
  h.doc.querySelector('[data-gp-start-client="c2"]').click();
  assert.strictEqual(h.ctx.S.gpp.active, 'c2');
  assert.strictEqual(h.dg.open, true, 'Client with no plans opens Goal Planning Wizard directly');
  h.dg.close();

  // >=1-plan client c1 offers Continue Existing Plan & Create Another Plan
  h.doc.querySelector('[data-gp-start-client="c1"]').click();
  const choiceHtml = h.doc.getElementById('m').innerHTML;
  assert.ok(choiceHtml.includes('Continue Existing Plan') && choiceHtml.includes('Create Another Plan'),
    'Client with existing goal plan renders both Continue Existing Plan and Create Another Plan');
});

test('4-step Goal Planning Wizard: Draft save, Resume, Holdings subform, Review Fix/Edit, Double-Submit Lock, Error Rollback & Switcher', () => {
  const h = createHarness();
  const baseAsset = h.ctx.A(1, 'Core Equity MF', 'Equity', 2500000, 0, 0.12, 10, undefined, 30000, 4, '2026-04-01', false, '', '2043-03', 'annual');
  const baseD = Object.assign(h.ctx.DEF(), { assets: [baseAsset], goal: 50000000 });

  h.ctx.S.gpp = {
    active: 'ananya',
    profiles: {
      ananya: { name: 'Ananya Rao', d: JSON.parse(JSON.stringify(baseD)), created: 1700000000000 }
    }
  };
  Object.assign(h.ctx.S, JSON.parse(JSON.stringify(baseD)));

  h.ctx.UI.tab = 'GoalStart';
  h.ctx.gppStartPrepare();
  h.ctx.render();

  // Select Ananya -> Create Another Plan "Retirement Villa Goal"
  h.doc.querySelector('[data-gp-start-client="ananya"]').click();
  h.doc.getElementById('gp-start-pname').value = 'Retirement Villa Goal';
  h.doc.getElementById('gp-start-pform').dispatchEvent({ type: 'submit' });
  assert.strictEqual(h.dg.open, true);

  // Step 1: Typing must NOT trigger save()
  const savesBeforeInput = h.calls.saved;
  const ageEl = h.doc.getElementById('gp-w-age');
  ageEl.value = '42';
  ageEl.dispatchEvent({ type: 'input' });
  assert.strictEqual(h.calls.saved, savesBeforeInput, 'Keystroke input triggers zero save() calls');

  // Optional family member addition
  h.doc.getElementById('gp-w-mn').value = 'Rohan';
  h.doc.getElementById('gp-w-ma').value = '12';
  h.doc.getElementById('gp-w-madd').click();
  assert.ok(h.doc.querySelector('.gp-wmem-list').textContent.includes('Rohan'), 'Optional family member added cleanly');

  // Advance to Step 2 (Goal Target) -> persists draft independently
  h.doc.getElementById('gp-wnext').click();
  assert.strictEqual(h.calls.saved, savesBeforeInput + 1, 'Advancing step persists dirty draft once');

  const pr = h.ctx.S.gpp.profiles.ananya;
  const pids = Object.keys(pr.plans);
  assert.strictEqual(pids.length, 2, 'Existing plan-1 migrated cleanly alongside new draft plan');
  const plan2Id = pids.find(k => k !== 'plan-1');
  assert.ok(plan2Id, 'New plan slug ID generated cleanly');
  assert.strictEqual(pr.plans['plan-1'].d.goal, 50000000, 'Plan-1 remains completely isolated');
  assert.strictEqual(pr.plans[plan2Id].name, 'Retirement Villa Goal');
  assert.strictEqual(pr.plans[plan2Id].status, 'draft');
  assert.strictEqual(pr.plans[plan2Id].step, 'goal', 'Draft records current step for exact resume');

  // Close & resume draft from Start Page -> restores step 2 and edits
  h.dg.close();
  h.ctx.UI.tab = 'GoalStart';
  h.ctx.render();
  h.doc.querySelector(`[data-gp-start-continue="${plan2Id}"]`).click();
  assert.strictEqual(h.dg.open, true);
  assert.ok(h.doc.getElementById('gp-w-goal'), 'Resumed draft opens directly at Step 2 (Goal Target)');

  // Set goal preset 7.5 Cr & Save Draft button
  h.doc.querySelector('[data-gp-wpreset="7.5"]').click();
  assert.strictEqual(h.doc.getElementById('gp-w-goal').value, 75000000);
  const savesBeforeDraft = h.calls.saved;
  h.doc.getElementById('gp-wdraft').click();
  assert.strictEqual(h.calls.saved, savesBeforeDraft + 1, 'Save Draft persists immediately');

  // Jump straight to Review before adding any holdings -> verify validation alert + Fix jump
  h.doc.getElementById('gp-wt-review').click();
  assert.ok(h.doc.querySelector('.fh-rev-alert'), 'Review shows missing-holdings validation alert');
  h.doc.querySelector('[data-gp-fix-step="holdings"]').click();
  assert.ok(h.doc.getElementById('gp-wh-add-btn'), 'Fix button jumps directly to Holdings step');

  // Add holding via inline subform and advance via gp-wnext auto-commit check
  h.doc.getElementById('gp-wh-add-btn').click();
  h.doc.getElementById('gp-wh-name').value = 'Index Nifty 50';
  h.doc.getElementById('gp-wh-val').value = '3000000';
  h.doc.getElementById('gp-wh-ret').value = '12';
  h.doc.getElementById('gp-wh-madd').value = '40000';
  h.doc.getElementById('gp-wh-mto').value = '2041-03';
  h.doc.getElementById('gp-wnext').click();

  assert.ok(h.doc.querySelector('.fh-rev-kpis'), 'Review renders live goal readiness KPIs once holding is valid');
  assert.strictEqual(h.doc.querySelector('.fh-rev-alert'), null, 'Review validation alert clears when all requirements are met');

  // Verify Edit link jumps back and returns to Review
  h.doc.querySelector('[data-gp-edit-step="goal"]').click();
  assert.ok(h.doc.getElementById('gp-w-goal'), 'Edit link returns to Goal Target step');
  h.doc.getElementById('gp-wt-review').click();

  // Verify failed save rollback preserves user data & keeps wizard open with error message
  h.calls.saveFail = true;
  h.doc.getElementById('gp-wfinish').click();
  assert.strictEqual(h.dg.open, true, 'Failed save keeps Goal Wizard open');
  assert.strictEqual(h.doc.getElementById('gp-wz-err').hidden, false, 'Failed save reveals #gp-wz-err');
  assert.strictEqual(h.ctx.S.gpp.profiles.ananya.plans[plan2Id].status, 'draft', 'Rollback leaves new plan status as draft on failed save');

  // Recover save, trigger rapid double-click on Generate Goal Plan -> 1 render(), Dashboard opens with plan switcher
  h.calls.saveFail = false;
  const rendersBeforeFinish = h.calls.rendered;
  const finBtn = h.doc.getElementById('gp-wfinish');
  finBtn.click();
  finBtn.click();

  assert.strictEqual(h.dg.open, false, 'Generate Goal Plan closes wizard');
  assert.strictEqual(h.ctx.UI.tab, 'Dashboard', 'Navigates to Goal Planner Dashboard');
  assert.strictEqual(h.calls.rendered, rendersBeforeFinish + 1, 'Completion triggers exactly 1 render()');
  assert.strictEqual(Object.keys(h.ctx.S.gpp.profiles.ananya.plans).length, 2, 'Rapid double-click creates zero duplicate plans');
  assert.strictEqual(h.ctx.S.gpp.profiles.ananya.plans[plan2Id].status, 'completed');

  const dashHtml = h.doc.getElementById('m').innerHTML;
  assert.ok(dashHtml.includes('Ananya Rao') && dashHtml.includes('id="gp-plan-sel"') && dashHtml.includes('Retirement Villa Goal'),
    'Dashboard shows client, #gp-plan-sel plan switcher, and active plan pill');

  // Switch back to plan-1 via #gp-plan-sel dropdown -> loads plan-1 target 50000000
  const sel = h.doc.getElementById('gp-plan-sel');
  sel.value = 'plan-1';
  sel.dispatchEvent({ type: 'change' });
  assert.strictEqual(h.ctx.S.gpp.profiles.ananya.activePlan, 'plan-1');
  assert.strictEqual(h.ctx.S.goal, 50000000, 'Switching #gp-plan-sel loads plan-1 state into S cleanly');
});

test('app-core cleanGppPlans/cleanGpp preserves Goal Planner multi-plan structures and activePlan mirror', () => {
  const numLine = appJsSource.slice(appJsSource.indexOf('const num='), appJsSource.indexOf('function cleanFh('));
  const gppKeysLine = appJsSource.slice(appJsSource.indexOf('const GPP_KEYS='), appJsSource.indexOf('function cleanGppPlans('));
  const cleanPlansFn = appJsSource.slice(appJsSource.indexOf('function cleanGppPlans('), appJsSource.indexOf('function cleanGpp('));
  const cleanGppFn = appJsSource.slice(appJsSource.indexOf('function cleanGpp('), appJsSource.indexOf('function clean(o)'));

  const sbx = {
    Object, String, Number, Math, Array, isFinite, JSON,
    clean(o) {
      return {
        members: o.members || [{ id: 1, name: 'Ananya', role: 'Self', age: 40 }],
        start: o.start || 2026,
        end: o.end || 2049,
        ret: o.ret || 57,
        retP: o.retP || 57,
        hor: o.hor || 6,
        goal: o.goal || 50000000,
        link: false,
        grat: o.grat || { basic: 0, svc: 0, rem: 0, cap: 2000000 },
        assets: Array.isArray(o.assets) ? o.assets : [],
        policies: Array.isArray(o.policies) ? o.policies : []
      };
    }
  };
  vm.createContext(sbx);
  vm.runInContext(`${numLine}\n${gppKeysLine}\n${cleanPlansFn}\n${cleanGppFn}`, sbx);

  const sanitized = sbx.cleanGpp({
    active: 'ananya',
    profiles: {
      ananya: {
        name: 'Ananya Rao',
        activePlan: 'plan-2',
        created: 1700000000000,
        d: { goal: 50000000, assets: [] },
        plans: {
          'plan-1': { name: 'Core Goal', d: { goal: 50000000, assets: [{ id: 1, name: 'MF' }] }, step: 'review', status: 'completed', created: 1700000000000, updated: 1700000000000 },
          'plan-2': { name: 'Early Corpus', d: { goal: 80000000, assets: [{ id: 2, name: 'PPF' }] }, step: 'holdings', status: 'draft', created: 1700000001000, updated: 1700000002000 }
        }
      }
    }
  }, { cats: [], hide: [] });

  assert.ok(sanitized && sanitized.profiles.ananya && sanitized.profiles.ananya.plans);
  assert.strictEqual(sanitized.profiles.ananya.activePlan, 'plan-2');
  assert.strictEqual(sanitized.profiles.ananya.d.goal, 80000000, 'Active plan d mirrors selected activePlan');
  assert.strictEqual(sanitized.profiles.ananya.plans['plan-2'].step, 'holdings');
  assert.strictEqual(sanitized.profiles.ananya.plans['plan-2'].status, 'draft');
  assert.strictEqual(sanitized.profiles.ananya.plans['plan-1'].status, 'completed');
});

console.log(`All ${passed} Goal Start Flow tests passed.`);
