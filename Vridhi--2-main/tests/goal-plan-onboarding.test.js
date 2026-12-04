#!/usr/bin/env node
'use strict';

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const gppSource = fs.readFileSync(path.join(ROOT, 'modules', 'goal-planner-clients', 'goal-planner-clients.js'), 'utf8');
const famSource = fs.readFileSync(path.join(ROOT, 'modules', 'family-management', 'family-management.js'), 'utf8');
const appSource = fs.readFileSync(path.join(ROOT, 'modules', 'app-core', 'app.js'), 'utf8');
const drawerSource = fs.readFileSync(path.join(ROOT, 'modules', 'app-shell', 'mobile-drawer.js'), 'utf8');
const cssSource = fs.readFileSync(path.join(ROOT, 'modules', 'goal-planner-clients', 'client-compare.css'), 'utf8');
const htmlSource = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  PASS:', name);
}

console.log('Running Goal Planner Onboarding, Family Info & First-Time Dashboard tests...');

test('static wiring: index.html, app.js, mobile-drawer.js, and client-compare.css are consistent and CSP-safe', () => {
  assert.ok(appSource.includes("const GP=['Holdings','Reports','Dashboard','Family'];"),
    'GP includes Family tab for Goal Planner -> Family Info');
  assert.ok(appSource.includes('function gpProfileBanner()') && appSource.includes('gpProfileBanner()+window.vrWelcome(window.VRW_GOAL)'),
    'First-time Goal Planner empty state renders saved client profile banner above vrWelcome');
  assert.ok(appSource.includes('Family:gpFamilyPage') && appSource.includes('window.VRFamily.goalProfileCard'),
    'app.js renders Client Goal Profile card on both Family Info and Settings Plan');
  assert.ok(appSource.includes("id==='gp-age'||id==='gp-ret'||id==='gp-goal'") && appSource.includes('syncHorizonForRet()'),
    'app.js wires two-way profile updates with horizon auto-extension');
  assert.ok(drawerSource.includes('{ id: "gp:Family", label: "Family Info" }') && drawerSource.includes('if (tab === "Family")'),
    'mobile-drawer.js exposes Goal Planner -> Family Info route');
  assert.ok(cssSource.includes('.gpp-form-grid') && cssSource.includes('.gp-prof-card') && cssSource.includes('.gp-profile-banner'),
    'client-compare.css defines responsive styles for Add Client form, Family Info profile card, and Dashboard banner');
  assert.strictEqual((cssSource.match(/\{/g) || []).length, (cssSource.match(/\}/g) || []).length,
    'client-compare.css has balanced braces');
  assert.ok(!/\son(input|change|click|submit)=/i.test(gppSource) && !/\son(input|change|click|submit)=/i.test(famSource),
    'No inline DOM event handlers introduced (strict CSP)');
  assert.ok(htmlSource.includes('app.js?v=184') && htmlSource.includes('family-management.js?v=145') &&
    htmlSource.includes('goal-planner-clients.js?v=148') && htmlSource.includes('mobile-drawer.js?v=5') &&
    /client-compare\.css\?v=1[3-9]/.test(htmlSource),
    'index.html bumps cache-busting query versions for all modified assets');
});

function createGppHarness() {
  const keys = ['members', 'start', 'end', 'ret', 'retP', 'hor', 'goal', 'link', 'grat', 'assets', 'policies'];
  const base = {
    members: [{ id: 1, name: 'Asha', role: 'Self', age: 48 }],
    start: 2026,
    end: 2049,
    ret: 57,
    retP: 57,
    hor: 6,
    goal: 50000000,
    link: false,
    grat: { basic: 0, svc: 0, rem: 0, cap: 0 },
    assets: [],
    policies: []
  };
  const state = Object.assign({}, JSON.parse(JSON.stringify(base)), {
    gpp: {
      active: 'asha',
      profiles: {
        asha: { name: 'Asha', d: JSON.parse(JSON.stringify(base)), created: 1 }
      }
    }
  });
  const listeners = {};
  const elements = {
    'gpp-n': { id: 'gpp-n', value: '', focus() {}, select() {} },
    'gpp-age': { id: 'gpp-age', value: '48' },
    'gpp-ret': { id: 'gpp-ret', value: '57', min: '1', max: '100' },
    'gpp-goal': { id: 'gpp-goal', value: '5' },
    'gpp-goal-hint': { id: 'gpp-goal-hint', textContent: '' },
    'gpp-e': { id: 'gpp-e', textContent: '' },
    'gpp-drawer-overlay': { hidden: true, classList: { toggle() {}, remove() {} } },
    'gpp-sel': { focused: false, attributes: {}, focus() { this.focused = true; }, setAttribute(k, v) { this.attributes[k] = v; } }
  };
  const body = {
    appendChild(el) { elements[el.id] = el; }
  };
  const dialog = {
    innerHTML: '',
    className: '',
    open: false,
    listeners: {},
    addEventListener(name, cb) { this.listeners[name] = cb; },
    showModal() { this.open = true; },
    close() { this.open = false; if (this.listeners.close) this.listeners.close(); }
  };
  let saves = 0, renders = 0, formOpens = 0;
  const toasts = [];
  const context = {
    window: null,
    S: state,
    UI: { tab: 'Dashboard', rv: 'year', q: '', cat: 'All', sel: null, rq: '', fq: '', frl: 'All', fk: 'role', fd: 1 },
    GPP_KEYS: keys,
    ROLES: ['Self', 'Spouse', 'Child', 'Parent', 'Other'],
    VR_PROD: false,
    VRSB: null,
    VR_ACCESS: null,
    DEF() {
      return {
        start: 2026, end: 2049, ret: 57, retP: 57, hor: 6, goal: 50000000,
        members: [{ age: 48 }], assets: []
      };
    },
    MB(id, name, role, age, cls, college) { return { id, name, role, age, cls: cls || 1, college: college == null ? 4 : college }; },
    save() { saves++; if (context.window.gppSync) context.window.gppSync(); },
    render() { renders++; },
    form() { formOpens++; },
    calc(plan) { return { rows: [{ v: plan.assets.map(a => a.value) }] }; },
    ctx() { return { r0: { tot: 0 }, rr: { tot: 0, year: 2050 }, G: context.S.goal, yr: context.S.ret - context.S.members[0].age, tm: null }; },
    f(v) { return '\u20b9 ' + Math.round(v).toLocaleString('en-IN'); },
    cr(v) { return Math.abs(v) >= 1e7 ? '\u20b9 ' + (v / 1e7).toFixed(2) + ' Cr' : '\u20b9 ' + Math.round(v).toLocaleString('en-IN'); },
    esc(v) { return String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
    document: {
      addEventListener(name, cb) { listeners[name] = cb; },
      getElementById(id) { return elements[id] || null; },
      createElement(tag) { return { tagName: tag, id: '', innerHTML: '' }; },
      body,
      querySelector() { return null; },
      querySelectorAll() { return []; },
      activeElement: null
    },
    dg: dialog,
    toast(m) { toasts.push(m); },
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
  vm.runInContext(famSource, context);
  return { context, state, elements, dialog, listeners, toasts, getStats: () => ({ saves, renders, formOpens }) };
}

test('Start Your Goal Plan modal collects Name, Current Age, Target Retirement Age, and Target Corpus and persists them without clamping', () => {
  const h = createGppHarness();
  h.listeners.click({
    target: { closest(sel) { return sel === '[data-gpp]' ? { dataset: { gpp: 'add' } } : null; } }
  });
  assert.strictEqual(h.dialog.open, true, 'Add Client dialog opens');
  assert.ok(h.dialog.innerHTML.includes('id="gpp-n"') && h.dialog.innerHTML.includes('id="gpp-age"') &&
    h.dialog.innerHTML.includes('id="gpp-ret"') && h.dialog.innerHTML.includes('id="gpp-goal"') &&
    h.dialog.innerHTML.includes('id="gpp-goal-hint"'),
    'Dialog renders Name, Current Age, Target Retirement Age, Target Corpus, and formatted hint');

  // Test live hint update on input
  h.elements['gpp-goal'].value = '8.5';
  h.listeners.input({ target: h.elements['gpp-goal'] });
  assert.ok(h.elements['gpp-goal-hint'].textContent.includes('8.50 Cr'), 'Live target corpus hint updates in ₹ Cr');

  // Fill valid young client profile whose ret (60) exceeds default 23-year horizon from age 28 (28+23=51)
  h.elements['gpp-n'].value = 'Rohan Verma';
  h.elements['gpp-age'].value = '28';
  h.elements['gpp-ret'].value = '60';
  h.elements['gpp-goal'].value = '8.5';

  h.listeners.submit({ target: { id: 'gpp-f', dataset: { mode: 'add' } }, preventDefault() {} });
  assert.strictEqual(h.dialog.open, false, 'Valid submit closes Add Client dialog');
  assert.strictEqual(h.state.gpp.active, 'rohan-verma', 'New client becomes active');
  assert.strictEqual(h.state.members[0].name, 'Rohan Verma');
  assert.strictEqual(h.state.members[0].age, 28, 'Client Current Age saved to S.members[0].age');
  assert.strictEqual(h.state.ret, 60, 'Target Retirement Age saved to S.ret');
  assert.strictEqual(h.state.retP, 60, 'Target Retirement Age saved to S.retP');
  assert.strictEqual(h.state.goal, 85000000, 'Target Corpus saved in rupees to S.goal');
  assert.ok(h.state.end >= h.state.start + (60 - 28), 'Forecast end year auto-extends so S.ret=60 is never clamped');

  const stored = h.state.gpp.profiles['rohan-verma'].d;
  assert.strictEqual(stored.members[0].age, 28, 'Profile snapshot persists Current Age');
  assert.strictEqual(stored.ret, 60, 'Profile snapshot persists Target Retirement Age');
  assert.strictEqual(stored.goal, 85000000, 'Profile snapshot persists Target Corpus');
  assert.strictEqual(stored.end, h.state.end, 'Profile snapshot persists extended horizon');
  assert.ok(h.getStats().saves > 0 && h.getStats().formOpens === 1, 'Persists via save() and opens Add Holding dialog after creation');

  // Verify hero inner and Clients table reflect the new client values immediately
  const hero = h.context.gppHeroInner();
  assert.ok(hero.includes('Rohan Verma') && hero.includes('Age 28') && hero.includes('retiring at 60') && hero.includes('8.50 Cr'),
    'Dashboard hero reflects saved Name, Age, Target Retirement Age, and Target Corpus');
  const drawerHtml = h.context.gppDrawerHTML();
  assert.ok(drawerHtml.includes('Rohan Verma') && drawerHtml.includes('8.50 Cr'),
    'Clients table shows saved Target Corpus for new client');

  // Verify VRFamily.goalProfileCard displays the exact saved values on Family Info
  h.context.UI.tab = 'Family';
  const card = h.context.VRFamily.goalProfileCard({
    state: h.state,
    ui: h.context.UI,
    clientName: h.context.gppActiveName(),
    formatMoney: h.context.f,
    formatCrore: h.context.cr
  });
  assert.ok(card.includes('Client Goal Profile') && card.includes('Rohan Verma') &&
    card.includes('id="gp-age"') && card.includes('value="28"') &&
    card.includes('id="gp-ret"') && card.includes('value="60"') &&
    card.includes('id="gp-goal"') && card.includes('value="8.5"') &&
    card.includes('32 yrs') && card.includes('data-go="Dashboard"'),
    'Family Info Client Goal Profile card renders all saved onboarding fields and Open Dashboard button');
});

test('Start Your Goal Plan enforces field validation and read-only RBAC guard', () => {
  const h = createGppHarness();
  const openAdd = () => h.listeners.click({
    target: { closest(sel) { return sel === '[data-gpp]' ? { dataset: { gpp: 'add' } } : null; } }
  });

  // Invalid age
  openAdd();
  h.elements['gpp-n'].value = 'Meera';
  h.elements['gpp-age'].value = '105';
  h.elements['gpp-ret'].value = '60';
  h.elements['gpp-goal'].value = '5';
  h.listeners.submit({ target: { id: 'gpp-f', dataset: { mode: 'add' } }, preventDefault() {} });
  assert.strictEqual(h.dialog.open, true, 'Invalid age keeps dialog open');
  assert.ok(/age/i.test(h.elements['gpp-e'].textContent), 'Shows age validation error');

  // Retirement age <= current age
  h.elements['gpp-age'].value = '45';
  h.elements['gpp-ret'].value = '45';
  h.listeners.submit({ target: { id: 'gpp-f', dataset: { mode: 'add' } }, preventDefault() {} });
  assert.strictEqual(h.dialog.open, true, 'Retirement age <= current age keeps dialog open');
  assert.ok(/retirement age/i.test(h.elements['gpp-e'].textContent), 'Shows retirement age validation error');

  // Retirement age exceeding max 60-year horizon (age 20, ret 90 -> max 80)
  h.elements['gpp-age'].value = '20';
  h.elements['gpp-ret'].value = '90';
  h.listeners.submit({ target: { id: 'gpp-f', dataset: { mode: 'add' } }, preventDefault() {} });
  assert.strictEqual(h.dialog.open, true, 'Retirement age exceeding 60-year horizon keeps dialog open');
  assert.ok(/at most 80/i.test(h.elements['gpp-e'].textContent), 'Shows horizon-capped max retirement age error');

  // Invalid target corpus
  h.elements['gpp-age'].value = '35';
  h.elements['gpp-ret'].value = '60';
  h.elements['gpp-goal'].value = '0';
  h.listeners.submit({ target: { id: 'gpp-f', dataset: { mode: 'add' } }, preventDefault() {} });
  assert.strictEqual(h.dialog.open, true, 'Non-positive target corpus keeps dialog open');
  assert.ok(/target corpus/i.test(h.elements['gpp-e'].textContent), 'Shows target corpus validation error');
  h.dialog.close();

  // Read-only RBAC enforcement
  h.context.VR_PROD = true;
  h.context.VRSB = {};
  h.context.VR_ACCESS = { permissions: ['read_data', 'access_goal_planner'] };
  openAdd();
  assert.strictEqual(h.dialog.open, false, 'Read-only account cannot open Add Client dialog');
  assert.ok(h.toasts.some(t => /read-only/i.test(t)), 'Read-only account receives read-only toast');
});

console.log(`\nAll ${passed}/${passed} Goal Planner Onboarding & Family Info tests passed.`);
