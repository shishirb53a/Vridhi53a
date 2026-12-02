#!/usr/bin/env node
'use strict';

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const engineSource = fs.readFileSync(path.join(root, 'modules', 'retirement-planner', 'engine.js'), 'utf8');
const stressEngineSource = fs.readFileSync(path.join(root, 'modules', 'stress-test', 'engine.js'), 'utf8');
const stressUiSource = fs.readFileSync(path.join(root, 'modules', 'stress-test', 'ui.js'), 'utf8');
const stressCss = fs.readFileSync(path.join(root, 'modules', 'stress-test', 'stress-test.css'), 'utf8');

// 1. Static CSS checks for maximized flex scroll container & 2-axis scrolling
assert.ok(
  stressCss.includes('.st-scen-card.st-max #st-rr,.st-eng-card.st-max #st-eng-rr{flex:1;min-height:0;display:flex;flex-direction:column}') &&
  stressCss.includes('.st-scen-card.st-max .st-wrap,.st-eng-card.st-max .st-wrap{flex:1;min-height:0;max-height:none;overflow:auto;') &&
  !stressCss.includes('.st-scen-card.st-max .st-wrap,.st-eng-card.st-max .st-wrap{flex:1;max-height:none;overflow-x:hidden;'),
  'Maximized CSS constrains #st-rr/#st-eng-rr flex height and permits vertical & horizontal scrolling in .st-wrap'
);

// 2. Behavioral DOM VM test (no external jsdom dependency required)
function runScenario() {
  const docListeners = {};
  const hostListeners = {};

  function makeClassList(initial = []) {
    const set = new Set(initial);
    return {
      add(...xs) { xs.forEach(x => set.add(x)); },
      remove(...xs) { xs.forEach(x => set.delete(x)); },
      toggle(x, f) { if (f === undefined) { if (set.has(x)) set.delete(x); else set.add(x); } else if (f) set.add(x); else set.delete(x); },
      contains(x) { return set.has(x); }
    };
  }

  let activeEl = null;
  let maxBtn = null;
  let engMaxBtn = null;
  let scenWrap = null;
  let engWrap = null;
  let scenRow = null;
  let engRow = null;
  let searchInput = null;
  let sortSelect = null;
  let msdPopupBtn = null;
  let currentMaxMode = false;
  let currentEngMaxMode = false;

  function makeNode(tagName, opts = {}) {
    const node = {
      tagName,
      id: opts.id || '',
      isContentEditable: false,
      scrollLeft: 0,
      scrollTop: 0,
      clientWidth: opts.clientWidth || 600,
      scrollWidth: opts.scrollWidth || 1200,
      offsetWidth: opts.offsetWidth || 1200,
      style: { zoom: '', width: '', setProperty() {}, removeProperty() {} },
      classList: makeClassList(opts.classes || []),
      attrs: opts.attrs || {},
      focused: false,
      focusOpts: null,
      focus(o) { this.focused = true; this.focusOpts = o || null; activeEl = this; },
      getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      removeAttribute(k) { delete this.attrs[k]; },
      matches(sel) {
        if (sel === '[data-set]') return false;
        if (sel === '[data-st=client]') return false;
        return false;
      },
      closest(sel) { return opts.closest ? opts.closest(sel, node) : null; },
      querySelector() { return null; },
      querySelectorAll() { return []; }
    };
    return node;
  }

  const host = {
    isConnected: true,
    _html: '',
    addEventListener(name, cb) { (hostListeners[name] = hostListeners[name] || []).push(cb); },
    get innerHTML() { return this._html; },
    set innerHTML(val) {
      this._html = val;
      currentMaxMode = val.includes('st-scen-card st-max');
      currentEngMaxMode = val.includes('st-eng-card st-max');
      assert.ok(val.includes('<div class="st-wrap" tabindex="-1">'), 'Scenarios .st-wrap renders with tabindex="-1"');
      assert.ok(val.includes('<div class="st-wrap st-short" tabindex="-1">'), 'Engine .st-wrap renders with tabindex="-1"');

      const scenCard = {
        querySelector(sel) { return sel === '.st-wrap' ? scenWrap : null; }
      };
      const engCard = {
        querySelector(sel) { return sel === '.st-wrap' ? engWrap : null; }
      };

      scenWrap = makeNode('DIV', {
        classes: ['st-wrap'],
        attrs: { tabindex: '-1' },
        closest(sel, self) {
          if (sel === '[hidden]') return null;
          if (sel === '#st-rr .st-wrap, #st-eng-rr .st-wrap') return self;
          if (sel === '.st-root') return host;
          return null;
        }
      });
      scenWrap.querySelector = sel => sel === 'table.st-t' ? makeNode('TABLE') : null;

      engWrap = makeNode('DIV', {
        classes: ['st-wrap', 'st-short'],
        attrs: { tabindex: '-1' },
        closest(sel, self) {
          if (sel === '[hidden]') return null;
          if (sel === '#st-rr .st-wrap, #st-eng-rr .st-wrap') return self;
          if (sel === '.st-root') return host;
          return null;
        }
      });
      engWrap.querySelector = sel => sel === 'table.st-t' ? makeNode('TABLE') : null;

      scenRow = makeNode('TR', {
        attrs: { 'data-st-r': '2', 'aria-selected': 'false' },
        closest(sel, self) {
          if (sel === '#st-rr tr[data-st-r]') return self;
          if (sel === '#st-rr .st-wrap, #st-eng-rr .st-wrap') return scenWrap;
          return null;
        }
      });

      engRow = makeNode('TR', {
        attrs: { 'data-st-er': '5', 'aria-selected': 'false' },
        closest(sel, self) {
          if (sel === '#st-eng-rr tr[data-st-er]') return self;
          if (sel === '#st-rr .st-wrap, #st-eng-rr .st-wrap') return engWrap;
          return null;
        }
      });

      maxBtn = makeNode('BUTTON', {
        attrs: { 'data-st-max': '' },
        closest(sel, self) {
          if (sel === '[hidden]') return null;
          if (sel === '[data-st-max]') return self;
          if (sel === '.st-scen-card.st-max, .st-eng-card.st-max') return currentMaxMode ? scenCard : null;
          if (sel === '.st-root') return host;
          return null;
        }
      });

      engMaxBtn = makeNode('BUTTON', {
        attrs: { 'data-st-eng-max': '' },
        closest(sel, self) {
          if (sel === '[hidden]') return null;
          if (sel === '[data-st-eng-max]') return self;
          if (sel === '.st-scen-card.st-max, .st-eng-card.st-max') return currentEngMaxMode ? engCard : null;
          if (sel === '.st-root') return host;
          return null;
        }
      });

      searchInput = makeNode('INPUT', {
        id: 'st-rq',
        closest(sel) { return sel === '.st-root' ? host : null; }
      });
      sortSelect = makeNode('SELECT', {
        id: 'st-rsf',
        closest(sel) { return sel === '.st-root' ? host : null; }
      });
      msdPopupBtn = makeNode('BUTTON', {
        closest(sel) {
          if (sel === '.msd-p') return {};
          if (sel === '.st-scen-card.st-max, .st-eng-card.st-max') return scenCard;
          return null;
        }
      });
    },
    querySelector(sel) {
      if (sel === '.st-scen-card.st-max .st-wrap') return currentMaxMode ? scenWrap : null;
      if (sel === '.st-eng-card.st-max .st-wrap') return currentEngMaxMode ? engWrap : null;
      if (sel === '.st-scen-card.st-max .st-wrap, .st-eng-card.st-max .st-wrap') return currentMaxMode ? scenWrap : (currentEngMaxMode ? engWrap : null);
      if (sel === '[data-st-max]') return maxBtn;
      if (sel === '[data-st-eng-max]') return engMaxBtn;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === '#st-rr [data-st-r]') return [scenRow];
      if (sel === '#st-eng-rr [data-st-er]') return [engRow];
      return [];
    }
  };

  const docBody = makeNode('BODY', { closest() { return null; } });
  const doc = {
    body: docBody,
    documentElement: makeNode('HTML', { closest() { return null; } }),
    addEventListener(name, cb) { (docListeners[name] = docListeners[name] || []).push(cb); },
    removeEventListener() {},
    getElementById() { return null; },
    querySelector() { return null; }
  };

  const ctx = {
    window: null,
    document: doc,
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    MutationObserver: class { observe() {} },
    requestAnimationFrame() { return 1; },
    Intl, Date, JSON, Object, Array, String, Number, Math, Set, Map, RegExp, Error, console
  };
  ctx.window = ctx;
  ctx.window.addEventListener = () => {};
  ctx.window.removeEventListener = () => {};
  vm.createContext(ctx);
  vm.runInContext(engineSource, ctx);
  vm.runInContext(stressEngineSource, ctx);
  vm.runInContext(stressUiSource, ctx);

  const FH = ctx.FreedomHorizon;
  const inp = Object.assign(FH.defaults(), {
    age: 48, children: 0, until: 74, corpus: 30000000, roi: 8.05, preOn: '0',
    houseFund: 14000000, buffer: 1500000, bufferRoi: 6, monthly: 112000,
    houseInflation: 4, reduceAge: 60, reducePercent: 0, incomeOn: '0', lumpCount: '0'
  });
  const provider = {
    clients: () => [{ id: 'a', name: 'Shishir' }],
    activeId: () => 'a',
    inputs: () => inp,
    settings: () => null,
    saveSettings() {}
  };

  const api = ctx.StressTestUI.mount(host, provider);
  assert.ok(!currentMaxMode, 'Starts unmaximized');

  function dispatchKey(key, target, mods = {}) {
    let prevented = false;
    const evt = {
      key,
      target,
      altKey: !!mods.altKey,
      ctrlKey: !!mods.ctrlKey,
      metaKey: !!mods.metaKey,
      get defaultPrevented() { return prevented; },
      preventDefault() { prevented = true; }
    };
    for (const cb of (hostListeners.keydown || [])) cb(evt);
    // Simulate bubbling to document when target is inside host or directly on document
    for (const cb of (docListeners.keydown || [])) cb(evt);
    return prevented;
  }

  // Click Maximize button on Scenarios
  for (const cb of (hostListeners.click || [])) cb({ target: maxBtn });
  assert.strictEqual(currentMaxMode, true, 'Maximize activates .st-scen-card.st-max');
  assert.strictEqual(activeEl, scenWrap, 'Maximize focuses .st-scen-card.st-max .st-wrap');
  assert.strictEqual(scenWrap.focusOpts && scenWrap.focusOpts.preventScroll, true, 'Focus uses preventScroll:true to avoid moving background page');

  // Press ArrowDown, ArrowRight, ArrowLeft, ArrowUp immediately without clicking a row first
  assert.strictEqual(dispatchKey('ArrowDown', activeEl), true, 'ArrowDown prevented default inside maximized table');
  assert.strictEqual(scenWrap.scrollTop, 48, 'ArrowDown scrolls maximized table down by 48px');
  assert.strictEqual(dispatchKey('ArrowRight', activeEl), true, 'ArrowRight prevented default inside maximized table');
  assert.strictEqual(scenWrap.scrollLeft, 48, 'ArrowRight scrolls maximized table right by 48px');
  assert.strictEqual(dispatchKey('ArrowLeft', activeEl), true, 'ArrowLeft prevented default inside maximized table');
  assert.strictEqual(scenWrap.scrollLeft, 0, 'ArrowLeft scrolls maximized table left back to 0');
  assert.strictEqual(dispatchKey('ArrowUp', activeEl), true, 'ArrowUp prevented default at top so background page never scrolls');
  assert.strictEqual(scenWrap.scrollTop, 0, 'ArrowUp scrolls maximized table back to top');

  // Arrow keys while focused on a table row + Enter row selection preserved
  assert.strictEqual(dispatchKey('ArrowDown', scenRow), true, 'ArrowDown scrolls .st-wrap when row is focused');
  assert.strictEqual(scenWrap.scrollTop, 48, 'Row focus ArrowDown advances scrollTop without double scrolling');
  assert.strictEqual(dispatchKey('Enter', scenRow), true, 'Enter on row still triggers row highlight');
  assert.strictEqual(scenRow.getAttribute('aria-selected'), 'true', 'Row highlight updates aria-selected');

  // Arrow keys while focused on Restore button or document.body in maximized mode still scroll .st-wrap
  assert.strictEqual(dispatchKey('ArrowRight', maxBtn), true, 'ArrowRight on Restore button inside maximized overlay scrolls .st-wrap');
  assert.strictEqual(scenWrap.scrollLeft, 48, 'Restore-button fallback advances scrollLeft cleanly');
  assert.strictEqual(dispatchKey('ArrowDown', docBody), true, 'ArrowDown when focus is on document.body falls back to maximized .st-wrap');
  assert.strictEqual(scenWrap.scrollTop, 96, 'document.body fallback scrolls .st-wrap cleanly without double scroll');

  // Inputs, selects, dropdown popups, and modifier keys are never hijacked
  assert.strictEqual(dispatchKey('ArrowLeft', searchInput), false, 'Search input #st-rq preserves native ArrowLeft navigation');
  assert.strictEqual(dispatchKey('ArrowDown', sortSelect), false, 'Sort select #st-rsf preserves native ArrowDown selection');
  assert.strictEqual(dispatchKey('ArrowDown', msdPopupBtn), false, 'Dropdown popup controls are not hijacked');
  assert.strictEqual(dispatchKey('ArrowLeft', scenWrap, { altKey: true }), false, 'Modifier-key combinations (Alt+ArrowLeft) are ignored');

  // Escape exits Maximize and returns focus to [data-st-max]
  assert.strictEqual(dispatchKey('Escape', scenWrap), true, 'Escape restores maximized Scenarios table');
  assert.strictEqual(currentMaxMode, false, 'Maximize class removed on Escape');
  assert.strictEqual(activeEl, maxBtn, 'Focus returns cleanly to [data-st-max] after Escape');

  // Engine & Notes maximize + arrow scrolling + restore focus
  for (const cb of (hostListeners.click || [])) cb({ target: engMaxBtn });
  assert.strictEqual(currentEngMaxMode, true, 'Engine Maximize activates .st-eng-card.st-max');
  assert.strictEqual(activeEl, engWrap, 'Engine Maximize focuses .st-eng-card.st-max .st-wrap');
  assert.strictEqual(dispatchKey('ArrowDown', activeEl), true);
  assert.strictEqual(dispatchKey('ArrowRight', activeEl), true);
  assert.strictEqual(engWrap.scrollTop, 48, 'Engine maximized table scrolls vertically on ArrowDown');
  assert.strictEqual(engWrap.scrollLeft, 48, 'Engine maximized table scrolls horizontally on ArrowRight');
  for (const cb of (hostListeners.click || [])) cb({ target: engMaxBtn });
  assert.strictEqual(currentEngMaxMode, false, 'Clicking Restore exits Engine maximized mode');
  assert.strictEqual(activeEl, engMaxBtn, 'Engine Restore returns focus to [data-st-eng-max]');

  // Non-maximized arrow scrolling on focused row/wrapper
  assert.strictEqual(dispatchKey('ArrowDown', engRow), true, 'Non-maximized row ArrowDown scrolls #st-eng-rr .st-wrap');
  assert.strictEqual(engWrap.scrollTop, 48, 'Non-maximized .st-wrap scrolls down cleanly');

  assert.strictEqual(typeof api.toggleMax, 'function');
  console.log('  ok   Stress Test maximized and normal tables support 4-way arrow scrolling and proper focus management');
}

runScenario();
