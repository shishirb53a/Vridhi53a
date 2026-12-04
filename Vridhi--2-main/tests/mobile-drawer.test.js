#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const cssPath = path.join(ROOT, 'modules', 'app-shell', 'mobile-drawer.css');
const jsPath = path.join(ROOT, 'modules', 'app-shell', 'mobile-drawer.js');
const sideCssPath = path.join(ROOT, 'modules', 'nav-sidebar', 'nav-sidebar.css');
const sideJsPath = path.join(ROOT, 'modules', 'nav-sidebar', 'nav-sidebar.js');
const htmlPath = path.join(ROOT, 'index.html');

const css = fs.readFileSync(cssPath, 'utf8');
const js = fs.readFileSync(jsPath, 'utf8');
const sideCss = fs.readFileSync(sideCssPath, 'utf8');
const sideJs = fs.readFileSync(sideJsPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  PASS:', name);
}

console.log('Running Vriddhi Mobile Drawer & Desktop Sidebar Navigation tests...');

/* -------------------------------------------------------------------------
   1. HTML & CSS Structural / Responsive Contract Checks
   ------------------------------------------------------------------------- */
test('index.html loads mobile-drawer and nav-sidebar assets in order after design-system.css', () => {
  const idxDs = html.indexOf('modules/theme/design-system.css');
  const idxCss = html.indexOf('modules/app-shell/mobile-drawer.css');
  const idxJs = html.indexOf('modules/app-shell/mobile-drawer.js');
  const idxSideCss = html.indexOf('modules/nav-sidebar/nav-sidebar.css');
  const idxSideJs = html.indexOf('modules/nav-sidebar/nav-sidebar.js');
  assert.ok(idxDs > -1 && idxCss > idxDs && idxJs > idxCss && idxSideCss > idxJs && idxSideJs > idxSideCss,
    'mobile-drawer and nav-sidebar assets must load after design-system.css');
});

test('mobile-drawer.css and nav-sidebar.css have balanced braces', () => {
  assert.strictEqual((css.match(/\{/g) || []).length, (css.match(/\}/g) || []).length,
    'Unbalanced braces in mobile-drawer.css');
  assert.strictEqual((sideCss.match(/\{/g) || []).length, (sideCss.match(/\}/g) || []).length,
    'Unbalanced braces in nav-sidebar.css');
});

test('mobile-drawer.css separates desktop (>=961px), tablet (601-960px), mobile (<=600px), 320-360px, and landscape tiers', () => {
  assert.ok(css.includes('@media (max-width: 960px)'), 'Tablet/mobile breakpoint missing');
  assert.ok(css.includes('@media (max-width: 600px)'), 'Mobile phone breakpoint missing');
  assert.ok(css.includes('@media (max-width: 360px)'), 'Small phone 320-360px breakpoint missing');
  assert.ok(css.includes('@media (max-width: 960px) and (max-height: 520px)'), 'Landscape phone breakpoint missing');
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'), 'Reduced motion media query missing');
  assert.ok(/#vr-mob-menu-btn,\s*#vr-mob-theme-btn,\s*\.vr-mob-sub,\s*#vr-drawer-backdrop,\s*#vr-drawer\s*\{\s*display:\s*none;\s*\}/.test(css),
    'Desktop layout must hide mobile drawer chrome');
  assert.ok(css.includes('width: clamp(276px, 87vw, 375px)'), 'Mobile drawer should use ~87% viewport width');
  assert.ok(css.includes('width: min(312px, 89vw)'), '320-360px drawer width should cap cleanly at ~89vw');
  assert.ok(css.includes('width: min(352px, 50vw)'), 'Tablet drawer should use adaptive width');
});

test('mobile-drawer.css and nav-sidebar.css match attached GUI specs (circular close, tinted headers, filled active bars, >=44px targets)', () => {
  assert.ok(css.includes('html.vr-drawer-open,\n  html.vr-drawer-open body {\n    overflow: hidden !important;'),
    'Background scroll lock missing');
  assert.ok(css.includes('min-height: 44px'), 'Touch targets >= 44px missing');
  assert.ok(css.includes('border-radius: 999px !important'), 'Circular close button missing');
  assert.ok(css.includes('.vr-acc-group.is-open > .vr-acc-trigger'), 'Tinted open section header missing');
  assert.ok(css.includes('.vr-nav-item[aria-current="page"] {\n    background: var(--ac) !important;\n    color: var(--ac2, #fff) !important;'),
    'Filled active item bar missing in mobile-drawer.css');

  assert.ok(sideCss.includes('@media (min-width: 961px)'), 'Desktop >=961px sidebar breakpoint missing');
  assert.ok(sideCss.includes('top: 0;\n    bottom: 0;\n    width: 256px;'), 'Full-height 256px desktop sidebar missing');
  assert.ok(sideCss.includes('.vr-side-grp.is-open > .vr-side-trg'), 'Desktop tinted open header missing');
  assert.ok(sideCss.includes('.vr-side-item[aria-current="page"] {\n    background: var(--ac) !important;\n    color: var(--ac2, #fff) !important;'),
    'Filled active item bar missing in nav-sidebar.css');
});

/* -------------------------------------------------------------------------
   2. Lightweight DOM + VM Harness for Behavioral Testing
   ------------------------------------------------------------------------- */
function makeHarness() {
  const listeners = new Map();
  const winListeners = new Map();
  const rootAttrs = { 'data-theme': 'light' };
  const rootClasses = new Set();

  function addListener(map, type, fn) {
    if (!map.has(type)) map.set(type, []);
    map.get(type).push(fn);
  }
  function dispatch(map, evt) {
    const arr = map.get(evt.type) || [];
    for (const fn of arr) fn(evt);
  }

  class MockElement {
    constructor(tag) {
      this.tagName = String(tag || 'div').toUpperCase();
      this.id = '';
      this.className = '';
      this.children = [];
      this.parentElement = null;
      this.attrs = {};
      this.hidden = false;
      this.disabled = false;
      this.checked = false;
      this.indeterminate = false;
      this.value = '';
      this._text = '';
      this._innerHTML = '';
      this._listeners = {};
      this.style = {};
      this.dataset = {};
      this.classList = {
        add: (...cls) => {
          const cur = new Set(this.className.split(/\s+/).filter(Boolean));
          cls.forEach(c => cur.add(c));
          this.className = [...cur].join(' ');
        },
        remove: (...cls) => {
          const cur = new Set(this.className.split(/\s+/).filter(Boolean));
          cls.forEach(c => cur.delete(c));
          this.className = [...cur].join(' ');
        },
        toggle: (c, force) => {
          const has = this.classList.contains(c);
          const next = force === undefined ? !has : !!force;
          if (next) this.classList.add(c);
          else this.classList.remove(c);
          return next;
        },
        contains: (c) => this.className.split(/\s+/).filter(Boolean).includes(c)
      };
    }
    setAttribute(k, v) {
      const s = String(v);
      this.attrs[k] = s;
      if (k === 'id') this.id = s;
      if (k === 'class') this.className = s;
      if (k === 'hidden') this.hidden = true;
      if (k === 'checked') this.checked = true;
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        this.dataset[camel] = s;
      }
    }
    removeAttribute(k) {
      delete this.attrs[k];
      if (k === 'hidden') this.hidden = false;
      if (k === 'checked') this.checked = false;
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        delete this.dataset[camel];
      }
    }
    getAttribute(k) {
      if (k === 'id' && this.id) return this.id;
      if (k === 'class' && this.className) return this.className;
      return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null;
    }
    appendChild(child) {
      child.parentElement = this;
      this.children.push(child);
      return child;
    }
    insertBefore(child, ref) {
      child.parentElement = this;
      const idx = ref ? this.children.indexOf(ref) : -1;
      if (idx >= 0) this.children.splice(idx, 0, child);
      else this.children.push(child);
      return child;
    }
    addEventListener(type, fn) {
      if (!this._listeners[type]) this._listeners[type] = [];
      this._listeners[type].push(fn);
    }
    focus() {
      doc.activeElement = this;
    }
    click() {
      if (typeof this.onclick === 'function') this.onclick({ target: this, preventDefault() {}, stopPropagation() {} });
      if (this._listeners.click) {
        for (const fn of this._listeners.click) fn({ target: this, preventDefault() {}, stopPropagation() {} });
      }
      let cur = this.parentElement;
      while (cur) {
        if (cur._listeners && cur._listeners.click) {
          for (const fn of cur._listeners.click) fn({ target: this, preventDefault() {}, stopPropagation() {} });
        }
        cur = cur.parentElement;
      }
      dispatch(listeners, {
        type: 'click',
        target: this,
        preventDefault() {},
        stopPropagation() {}
      });
    }
    matches(selList) {
      const sels = selList.split(',').map(s => s.trim()).filter(Boolean);
      return sels.some(sel => matchSimple(this, sel));
    }
    closest(selList) {
      let cur = this;
      while (cur) {
        if (cur.matches && cur.matches(selList)) return cur;
        cur = cur.parentElement;
      }
      return null;
    }
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    }
    querySelectorAll(selList) {
      const out = [];
      const walk = (el) => {
        for (const ch of el.children) {
          if (ch.matches(selList)) out.push(ch);
          walk(ch);
        }
      };
      walk(this);
      return out;
    }
    get textContent() {
      return this._text + this.children.map(c => c.textContent).join('');
    }
    set textContent(v) {
      this._text = String(v == null ? '' : v);
      this.children = [];
    }
    get innerHTML() {
      return this._innerHTML;
    }
    set innerHTML(val) {
      this._innerHTML = String(val || '');
      this.children = [];
      this._text = '';
      parseInto(this, this._innerHTML);
    }
  }

  function matchSinglePart(el, part) {
    if (!part) return true;
    let rest = part;
    const tagM = rest.match(/^([a-zA-Z0-9_-]+)/);
    if (tagM) {
      if (el.tagName.toLowerCase() !== tagM[1].toLowerCase()) return false;
      rest = rest.slice(tagM[0].length);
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
        const inner = rest.slice(5, end);
        if (matchSinglePart(el, inner)) return false;
        rest = rest.slice(end + 1);
      } else {
        return false;
      }
    }
    return true;
  }

  function matchSimple(el, sel) {
    const tokens = sel.trim().split(/\s+/);
    if (!matchSinglePart(el, tokens[tokens.length - 1])) return false;
    let cur = el.parentElement;
    for (let i = tokens.length - 2; i >= 0; i--) {
      if (tokens[i] === '>') {
        i--;
        if (!cur || !matchSinglePart(cur, tokens[i])) return false;
        cur = cur.parentElement;
        continue;
      }
      while (cur && !matchSinglePart(cur, tokens[i])) cur = cur.parentElement;
      if (!cur) return false;
      cur = cur.parentElement;
    }
    return true;
  }

  function parseAttrs(str, el) {
    const re = /([a-zA-Z0-9_-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    let m;
    while ((m = re.exec(str))) {
      const k = m[1], v = m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : (m[4] !== undefined ? m[4] : ''));
      if (k === 'disabled') el.disabled = true;
      else if (k === 'hidden') el.hidden = true;
      else if (k === 'checked') el.checked = true;
      else el.setAttribute(k, v);
    }
  }

  function parseInto(rootEl, htmlStr) {
    const stack = [rootEl];
    const tokenRe = /<(\/?)([a-zA-Z0-9-]+)([^>]*?)(\/?)>|([^<]+)/g;
    let m;
    while ((m = tokenRe.exec(htmlStr))) {
      const parent = stack[stack.length - 1];
      if (m[5] !== undefined) {
        const txt = m[5].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
        parent._text += txt;
      } else if (m[1] === '/') {
        if (stack.length > 1) stack.pop();
      } else {
        const tag = m[2].toLowerCase();
        const el = new MockElement(tag);
        if (m[3]) parseAttrs(m[3], el);
        parent.appendChild(el);
        const selfClose = m[4] === '/' || ['input', 'line', 'circle', 'rect', 'polygon', 'polyline', 'path', 'br'].includes(tag);
        if (!selfClose && tag !== 'svg') {
          stack.push(el);
        } else if (tag === 'svg') {
          const closeIdx = htmlStr.indexOf('</svg>', tokenRe.lastIndex);
          if (closeIdx > -1) {
            el._innerHTML = htmlStr.slice(tokenRe.lastIndex, closeIdx);
            tokenRe.lastIndex = closeIdx + 6;
          }
        }
      }
    }
  }

  const body = new MockElement('body');
  body.innerHTML =
    '<div id="lg"></div>' +
    '<header class="hd"><div class="hdi">' +
      '<div class="brand"><div class="logo"></div><div><div class="wm">Vriddhi</div><div class="tg">Old</div></div></div>' +
      '<nav id="nav"><button data-t="Goal Planner">Goal</button><button data-t="Policies">Policies</button><button data-t="Stress Test">Stress Test</button></nav>' +
      '<div id="fhp"></div>' +
      '<span id="who">Aarav Adviser</span>' +
      '<div id="settings-menu-wrap"><div id="settings-menu"><button data-settings-tab="Settings">Settings</button></div></div>' +
      '<button id="so">Sign Out</button>' +
    '</div></header>' +
    '<main id="m">' +
      '<div class="rp2-nav">' +
        '<button data-gptab="Dashboard"><span aria-hidden="true">emoji</span><span>Summary</span></button>' +
        '<button data-gptab="Holdings"><span aria-hidden="true">emoji</span><span>View Holding</span></button>' +
        '<button data-vpp="list"><span aria-hidden="true">emoji</span><span>Policies</span></button>' +
        '<button data-vpp="rep"><span aria-hidden="true">emoji</span><span>Reports</span></button>' +
      '</div>' +
    '</main>' +
    '<dialog id="dg"></dialog>';

  const dgEl = body.querySelector('#dg');
  dgEl.showModal = function () { this.setAttribute('open', ''); this.open = true; };
  dgEl.close = function () { this.removeAttribute('open'); this.open = false; };

  const doc = {
    readyState: 'complete',
    body,
    activeElement: null,
    documentElement: {
      setAttribute: (k, v) => { rootAttrs[k] = String(v); },
      getAttribute: (k) => rootAttrs[k] || null,
      classList: {
        add: c => rootClasses.add(c),
        remove: c => rootClasses.delete(c),
        toggle: (c, force) => {
          const next = force === undefined ? !rootClasses.has(c) : !!force;
          if (next) rootClasses.add(c);
          else rootClasses.delete(c);
          return next;
        },
        contains: c => rootClasses.has(c)
      }
    },
    createElement: (t) => new MockElement(t),
    getElementById: (id) => body.querySelector('#' + id),
    querySelector: (sel) => body.querySelector(sel),
    querySelectorAll: (sel) => body.querySelectorAll(sel),
    addEventListener: (t, fn) => addListener(listeners, t, fn)
  };

  const calls = {
    rendered: [],
    policyOpened: [],
    stressOpened: [],
    settingsTabs: [],
    toasts: [],
    alerts: 0,
    pushedStates: [],
    historyBacks: 0,
    signedOut: 0,
    saved: 0,
    themed: 0,
    copied: []
  };

  body.querySelector('#so').onclick = () => { calls.signedOut++; };

  const store = new Map();
  const win = {
    innerWidth: 375,
    document: doc,
    history: {
      pushState: (s) => { calls.pushedStates.push(s); },
      back: () => { calls.historyBacks++; }
    },
    navigator: {
      clipboard: { writeText: (txt) => { calls.copied.push(txt); } }
    },
    localStorage: {
      getItem: (k) => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v))
    },
    VRMODULES: [{ tab: 'Policies' }, { tab: 'Stress Test' }],
    RPUI: { tab: 'status', rv: 'clients' },
    VRPolicyUI: {
      _state: { page: 'list', rep: 'payout' },
      open: (p, rep) => {
        win.VRPolicyUI._state.page = p === 'rep' ? 'rep' : 'list';
        if (rep) win.VRPolicyUI._state.rep = rep;
        calls.policyOpened.push(rep ? `${p}:${rep}` : p);
        ctx.UI.tab = 'Policies';
      },
      getState: () => ({ page: win.VRPolicyUI._state.page, rep: win.VRPolicyUI._state.rep })
    },
    VRSettings: {
      _tab: 'plan',
      show: (k) => {
        if (!['plan', 'reports', 'appearance', 'data'].includes(k)) return false;
        win.VRSettings._tab = k;
        calls.settingsTabs.push(k);
        return true;
      },
      getTab: () => win.VRSettings._tab
    },
    StressTestUI: { open: (t) => { calls.stressOpened.push(t); ctx.UI.tab = 'Stress Test'; } },
    gppActiveName: () => 'Aarav Mehta',
    scrollTo: () => {},
    alert: () => { calls.alerts++; },
    addEventListener: (t, fn) => addListener(winListeners, t, fn)
  };

  const perms = {
    data: true,
    users: true,
    sections: {
      'Goal Planner': true,
      'Retirement planner': true,
      'Stress Test': true,
      'Policies': true,
      'Settings': true,
      'Users': true
    }
  };

  const ctx = {
    window: win,
    document: doc,
    localStorage: win.localStorage,
    navigator: win.navigator,
    UI: { tab: 'Dashboard', rv: 'year' },
    S: { theme: 'light', members: [{ name: 'Aarav Mehta' }], assets: [{ name: 'MF', value: 23200000 }] },
    VR_PROD: false,
    VR_ACCESS: null,
    calc: () => ({ rows: [{ tot: 23200000 }] }),
    f: (n) => '\u20B9 2,32,00,000',
    cr: (n) => '\u20B9 2.32 Cr',
    render: () => { calls.rendered.push({ tab: ctx.UI.tab, rv: ctx.UI.rv }); },
    save: () => { calls.saved++; },
    theme: () => {
      doc.documentElement.setAttribute('data-theme', ctx.S.theme);
      calls.themed++;
    },
    toast: (msg) => { calls.toasts.push(msg); },
    canOpenSection: (tab) => {
      if (tab === 'Dashboard' || tab === 'Holdings' || tab === 'Reports') return !!perms.sections['Goal Planner'];
      return perms.sections[tab] !== false;
    },
    canManageUsers: () => !!perms.users,
    canReadData: () => !!perms.data,
    console,
    setTimeout: (fn) => { fn(); return 1; },
    Date,
    JSON,
    Math,
    Array,
    Number,
    String
  };
  win.VR_PROD = ctx.VR_PROD;
  doc.addEventListener('click', (e) => {
    const t = e && e.target;
    const gp = t && t.closest && t.closest('[data-gptab]');
    if (gp) {
      ctx.UI.tab = gp.getAttribute('data-gptab');
      ctx.render();
    }
    const sm = t && t.closest && t.closest('[data-settings-tab="Settings"]');
    if (sm) {
      ctx.UI.tab = 'Settings';
      ctx.render();
    }
  });
  vm.createContext(ctx);
  vm.runInContext(js, ctx);
  vm.runInContext(sideJs, ctx);

  return {
    doc,
    win,
    ctx,
    calls,
    perms,
    dispatchWin: (type) => dispatch(winListeners, { type }),
    dispatchKey: (key) => dispatch(listeners, { type: 'keydown', key, preventDefault() {}, stopPropagation() {} }),
    dispatchDoc: (type, target) => dispatch(listeners, { type, target, preventDefault() {}, stopPropagation() {} })
  };
}

test('builds the 5 accordion categories matching the GUI mockups with zero duplicate route IDs', () => {
  const h = makeHarness();
  const groups = h.win.VRMobileDrawer.getGroups();
  assert.deepStrictEqual(
    Array.from(groups, g => g.label),
    ['Goal Planner', 'Retirement Planner', 'Stress Test', 'Policies', 'Settings']
  );

  const ids = [];
  for (const g of groups) {
    for (const it of g.items) ids.push(it.id);
  }
  assert.strictEqual(new Set(ids).size, ids.length, 'Every route ID across all 5 groups must be unique');
  assert.ok(
    ids.includes('pol:list') &&
    ids.includes('pol:rep:payout') &&
    ids.includes('pol:rep:fy') &&
    ids.includes('pol:rep:mat') &&
    ids.includes('pol:rep:sum'),
    'Policies and all 4 Policy reports must exist under Policies'
  );
  assert.ok(ids.includes('set:plan') && ids.includes('set:appearance') && ids.includes('set:Help'),
    'Settings items must include Plan, Appearance, and Help & FAQ');

  h.win.VRMobileDrawer.open();
  const subhds = h.doc.querySelectorAll('#vr-drawer .vr-acc-subhd').map(el => el.textContent);
  assert.deepStrictEqual(subhds, ['Reports', 'Policy reports'],
    'Mobile drawer renders Reports subheader under Goal Planner and Policy reports subheader under Policies');
});

test('mobile drawer keeps categories collapsed except active category and switches single-open without navigating', () => {
  const h = makeHarness();
  h.ctx.UI.tab = 'Reports';
  h.ctx.UI.rv = 'vdate';

  h.win.VRMobileDrawer.open();
  assert.ok(h.doc.documentElement.classList.contains('vr-drawer-open'), 'Scroll-lock class added on open');

  const triggers = h.doc.querySelectorAll('[data-vr-acc]');
  const openIds = triggers.filter(b => b.getAttribute('aria-expanded') === 'true').map(b => b.getAttribute('data-vr-acc'));
  assert.deepStrictEqual(openIds, ['goal'], 'Only the active category (goal) opens by default');

  const currentBtns = h.doc.querySelectorAll('.vr-nav-item[aria-current="page"]');
  assert.strictEqual(currentBtns.length, 1);
  assert.strictEqual(currentBtns[0].getAttribute('data-vr-nav'), 'rv:vdate');

  const navBefore = h.calls.rendered.length;
  h.doc.querySelector('[data-vr-acc="retire"]').click();
  const openAfter = h.doc.querySelectorAll('[data-vr-acc]')
    .filter(b => b.getAttribute('aria-expanded') === 'true')
    .map(b => b.getAttribute('data-vr-acc'));
  assert.deepStrictEqual(openAfter, ['retire'], 'Expanding another category collapses the previous one');
  assert.strictEqual(h.calls.rendered.length, navBefore, 'Clicking accordion header must not navigate');

  h.doc.querySelector('[data-vr-acc="retire"]').click();
  const openNone = h.doc.querySelectorAll('[data-vr-acc]').filter(b => b.getAttribute('aria-expanded') === 'true');
  assert.strictEqual(openNone.length, 0, 'Clicking open category collapses it');
});

test('navigates accurately across Reports, Policies, Stress Test, and Settings sub-tabs and auto-closes drawer', () => {
  const h = makeHarness();
  h.win.VRMobileDrawer.open();

  h.doc.querySelector('[data-vr-nav="pol:rep:payout"]').click();
  assert.deepStrictEqual(Array.from(h.calls.policyOpened), ['rep:payout'], 'Policy Payout Details navigates via VRPolicyUI.open("rep", "payout")');
  assert.ok(!h.doc.documentElement.classList.contains('vr-drawer-open'), 'Drawer auto-closes on navigation');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(h.win.VRMobileDrawer.getRoute())), {
    id: 'pol:rep:payout',
    group: 'policy',
    title: 'Policies \u00B7 Policy payout details',
    crumbs: ['Policies', 'Policy reports', 'Policy payout details']
  });

  for (const [key, label] of [
    ['fy', 'Premiums & payouts by year'],
    ['mat', 'Maturity report'],
    ['sum', 'Policy summary']
  ]) {
    h.win.VRMobileDrawer.open();
    h.doc.querySelector(`[data-vr-nav="pol:rep:${key}"]`).click();
    assert.strictEqual(h.calls.policyOpened[h.calls.policyOpened.length - 1], `rep:${key}`);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(h.win.VRMobileDrawer.getRoute())), {
      id: `pol:rep:${key}`,
      group: 'policy',
      title: `Policies \u00B7 ${label}`,
      crumbs: ['Policies', 'Policy reports', label]
    });
  }

  h.win.VRMobileDrawer.open();
  h.doc.querySelector('[data-vr-nav="pol:list"]').click();
  assert.strictEqual(h.calls.policyOpened[h.calls.policyOpened.length - 1], 'list');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(h.win.VRMobileDrawer.getRoute())), {
    id: 'pol:list',
    group: 'policy',
    title: 'Policies \u00B7 My policies',
    crumbs: ['Policies', 'My policies']
  });

  h.win.VRMobileDrawer.open();
  h.doc.querySelector('[data-vr-nav="st:scenarios"]').click();
  assert.deepStrictEqual(Array.from(h.calls.stressOpened), ['scenarios'], 'Stress Scenarios routes cleanly');
  assert.ok(!h.doc.documentElement.classList.contains('vr-drawer-open'), 'Drawer auto-closes after Stress Test route');

  h.win.VRMobileDrawer.open();
  h.doc.querySelector('[data-vr-nav="set:appearance"]').click();
  assert.strictEqual(h.ctx.UI.tab, 'Settings');
  assert.ok(h.calls.settingsTabs.includes('appearance'), 'Settings > Appearance invokes VRSettings.show("appearance")');
  assert.strictEqual(h.win.VRMobileDrawer.getRoute().id, 'set:appearance', 'getRoute() reports set:appearance via VRSettings.getTab()');
});

test('displays stacked Available funds card in drawer header and routes to Holdings when tapped', () => {
  const h = makeHarness();
  h.win.VRMobileDrawer.open();
  const fundsBtn = h.doc.getElementById('vr-drawer-funds');
  assert.ok(fundsBtn, 'Available funds card exists in drawer header');
  assert.strictEqual(fundsBtn.querySelector('.vr-funds-k').textContent, 'Available funds');
  assert.strictEqual(fundsBtn.querySelector('.vr-funds-val').textContent, '\u20B9 2,32,00,000');

  fundsBtn.click();
  assert.strictEqual(h.ctx.UI.tab, 'Holdings');
  assert.ok(!h.doc.documentElement.classList.contains('vr-drawer-open'));
});

test('handles Android back button (popstate), scrim tap, Escape, and desktop resize (>960px)', () => {
  const h = makeHarness();

  h.win.VRMobileDrawer.open();
  assert.strictEqual(h.calls.pushedStates.length, 1, 'Opening drawer pushes history state');
  h.dispatchWin('popstate');
  assert.ok(!h.doc.documentElement.classList.contains('vr-drawer-open'), 'popstate closes drawer cleanly');

  h.win.VRMobileDrawer.open();
  h.doc.getElementById('vr-drawer-backdrop').click();
  assert.ok(!h.doc.documentElement.classList.contains('vr-drawer-open'), 'Backdrop tap closes drawer');

  h.win.VRMobileDrawer.open();
  h.dispatchKey('Escape');
  assert.ok(!h.doc.documentElement.classList.contains('vr-drawer-open'), 'Escape closes drawer');

  h.win.VRMobileDrawer.open();
  h.win.innerWidth = 820;
  h.dispatchWin('resize');
  assert.ok(h.doc.documentElement.classList.contains('vr-drawer-open'), 'Drawer remains open at tablet width 820px');
  h.win.innerWidth = 1024;
  h.dispatchWin('resize');
  assert.ok(!h.doc.documentElement.classList.contains('vr-drawer-open'), 'Drawer closes on resize to desktop >=961px');
});

test('mobile drawer 1-row footer (Help, Feedback, Sign out) and top-bar theme toggle work without window.alert', () => {
  const h = makeHarness();
  assert.ok(h.doc.getElementById('vr-drawer-help'));
  assert.ok(h.doc.getElementById('vr-drawer-feedback'));
  assert.ok(h.doc.getElementById('vr-drawer-signout'));

  // Feedback & Support modal
  h.win.VRMobileDrawer.open();
  h.doc.getElementById('vr-drawer-feedback').click();
  const dg = h.doc.getElementById('dg');
  assert.strictEqual(dg.open, true, 'Feedback opens inside #dg dialog');
  h.doc.getElementById('vr-copy-mail').click();
  assert.deepStrictEqual(Array.from(h.calls.copied), ['support@vriddhi.app']);
  h.doc.getElementById('vr-fb-msg').value = 'Matches mockup well';
  dg.querySelector('#vr-fb-form').onsubmit({ preventDefault() {} });
  assert.strictEqual(dg.open, false);
  assert.ok(h.calls.toasts.some(t => /feedback/i.test(t)), 'Feedback shows toast');

  // Footer Help & Sign out
  h.win.VRMobileDrawer.open();
  h.doc.getElementById('vr-drawer-help').click();
  assert.strictEqual(h.ctx.UI.tab, 'Help');

  h.win.VRMobileDrawer.open();
  h.doc.getElementById('vr-drawer-signout').click();
  assert.strictEqual(h.calls.signedOut, 1);

  // Quick header theme toggle
  h.doc.getElementById('vr-mob-theme-btn').click();
  assert.strictEqual(h.doc.documentElement.getAttribute('data-theme'), 'dark');
  assert.strictEqual(h.calls.alerts, 0, 'Must never call window.alert');
});

test('desktop sidebar renders 5 sections, REPORTS subheader, breadcrumb, single-open accordion, and Help · Sign out footer', () => {
  const h = makeHarness();
  h.ctx.UI.tab = 'Reports';
  h.ctx.UI.rv = 'year';
  h.win.VRNavSidebar.refresh();

  assert.ok(h.doc.documentElement.classList.contains('vr-side-on'), 'Desktop sidebar enabled when signed in');
  const side = h.doc.getElementById('vr-side');
  assert.ok(side && !side.hidden, 'Sidebar rendered and visible');

  // Breadcrumb matches mockup: Goal Planner › Reports › Annual projection
  const bc = h.doc.getElementById('vr-side-bc');
  assert.ok(bc && bc.textContent.includes('Goal Planner') && bc.textContent.includes('Reports') && bc.textContent.includes('Annual projection'),
    'Desktop breadcrumb renders active hierarchy');

  // Subheader REPORTS inside Goal Planner
  const subhd = side.querySelector('.vr-side-subhd');
  assert.ok(subhd && subhd.textContent === 'Reports', 'Desktop Goal Planner renders Reports subheader');

  // Single open section (goal) & filled active bar
  const openTrgs = side.querySelectorAll('[data-side-acc]').filter(b => b.getAttribute('aria-expanded') === 'true');
  assert.strictEqual(openTrgs.length, 1);
  assert.strictEqual(openTrgs[0].getAttribute('data-side-acc'), 'goal');
  const curItem = side.querySelector('.vr-side-item[aria-current="page"]');
  assert.ok(curItem && curItem.getAttribute('data-side-nav') === 'rv:year');

  // Toggle Stress Test accordion without navigating
  const rendersBefore = h.calls.rendered.length;
  side.querySelector('[data-side-acc="stress"]').click();
  const openNow = side.querySelectorAll('[data-side-acc]')
    .filter(b => b.getAttribute('aria-expanded') === 'true')
    .map(b => b.getAttribute('data-side-acc'));
  assert.deepStrictEqual(openNow, ['stress'], 'Desktop accordion opens one section at a time');
  assert.strictEqual(h.calls.rendered.length, rendersBefore, 'Accordion click does not navigate');

  // Sidebar footer Advisor name, Help, and Sign out
  assert.strictEqual(h.doc.getElementById('vr-side-who').textContent, 'Aarav Adviser');
  assert.strictEqual(side.querySelector('.vr-side-av').textContent, 'A');
  h.doc.getElementById('vr-side-help').click();
  assert.strictEqual(h.ctx.UI.tab, 'Help');
  h.doc.getElementById('vr-side-so').click();
  assert.strictEqual(h.calls.signedOut, 1);

  // Login dialog hides sidebar
  h.doc.getElementById('lg').classList.add('on');
  h.win.VRNavSidebar.refresh();
  assert.ok(!h.doc.documentElement.classList.contains('vr-side-on'), 'Sidebar disabled on sign-in page');
});

test('enforces RBAC permissions on shared accordion groups and replaces bottom dock emoji icons', () => {
  const h = makeHarness();
  h.perms.sections['Policies'] = false;
  h.perms.sections['Retirement planner'] = false;
  h.perms.sections['Stress Test'] = false;
  h.perms.users = false;

  const restricted = h.win.VRMobileDrawer.getGroups().map(g => g.id);
  assert.ok(!restricted.includes('policy'), 'Policies hidden when denied');
  assert.ok(!restricted.includes('retire'), 'Retirement Planner hidden when denied');
  assert.ok(!restricted.includes('stress'), 'Stress Test hidden when denied');
  assert.ok(!h.win.VRMobileDrawer.getGroups().find(g => g.id === 'settings').items.some(i => i.id === 'set:Users'),
    'Users hidden without manage_users');

  const spans = h.doc.querySelectorAll('#m .rp2-nav button > span[data-vr-svg="1"]');
  assert.strictEqual(spans.length, 4, 'All 4 bottom nav buttons (including Policies) get SVG icons');
  spans.forEach(sp => {
    assert.ok(sp._innerHTML.includes('stroke-width="1.75"'), 'Icon uses uniform stroke-width=1.75');
  });
});

test('navigates Reports Annual -> Monthly -> Dashboard -> Holdings cleanly on both desktop sidebar and mobile drawer', () => {
  const h = makeHarness();
  const side = h.doc.getElementById('vr-side');

  // Desktop sidebar flow: Annual projection -> Monthly projection -> Dashboard -> Holdings
  side.querySelector('[data-side-nav="rv:year"]').click();
  assert.strictEqual(h.ctx.UI.tab, 'Reports');
  assert.strictEqual(h.ctx.UI.rv, 'year');

  h.win.VRNavSidebar.refresh();
  side.querySelector('[data-side-nav="rv:month"]').click();
  assert.strictEqual(h.ctx.UI.tab, 'Reports');
  assert.strictEqual(h.ctx.UI.rv, 'month');

  h.win.VRNavSidebar.refresh();
  side.querySelector('[data-side-nav="gp:Dashboard"]').click();
  assert.strictEqual(h.ctx.UI.tab, 'Dashboard');

  h.win.VRNavSidebar.refresh();
  h.ctx.UI.hv = 'asset-1';
  side.querySelector('[data-side-nav="gp:Holdings"]').click();
  assert.strictEqual(h.ctx.UI.tab, 'Holdings');
  assert.strictEqual(h.ctx.UI.hv, null, 'Navigating to Holdings clears holding detail selection UI.hv');

  // Mobile drawer flow: Annual -> Monthly -> Dashboard -> Holdings
  h.win.VRMobileDrawer.open();
  h.doc.querySelector('[data-vr-nav="rv:year"]').click();
  assert.strictEqual(h.ctx.UI.tab, 'Reports');
  assert.strictEqual(h.ctx.UI.rv, 'year');

  h.win.VRMobileDrawer.open();
  h.doc.querySelector('[data-vr-nav="rv:month"]').click();
  assert.strictEqual(h.ctx.UI.tab, 'Reports');
  assert.strictEqual(h.ctx.UI.rv, 'month');

  h.win.VRMobileDrawer.open();
  h.doc.querySelector('[data-vr-nav="gp:Dashboard"]').click();
  assert.strictEqual(h.ctx.UI.tab, 'Dashboard');
});

test('repeated VRNavSidebar.refresh() on the same route preserves button node identity (no DOM thrash)', () => {
  const h = makeHarness();
  h.ctx.UI.tab = 'Reports';
  h.ctx.UI.rv = 'year';
  h.win.VRNavSidebar.refresh();

  const side = h.doc.getElementById('vr-side');
  const firstMonthBtn = side.querySelector('[data-side-nav="rv:month"]');
  assert.ok(firstMonthBtn, 'Monthly projection button rendered');

  h.win.VRNavSidebar.refresh();
  h.win.VRNavSidebar.refresh();
  const afterRefreshBtn = side.querySelector('[data-side-nav="rv:month"]');
  assert.strictEqual(afterRefreshBtn, firstMonthBtn, 'Button DOM node must remain identical across same-route refreshes');
});

test('MutationObservers avoid class ping-pong loop between nav chrome and report-maximize', () => {
  const reportMaxJs = fs.readFileSync(path.join(ROOT, 'modules', 'report-maximize', 'report-maximize.js'), 'utf8');
  assert.ok(sideJs.includes('["nav", "m", "who"].forEach') &&
    sideJs.includes('attributeFilter: ["hidden", "aria-selected", "aria-current", "aria-pressed"]'),
    'nav-sidebar.js must not observe class changes on #m');
  assert.ok(js.includes('["nav", "m", "who"].forEach') &&
    js.includes('attributeFilter: ["hidden", "aria-selected", "aria-current", "aria-pressed"]'),
    'mobile-drawer.js must not observe class changes on #m');
  assert.ok(reportMaxJs.includes("#vr-side,#vr-drawer"),
    'report-maximize.js MutationObserver must filter out #vr-side and #vr-drawer mutations');
});

test('View Holding restores top-left Add holding button and 6-column table with Action icons (no Est. at age column)', () => {
  const appJs = fs.readFileSync(path.join(ROOT, 'modules', 'app-core', 'app.js'), 'utf8');
  const holdingsCss = fs.readFileSync(path.join(ROOT, 'modules', 'holdings', 'holdings.css'), 'utf8');
  const holdFn = appJs.slice(appJs.indexOf('function hold(){'), appJs.indexOf('function hin('));
  const holdRowsFn = appJs.slice(appJs.indexOf('function holdRows(){'), appJs.indexOf('function hold(){'));

  assert.ok(holdFn.startsWith('function hold(){') &&
    holdFn.includes('<div class="hp-head"><button type="button" class="p hp-add" id="add">'),
    'hold() renders top-left Add holding button inside .hp-head');
  assert.ok(!holdRowsFn.includes('Est. at age') && !holdRowsFn.includes('hp-gf-'),
    'holdRows() does not include Est. at age column or hp-gf-* classes');
  assert.ok(holdRowsFn.includes('<th class="hp-action-heading">Action</th>') &&
    holdRowsFn.includes('<td class="hp-action-cell">${bt(o)}</td>'),
    'holdRows() renders Action column with View, Edit, Delete icon buttons');
  assert.ok(holdingsCss.includes('button.hp-add span{display:inline!important}'),
    'holdings.css keeps Add holding label visible on mobile');
});

test('mobile drawer body isolates <nav#vr-drawer-body> from base.css fixed mobile nav rules and enables native vertical scroll', () => {
  const bodyRuleMatch = css.match(/html:not\(#vrx\)\s+body\s+nav#vr-drawer-body\.vr-drawer-body\s*\{([^}]*)\}/);
  assert.ok(bodyRuleMatch, 'nav#vr-drawer-body.vr-drawer-body rule must exist in mobile-drawer.css');
  const bodyRule = bodyRuleMatch[1];
  assert.ok(bodyRule.includes('position: relative !important'), 'Drawer body must override base.css mobile nav position:fixed');
  assert.ok(bodyRule.includes('bottom: auto !important') && bodyRule.includes('top: auto !important'),
    'Drawer body must reset base.css mobile nav inset offsets');
  assert.ok(bodyRule.includes('overflow-y: auto !important') && bodyRule.includes('overflow-x: hidden !important'),
    'Drawer body must enforce native vertical scrolling');
  assert.ok(bodyRule.includes('min-height: 0') && bodyRule.includes('flex: 1 1 0%'),
    'Drawer body must remain bounded flex-1 scroll container');
  assert.ok(bodyRule.includes('-webkit-overflow-scrolling: touch') && bodyRule.includes('overscroll-behavior: contain') && bodyRule.includes('touch-action: pan-y'),
    'Drawer body must support touch momentum scrolling without leaking scroll to page');

  const groupMatch = css.match(/html:not\(#vrx\)\s+body\s+\.vr-acc-group\s*\{([^}]*)\}/);
  assert.ok(groupMatch && groupMatch[1].includes('flex: 0 0 auto'),
    '.vr-acc-group must not flex-shrink inside .vr-drawer-body so bottom items never clip');
  const trgMatch = css.match(/html:not\(#vrx\)\s+body\s+\.vr-acc-trigger\s*\{([^}]*)\}/);
  assert.ok(trgMatch && trgMatch[1].includes('flex: 0 0 auto') && trgMatch[1].includes('flex-direction: row'),
    '.vr-acc-trigger must override base.css mobile nav button flex:1 and flex-direction:column');
  const itemMatch = css.match(/html:not\(#vrx\)\s+body\s+\.vr-nav-item\s*\{([^}]*)\}/);
  assert.ok(itemMatch && itemMatch[1].includes('flex: 0 0 auto') && itemMatch[1].includes('flex-direction: row'),
    '.vr-nav-item must override base.css mobile nav button flex:1 and flex-direction:column');

  assert.ok(css.includes('html.vr-drawer-open body {\n    position: fixed;'),
    'iOS Safari background scroll lock must fix body position while drawer is open');
  assert.ok(css.includes('box-sizing: border-box;') && css.includes('touch-action: none;'),
    'Drawer shell uses border-box sizing and backdrop blocks touch scroll propagation');

  assert.ok(sideCss.includes('html.vr-side-on:not(#vrx) body .vr-side-nav') &&
    sideCss.includes('margin: 0;') &&
    sideCss.includes('border: 0;'),
    'Desktop sidebar <nav.vr-side-nav> must reset base.css bare nav margin and bottom border');
  const sideItemMatch = sideCss.match(/html\.vr-side-on:not\(#vrx\)\s+body\s+\.vr-side-item\s*\{([^}]*)\}/);
  assert.ok(sideItemMatch &&
    sideItemMatch[1].includes('flex-direction: row;') &&
    sideItemMatch[1].includes('justify-content: flex-start;') &&
    sideItemMatch[1].includes('text-align: left;') &&
    sideItemMatch[1].includes('text-decoration: none;') &&
    sideItemMatch[1].includes('padding: 0 12px 0 40px !important;'),
    'Desktop sidebar submenu items (.vr-side-item) must out-specify base.css enterprise button rules and stay left-aligned');
  const sideCurMatch = sideCss.match(/html\.vr-side-on:not\(#vrx\)\s+body\s+\.vr-side-item\[aria-current="page"\]\s*\{([^}]*)\}/);
  assert.ok(sideCurMatch &&
    sideCurMatch[1].includes('background: var(--ac) !important;') &&
    sideCurMatch[1].includes('text-decoration: none;'),
    'Active desktop sidebar submenu item must suppress base.css nav button underline and enforce filled pill');
  assert.ok(sideCss.includes('.vr-side-trg::before') && sideCss.includes('.vr-side-item::before') &&
    css.includes('.vr-acc-trigger::before') && css.includes('.vr-nav-item::before'),
    'Desktop sidebar and mobile drawer buttons must suppress base.css phantom nav button::before boxes');
  assert.ok(itemMatch[1].includes('justify-content: flex-start !important;') &&
    itemMatch[1].includes('text-align: left !important;'),
    'Mobile drawer submenu items (.vr-nav-item) must enforce left alignment');
});

test('mobile drawer preserves and restores page scroll position cleanly across open/close paths', () => {
  const h = makeHarness();
  const scrollCalls = [];
  h.win.scrollY = 420;
  h.win.scrollTo = (x, y) => { scrollCalls.push([x, y]); h.win.scrollY = y; };

  h.win.VRMobileDrawer.open();
  assert.ok(h.doc.documentElement.classList.contains('vr-drawer-open'));
  assert.strictEqual(h.doc.body.style.top, '-420px', 'Opening drawer locks body at negative scrollY');

  h.doc.getElementById('vr-drawer-close').click();
  assert.ok(!h.doc.documentElement.classList.contains('vr-drawer-open'));
  assert.strictEqual(h.doc.body.style.top, '', 'Closing drawer clears body top offset');
  assert.deepStrictEqual(scrollCalls[scrollCalls.length - 1], [0, 420], 'Closing drawer restores exact prior scroll position');

  // Verify resize to desktop (>960px) also unlocks body scroll cleanly
  h.win.scrollY = 180;
  h.win.VRMobileDrawer.open();
  assert.strictEqual(h.doc.body.style.top, '-180px');
  h.win.innerWidth = 1024;
  h.dispatchWin('resize');
  assert.strictEqual(h.doc.body.style.top, '', 'Desktop resize clears scroll-lock top offset');
  assert.deepStrictEqual(scrollCalls[scrollCalls.length - 1], [0, 180], 'Desktop resize restores prior scroll position');
});

test('mobile view displays only one theme toggle icon (#vr-mob-theme-btn) and hides desktop #ap-mode across navigation and drawer open/close', () => {
  // CSS contract: #ap-mode hidden <=960px, #vr-mob-theme-btn hidden >=961px (desktop untouched)
  const mq960 = css.slice(css.indexOf('@media (max-width: 960px)'));
  assert.ok(/html:not\(#vrx\)\s+body\s+header\.hd\s+#ap-mode\s*\{\s*display:\s*none\s*!important;/.test(mq960),
    'mobile-drawer.css must hide desktop #ap-mode inside @media (max-width: 960px)');
  assert.ok(/#vr-mob-menu-btn,\s*#vr-mob-theme-btn,/.test(css.slice(0, css.indexOf('@media (max-width: 960px)'))),
    'mobile-drawer.css must keep #vr-mob-theme-btn hidden on desktop (>960px)');

  // Behavioral contract: only one #vr-mob-theme-btn mounted, toggles Dark <-> Light, persists across drawer & navigation
  const h = makeHarness();
  const hdi = h.doc.querySelector('header.hd .hdi');
  assert.strictEqual(hdi.children.filter(c => c.id === 'vr-mob-theme-btn').length, 1,
    'Exactly one mobile theme toggle button should exist in header');

  const btn = h.doc.getElementById('vr-mob-theme-btn');
  assert.strictEqual(btn.hidden, false, 'Mobile theme button is visible when signed in');
  assert.strictEqual(h.doc.documentElement.getAttribute('data-theme'), 'light');

  // Toggle to Dark and verify persistence across drawer open/close and route changes
  btn.click();
  assert.strictEqual(h.doc.documentElement.getAttribute('data-theme'), 'dark');
  assert.strictEqual(h.ctx.S.theme, 'dark');

  h.win.VRMobileDrawer.open();
  h.win.VRMobileDrawer.navigate('gp:Reports:year');
  h.win.VRMobileDrawer.open();
  h.win.VRMobileDrawer.close();
  assert.strictEqual(h.doc.documentElement.getAttribute('data-theme'), 'dark', 'Dark theme persists across navigation and drawer toggle');
  assert.strictEqual(hdi.children.filter(c => c.id === 'vr-mob-theme-btn').length, 1,
    'No duplicate theme button created after drawer open/close and navigation');

  // Toggle back to Light
  btn.click();
  assert.strictEqual(h.doc.documentElement.getAttribute('data-theme'), 'light');
  assert.strictEqual(h.ctx.S.theme, 'light');
});

test('Policies and all 4 Policy reports are integrated as left-menu sub-items on desktop sidebar and mobile drawer while hiding in-page switcher bars', () => {
  const policyUI = fs.readFileSync(path.join(ROOT, 'modules', 'policy', 'policy-ui.js'), 'utf8');
  const policyCss = fs.readFileSync(path.join(ROOT, 'modules', 'policy', 'policy.css'), 'utf8');
  const policyFitCss = fs.readFileSync(path.join(ROOT, 'modules', 'policy', 'policy-fit.css'), 'utf8');

  assert.ok(policyUI.includes('open: function (p, rep)') && policyUI.includes('getState: function ()'),
    'VRPolicyUI exposes open(p, rep) and getState() for left-menu Policy and Policy Report sub-item navigation');
  assert.ok(policyUI.includes("function bar() { return ''; }") && policyUI.includes("function nav() { return ''; }") && !policyUI.includes('class="vp-pills"'),
    'Policies module bar(), nav(), and pRep() do not render redundant in-page Policies/Reports tab or pill bars');
  assert.ok(!policyUI.includes("head('Policy reports'") && !policyUI.includes('Reports built from your policy data.'),
    'pRep() does not render the redundant "Policy reports / Reports built from your policy data." header section');
  assert.ok(policyCss.includes('html body .vp-bar{display:none!important}') &&
    policyCss.includes('html body .rp2-nav.vp-nav{grid-template-columns:repeat(2,1fr);width:min(100%,680px);display:none!important}') &&
    policyCss.includes('html body #vp-pg .vp-pills{display:none!important;margin:0}') &&
    policyFitCss.includes('html body #vp-pg.vpf.vpr>.vp-pills{display:none!important;'),
    'In-page Policies top bar (.vp-bar), bottom dock (.vp-nav), and report pills (.vp-pills) are hidden in favor of left-menu navigation');

  const h = makeHarness();
  h.win.innerWidth = 1280;
  h.win.VRNavSidebar.refresh();
  const side = h.doc.getElementById('vr-side');

  // Expand Policies in desktop sidebar
  side.querySelector('[data-side-acc="policy"]').click();
  const subhds = side.querySelectorAll('#vr-side-pnl-policy .vr-side-subhd').map(el => el.textContent);
  assert.deepStrictEqual(subhds, ['Policy reports'], 'Desktop sidebar Policies panel renders Policy reports subheader');

  for (const [key, label] of [
    ['payout', 'Policy payout details'],
    ['fy', 'Premiums & payouts by year'],
    ['mat', 'Maturity report'],
    ['sum', 'Policy summary']
  ]) {
    const item = side.querySelector(`[data-side-nav="pol:rep:${key}"]`);
    assert.ok(item, `Desktop sidebar item pol:rep:${key} exists`);
    item.click();
    h.win.VRNavSidebar.refresh();
    const cur = side.querySelector('.vr-side-item[aria-current="page"]');
    assert.ok(cur && cur.getAttribute('data-side-nav') === `pol:rep:${key}`,
      `Desktop sidebar highlights active policy report pol:rep:${key}`);
    const bc = h.doc.getElementById('vr-side-bc');
    assert.ok(bc && bc.textContent.includes('Policies') && bc.textContent.includes('Policy reports') && bc.textContent.includes(label),
      `Desktop breadcrumb shows Policies › Policy reports › ${label}`);
  }

  side.querySelector('[data-side-nav="pol:list"]').click();
  h.win.VRNavSidebar.refresh();
  const curList = side.querySelector('.vr-side-item[aria-current="page"]');
  assert.ok(curList && curList.getAttribute('data-side-nav') === 'pol:list', 'Desktop sidebar highlights My policies');
});

test('Settings sub-pages remove top/category tab bars while keeping sidebar and drawer navigation working in-place', () => {
  const appCore = fs.readFileSync(path.join(ROOT, 'modules', 'app-core', 'app.js'), 'utf8');
  const settingsJs = fs.readFileSync(path.join(ROOT, 'modules', 'settings', 'settings.js'), 'utf8');
  const settingsCss = fs.readFileSync(path.join(ROOT, 'modules', 'settings', 'settings.css'), 'utf8');

  assert.ok(!appCore.includes('function setBar(') && !appCore.includes('data-settab'),
    'app-core/app.js removes setBar() and [data-settab] Settings|Help|Users bar');
  assert.ok(appCore.includes("SET.includes(UI.tab)?'':pageBar()"),
    'app-core/app.js renders no redundant bar above Settings, Help, or Users');
  assert.ok(!settingsJs.includes('vrs-tabs') && !settingsJs.includes('data-stab') && !settingsCss.includes('.vrs-tabs'),
    'settings.js and settings.css remove the inner Plan|Reports|Appearance|Data & backup tablist');
  const setNavBlock = js.slice(js.indexOf('if (kind === "set")'), js.indexOf('function showSupportModal'));
  assert.ok(!js.includes('data-stab') && !js.includes('data-settab') && !setNavBlock.includes('setTimeout'),
    'mobile-drawer.js does not poll or depend on removed [data-stab]/[data-settab] DOM buttons');

  const h = makeHarness();
  h.win.innerWidth = 1280;
  h.win.VRNavSidebar.refresh();
  const side = h.doc.getElementById('vr-side');

  side.querySelector('[data-side-acc="settings"]').click();
  const rendersBefore = h.calls.rendered.length;
  side.querySelector('[data-side-nav="set:reports"]').click();
  assert.strictEqual(h.ctx.UI.tab, 'Settings', 'Switching from Dashboard to Settings > Reports opens Settings');
  assert.strictEqual(h.calls.rendered.length, rendersBefore + 1, 'Initial entry into Settings renders once');
  assert.strictEqual(h.win.VRSettings.getTab(), 'reports');
  h.win.VRNavSidebar.refresh();
  assert.strictEqual(side.querySelector('.vr-side-item[aria-current="page"]').getAttribute('data-side-nav'), 'set:reports');
  assert.ok(h.doc.getElementById('vr-side-bc').textContent.includes('Settings') && h.doc.getElementById('vr-side-bc').textContent.includes('Reports'));

  const rendersOnSettings = h.calls.rendered.length;
  for (const [key, label] of [
    ['appearance', 'Appearance'],
    ['data', 'Data & backup'],
    ['plan', 'Plan']
  ]) {
    side.querySelector(`[data-side-nav="set:${key}"]`).click();
    assert.strictEqual(h.win.VRSettings.getTab(), key, `Settings switches to ${key}`);
    assert.strictEqual(h.calls.rendered.length, rendersOnSettings, `Switching to ${key} inside Settings does not trigger full render()`);
    h.win.VRNavSidebar.refresh();
    assert.strictEqual(side.querySelector('.vr-side-item[aria-current="page"]').getAttribute('data-side-nav'), `set:${key}`);
    assert.ok(h.doc.getElementById('vr-side-bc').textContent.includes(label), `Breadcrumb updates to ${label}`);
  }

  side.querySelector('[data-side-nav="set:Help"]').click();
  assert.strictEqual(h.ctx.UI.tab, 'Help');
  h.win.VRNavSidebar.refresh();
  assert.strictEqual(side.querySelector('.vr-side-item[aria-current="page"]').getAttribute('data-side-nav'), 'set:Help');

  side.querySelector('[data-side-nav="set:Users"]').click();
  assert.strictEqual(h.ctx.UI.tab, 'Users');
  h.win.VRNavSidebar.refresh();
  assert.strictEqual(side.querySelector('.vr-side-item[aria-current="page"]').getAttribute('data-side-nav'), 'set:Users');
});

test('Goal Planner Client (gp:Client) keeps desktop sidebar and mobile menu reachable, resets activeGpClientNav on close, and avoids redundant render()', () => {
  // 1. Menu hierarchy places gp:Client in Goal Planner right before Reports
  const h = makeHarness();
  const goalGroup = h.win.VRMobileDrawer.getGroups().find(g => g.id === 'goal');
  assert.ok(goalGroup, 'Goal Planner group exists');
  const gpIds = goalGroup.items.map(i => i.id);
  assert.strictEqual(gpIds[0], 'gp:Dashboard');
  assert.strictEqual(gpIds[1], 'gp:Holdings');
  assert.strictEqual(gpIds[2], 'gp:Client');
  assert.strictEqual(gpIds[3], 'gp:Family');
  assert.strictEqual(gpIds[4], 'rv:year');
  h.win.VRMobileDrawer.navigate('gp:Family');
  assert.strictEqual(h.ctx.UI.tab, 'Family', 'Navigating to gp:Family switches UI.tab to Family');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(h.win.VRMobileDrawer.getRoute())), {
    id: 'gp:Family',
    group: 'goal',
    title: 'Goal Planner \u00B7 Family Info',
    crumbs: ['Goal Planner', 'Family Info']
  });

  // 2. Desktop CSS scopes .gpp-overlay and .gpp-drawer-wide to right of #vr-side (256px) and below z-index 95
  const mqDesktop = sideCss.slice(sideCss.indexOf('@media (min-width: 961px)'));
  assert.ok(mqDesktop.includes('z-index: 95;'), 'Desktop sidebar sits at z-index: 95');
  assert.ok(
    mqDesktop.includes('html.vr-side-on:not(#vrx) body .gpp-overlay') &&
    mqDesktop.includes('html.vr-side-on:not(#vrx) body .gpp-drawer.gpp-drawer-wide') &&
    mqDesktop.includes('left: 256px;') &&
    mqDesktop.includes('width: calc(100% - 256px);') &&
    mqDesktop.includes('z-index: 90;'),
    'Desktop Clients overlay offsets by 256px and stacks below #vr-side (95) and above .rp2-nav (70)'
  );
  assert.ok(mqDesktop.includes('html.vr-side-on:not(#vrx) body #toast') && mqDesktop.includes('z-index: 2100;'),
    'Desktop #toast remains above overlays');

  // 3. Mobile/Tablet CSS keeps header.hd (z-index: 90) and #vr-mob-menu-btn visible above Clients overlay (z-index: 85), below #vr-drawer (2000)
  const mq960 = css.slice(css.indexOf('@media (max-width: 960px)'), css.indexOf('@media (max-width: 600px)'));
  const mq600 = css.slice(css.indexOf('@media (max-width: 600px)'));
  assert.ok(
    mq960.includes('html:not(#vrx) body .gpp-overlay') &&
    mq960.includes('html:not(#vrx) body .gpp-drawer.gpp-drawer-wide') &&
    mq960.includes('top: calc(56px + env(safe-area-inset-top, 0px));') &&
    mq960.includes('height: calc(100dvh - 56px - env(safe-area-inset-top, 0px));') &&
    mq960.includes('z-index: 85;'),
    'Tablet/mobile (<=960px) Clients overlay clears 56px header.hd and stacks at z-index: 85'
  );
  assert.ok(
    mq600.includes('html:not(#vrx) body .gpp-overlay') &&
    mq600.includes('top: calc(52px + env(safe-area-inset-top, 0px));') &&
    mq600.includes('height: calc(100dvh - 52px - env(safe-area-inset-top, 0px));'),
    'Phone (<=600px) Clients overlay clears 52px header.hd'
  );
  assert.ok(css.includes('html:not(#vrx) body #toast') && css.includes('z-index: 2100;'),
    'Mobile #toast remains above overlays and drawers');

  // 4. Behavioral integration with goal-planner-clients.js
  const gppJs = fs.readFileSync(path.join(ROOT, 'modules', 'goal-planner-clients', 'goal-planner-clients.js'), 'utf8');
  let gppClosedCalls = 0;
  let fhpClosedCalls = 0;
  const gppOverlay = { hidden: true, classList: { toggle() {}, remove() {} }, matches: s => s === '[data-gpp-overlay]' };
  const fhpOverlay = { hidden: false, classList: { toggle() {}, remove() {} }, matches: s => s === '[data-fhp-overlay]' };
  const gppTrig = {
    id: 'gpp-sel',
    attrs: {},
    focused: false,
    focus() { this.focused = true; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] || null; }
  };

  // Mount #gpp-sel inside Dashboard harness
  const h2 = makeHarness();
  h2.win.innerWidth = 1280;
  const origGetById = h2.doc.getElementById;
  h2.doc.getElementById = (id) => {
    if (id === 'gpp-sel') return gppTrig;
    if (id === 'gpp-drawer-overlay') return gppOverlay;
    if (id === 'fhp-drawer-overlay') return fhpOverlay;
    return origGetById(id);
  };

  let gppOpenCalls = 0;
  h2.win.gppOpenDrawer = () => {
    gppOpenCalls++;
    gppOverlay.hidden = false;
    h2.win.VRMobileDrawer.setGpClientActive(true);
  };
  h2.win.gppCloseDrawer = (ret, imm) => {
    gppClosedCalls++;
    gppOverlay.hidden = true;
    h2.win.VRMobileDrawer.setGpClientActive(false);
  };
  h2.win.fhpCloseDrawer = () => {
    fhpClosedCalls++;
    fhpOverlay.hidden = true;
  };

  h2.win.VRNavSidebar.refresh();
  const side = h2.doc.getElementById('vr-side');
  const rendersBeforeClient = h2.calls.rendered.length;

  // Click gp:Client from desktop sidebar while already on Dashboard with #gpp-sel mounted
  side.querySelector('[data-side-nav="gp:Client"]').click();
  assert.strictEqual(h2.calls.rendered.length, rendersBeforeClient, 'Navigating to gp:Client on Dashboard avoids redundant render()');
  assert.strictEqual(gppOpenCalls, 1, 'gp:Client opens Goal Planner Clients drawer');
  assert.strictEqual(gppOverlay.hidden, false, '#gpp-drawer-overlay becomes visible');
  assert.strictEqual(fhpClosedCalls, 1, 'Opening gp:Client closes any stale #fhp-drawer-overlay');
  assert.strictEqual(fhpOverlay.hidden, true);
  assert.strictEqual(h2.win.VRMobileDrawer.getRoute().id, 'gp:Client');
  assert.strictEqual(side.querySelector('.vr-side-item[aria-current="page"]').getAttribute('data-side-nav'), 'gp:Client',
    'Desktop sidebar highlights Client while overlay is open');
  assert.ok(h2.doc.getElementById('vr-side-bc').textContent.includes('Client'),
    'Desktop breadcrumb reflects Goal Planner › Client');

  // Closing overlay via setGpClientActive(false) / gppCloseDrawer returns active highlight & breadcrumb to Dashboard without render()
  h2.win.gppCloseDrawer(true);
  assert.strictEqual(h2.calls.rendered.length, rendersBeforeClient, 'Closing Clients overlay does not trigger extra render()');
  assert.strictEqual(h2.win.VRMobileDrawer.getRoute().id, 'gp:Dashboard');
  assert.strictEqual(side.querySelector('.vr-side-item[aria-current="page"]').getAttribute('data-side-nav'), 'gp:Dashboard',
    'Closing Clients overlay resets activeGpClientNav back to Dashboard');
  assert.ok(h2.doc.getElementById('vr-side-bc').textContent.includes('Dashboard'),
    'Breadcrumb returns to Goal Planner › Dashboard');

  // Reopen via gp:Client, then navigate via left menu to Holdings -> overlay closes immediately
  fhpOverlay.hidden = false;
  side.querySelector('[data-side-nav="gp:Client"]').click();
  assert.strictEqual(gppOverlay.hidden, false);
  const closedBeforeNav = gppClosedCalls;
  const fhpClosedBeforeNav = fhpClosedCalls;
  side.querySelector('[data-side-nav="gp:Holdings"]').click();
  assert.strictEqual(gppOverlay.hidden, true, 'Navigating via left menu closes #gpp-drawer-overlay immediately');
  assert.strictEqual(fhpOverlay.hidden, true, 'Navigating via left menu closes #fhp-drawer-overlay immediately');
  assert.ok(gppClosedCalls > closedBeforeNav && fhpClosedCalls > fhpClosedBeforeNav,
    'Left-menu navigation invokes gppCloseDrawer and fhpCloseDrawer');
  assert.strictEqual(h2.ctx.UI.tab, 'Holdings');
  h2.win.VRNavSidebar.refresh();
  assert.strictEqual(side.querySelector('.vr-side-item[aria-current="page"]').getAttribute('data-side-nav'), 'gp:Holdings');

  // 5. Real VM execution of goal-planner-clients.js + mobile-drawer.js + nav-sidebar.js
  const h3 = makeHarness();
  h3.win.innerWidth = 1280;
  let calcCalls3 = 0;
  h3.ctx.GPP_KEYS = ['members', 'start', 'end', 'ret', 'retP', 'hor', 'goal', 'link', 'grat', 'assets', 'policies'];
  h3.ctx.ROLES = ['Self', 'Spouse', 'Child', 'Parent', 'Other'];
  h3.ctx.DEF = () => ({ start: 2026, end: 2049, ret: 58, retP: 58, hor: 6, goal: 50000000, members: [{ age: 40 }], assets: [] });
  h3.ctx.MB = (id, name, role, age) => ({ id, name, role, age });
  h3.ctx.esc = s => String(s == null ? '' : s);
  h3.ctx.dg = h3.doc.getElementById('dg');
  h3.ctx.confirmBox = () => {};
  h3.win.matchMedia = h3.ctx.matchMedia = () => ({ matches: false });
  h3.ctx.S = {
    theme: 'light',
    start: 2026, end: 2049, ret: 58, retP: 58, hor: 6, goal: 50000000, link: false,
    grat: { basic: 0, svc: 0, rem: 0, cap: 0 }, policies: [],
    members: [{ id: 1, name: 'Aarav', role: 'Self', age: 40 }],
    assets: [{ id: 1, name: 'MF', cat: 'Equity', value: 1000000, add: 0, ret: 0.1, type: 'fund' }]
  };
  h3.ctx.S.gpp = {
    active: 'aarav',
    profiles: {
      aarav: { name: 'Aarav', d: JSON.parse(JSON.stringify(h3.ctx.S)), created: 1 },
      bina: {
        name: 'Bina',
        d: {
          members: [{ id: 1, name: 'Bina', role: 'Self', age: 38 }],
          start: 2026, end: 2049, ret: 58, retP: 58, hor: 6, goal: 60000000, link: false,
          grat: { basic: 0, svc: 0, rem: 0, cap: 0 }, policies: [],
          assets: [{ id: 2, name: 'Index', cat: 'Equity', value: 2000000, add: 0, ret: 0.1, type: 'fund' }]
        },
        created: 2
      }
    }
  };
  const gppCss = fs.readFileSync(path.join(ROOT, 'modules', 'goal-planner-clients', 'client-compare.css'), 'utf8');
  assert.ok(gppCss.includes('html body #gpp-drawer .gpp-head') &&
    gppCss.includes('html body #gpp-drawer .gpp-main-card') &&
    gppCss.includes('background:var(--card)'),
    'Goal Planner Clients uses the scoped elevated header and data card');
  const samplePlan = JSON.parse(JSON.stringify(h3.ctx.S.gpp.profiles.aarav.d));
  for (let i = 3; i <= 6; i++) {
    h3.ctx.S.gpp.profiles['client-' + i] = {
      name: 'Client ' + i,
      d: JSON.parse(JSON.stringify(samplePlan)),
      created: i
    };
  }
  h3.ctx.calc = (p) => { calcCalls3++; return { rows: [{ tot: p.assets[0].value, v: p.assets.map(a => a.value) }] }; };
  h3.ctx.ctx = () => { calcCalls3++; return { r0: { tot: h3.ctx.S.assets[0].value }, rr: { tot: 25000000, year: 2044 }, G: h3.ctx.S.goal, yr: 18, tm: 120 }; };
  h3.ctx.clearTimeout = () => {};
  h3.ctx.Object = Object;
  h3.ctx.parseInt = parseInt;
  h3.ctx.parseFloat = parseFloat;
  h3.ctx.isFinite = isFinite;
  vm.runInContext(gppJs, h3.ctx);

  // Mount #gpp-sel on Dashboard via gppDashClient() cleanly (lazy portal, 0 calcCalls)
  const dashMount = h3.doc.createElement('div');
  dashMount.id = 'dsh';
  dashMount.innerHTML = h3.win.gppDashClient();
  h3.doc.getElementById('m').appendChild(dashMount);
  assert.strictEqual(calcCalls3, 0, 'Lazy gppDashClient() triggers zero calc() calls');

  h3.win.VRNavSidebar.refresh();
  const side3 = h3.doc.getElementById('vr-side');
  const renders0 = h3.calls.rendered.length;

  // Click Client in desktop sidebar
  side3.querySelector('[data-side-nav="gp:Client"]').click();
  const gppOvReal = h3.doc.getElementById('gpp-drawer-overlay');
  assert.ok(gppOvReal && gppOvReal.hidden === false, 'Real gp:Client opens #gpp-drawer-overlay');
  assert.strictEqual(h3.calls.rendered.length, renders0, 'Real gp:Client on Dashboard avoids redundant render()');
  assert.strictEqual(side3.querySelector('.vr-side-item[aria-current="page"]').getAttribute('data-side-nav'), 'gp:Client');

  // Verify the redesigned header and keep selection updates in-place.
  const portal3 = h3.doc.getElementById('gpp-drawer-portal');
  assert.ok(portal3 && portal3.querySelector('#gpp-drawer-title'), 'Clients header card is mounted');
  assert.ok(portal3.querySelector('.gpp-head-icon') && portal3.querySelector('.gpp-head-right .dz-client'),
    'Header includes the users icon and active-client selector');
  assert.ok(portal3.querySelector('[data-gpp="add"]') && portal3.querySelector('[data-gpp-search]'),
    'Header action and searchable data card are present');
  assert.strictEqual(portal3.querySelector('#gpp-sel'), null, 'Clients page does not duplicate #gpp-sel');
  assert.strictEqual(portal3.querySelector('[data-gpp-close]'), null, 'Clients page has no close button');
  assert.strictEqual(portal3.querySelector('.gpp-drawer-footer'), null, 'Clients page has no bottom footer');
  assert.strictEqual(h3.doc.activeElement, portal3.querySelector('[data-gpp-search]'),
    'Opening the Clients page focuses its search field');
  const portalHtmlBeforeSelect = portal3.innerHTML;
  const portalDiffBeforeSelect = portal3.__gppHtml;
  const firstRow = portal3.querySelector('[data-gpp-card="aarav"]');
  const selectBoxes = portal3.querySelectorAll('[data-gpp-sel]');
  assert.strictEqual(selectBoxes.length, 6, 'All six test plans have row checkboxes');
  selectBoxes[0].checked = true;
  h3.dispatchDoc('change', selectBoxes[0]);
  assert.strictEqual(portal3.innerHTML, portalHtmlBeforeSelect, 'Row selection does not rebuild portal.innerHTML');
  assert.strictEqual(portal3.__gppHtml, portalDiffBeforeSelect, 'Row selection preserves the portal HTML diff cache');
  assert.strictEqual(portal3.querySelector('[data-gpp-card="aarav"]'), firstRow, 'Row selection preserves existing row nodes');
  assert.ok(firstRow.classList.contains('is-selected'), 'Selected row gets its in-place highlight');
  assert.ok(portal3.querySelector('[data-gpp-sel-all]').indeterminate, 'Select-all shows indeterminate for a partial selection');
  assert.strictEqual(portal3.querySelector('[data-gpp="compare"]').disabled, true, 'Compare stays disabled with one plan');
  selectBoxes[1].checked = true;
  h3.dispatchDoc('change', selectBoxes[1]);
  assert.strictEqual(portal3.querySelector('[data-gpp="compare"]').disabled, false, 'Compare enables at two plans');
  assert.ok(portal3.querySelector('[data-gpp-compare-label]').textContent.includes('2'), 'Compare count updates without rebuilding');

  const selectAll = portal3.querySelector('[data-gpp-sel-all]');
  selectAll.checked = true;
  h3.dispatchDoc('change', selectAll);
  assert.strictEqual(portal3.querySelectorAll('[data-gpp-sel]').filter(box => box.checked).length, 5,
    'Select-all is capped at five visible plans');
  assert.strictEqual(selectAll.checked, false, 'Select-all remains partial when more than five plans are visible');
  assert.strictEqual(selectAll.indeterminate, true, 'Select-all is indeterminate when the five-plan cap leaves rows unselected');
  selectAll.checked = false;
  h3.dispatchDoc('change', selectAll);
  assert.strictEqual(portal3.querySelectorAll('[data-gpp-sel]').filter(box => box.checked).length, 0,
    'Unchecking select-all clears every plan selection');
  assert.strictEqual(selectAll.indeterminate, false, 'Clearing all resets select-all state');

  // Close through the always-visible desktop sidebar, not a removed close button.
  side3.querySelector('[data-side-nav="gp:Dashboard"]').click();
  assert.strictEqual(gppOvReal.hidden, true, 'Sidebar navigation closes #gpp-drawer-overlay');
  assert.strictEqual(side3.querySelector('.vr-side-item[aria-current="page"]').getAttribute('data-side-nav'), 'gp:Dashboard',
    'Sidebar close resets activeGpClientNav back to Dashboard');

  // Reopen via gp:Client, close via backdrop click
  side3.querySelector('[data-side-nav="gp:Client"]').click();
  assert.strictEqual(gppOvReal.hidden, false);
  gppOvReal.click();
  assert.strictEqual(gppOvReal.hidden, true, 'Backdrop click hides #gpp-drawer-overlay');
  assert.strictEqual(side3.querySelector('.vr-side-item[aria-current="page"]').getAttribute('data-side-nav'), 'gp:Dashboard');

  // Reopen via gp:Client, close via Escape key
  side3.querySelector('[data-side-nav="gp:Client"]').click();
  assert.strictEqual(gppOvReal.hidden, false);
  h3.dispatchKey('Escape');
  assert.strictEqual(gppOvReal.hidden, true, 'Escape hides #gpp-drawer-overlay');
  assert.strictEqual(side3.querySelector('.vr-side-item[aria-current="page"]').getAttribute('data-side-nav'), 'gp:Dashboard');

  // Reopen via gp:Client, switch client via switchAndClose
  side3.querySelector('[data-side-nav="gp:Client"]').click();
  assert.strictEqual(gppOvReal.hidden, false);
  h3.doc.querySelector('[data-gpp="switch:bina"]').click();
  assert.strictEqual(gppOvReal.hidden, true, 'switchAndClose hides #gpp-drawer-overlay');
  assert.strictEqual(h3.ctx.S.gpp.active, 'bina', 'Client switches to bina');
  h3.win.VRNavSidebar.refresh();
  assert.strictEqual(side3.querySelector('.vr-side-item[aria-current="page"]').getAttribute('data-side-nav'), 'gp:Dashboard',
    'switchAndClose resets activeGpClientNav back to Dashboard');

  // Reopen via gp:Client, navigate via left menu to Holdings -> overlay closes immediately
  side3.querySelector('[data-side-nav="gp:Client"]').click();
  const gppOvRebuilt = h3.doc.getElementById('gpp-drawer-overlay');
  assert.strictEqual(gppOvRebuilt.hidden, false);
  side3.querySelector('[data-side-nav="gp:Holdings"]').click();
  assert.strictEqual(gppOvRebuilt.hidden, true, 'Navigating to Holdings closes #gpp-drawer-overlay immediately');
  assert.strictEqual(h3.ctx.UI.tab, 'Holdings');
});

console.log(`All ${passed} navigation tests passed.`);
