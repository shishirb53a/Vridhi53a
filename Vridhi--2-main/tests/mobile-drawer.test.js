#!/usr/bin/env node
'use strict';

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const assert = require('assert');

const moduleDir = path.join(__dirname, '..', 'modules', 'goal-planner-clients');
const source = fs.readFileSync(path.join(moduleDir, 'goal-planner-clients.js'), 'utf8');
const styles = fs.readFileSync(path.join(moduleDir, 'client-compare.css'), 'utf8');
const ids = ['asha', 'bina', 'cora', 'dev', 'esha', 'farah'];
const profiles = Object.fromEntries(ids.map((id, i) => [id, {
  name: id[0].toUpperCase() + id.slice(1),
  d: { members: [], start: 2026, end: 2045, ret: 58, retP: 58, hor: 6, goal: 100000, link: false, grat: {}, assets: [], policies: [] },
  created: i
}]));
profiles.asha.d.members = [{ id: 1, name: 'Asha', age: 40 }];
const listeners = {};
const elements = {};
let renders = 0;
let toastMessage = '';

function checkbox(dataset, selector) {
  return {
    dataset, checked: false, disabled: false, indeterminate: false, hidden: false, title: '',
    matches(value) { return value === selector; },
    removeAttribute(name) { if (name === 'title') this.title = ''; }
  };
}
const allChecks = [
  checkbox({}, '[data-gpp-sel-all]'),
  checkbox({}, '[data-gpp-sel-all]')
];
const rowChecks = ids.map(id => checkbox({ gppSel: id }, '[data-gpp-sel]'));
const rows = ids.map((id, i) => ({
  dataset: { gppCard: id, gppCardName: profiles[id].name.toLowerCase() },
  hidden: false,
  selected: false,
  classList: { toggle(name, value) { if (name === 'is-selected') rows[i].selected = value; } },
  querySelector(selector) { return selector === '[data-gpp-sel]' ? rowChecks[i] : null; }
}));
const hint = { textContent: '' };
const clear = { hidden: true };
const compare = { disabled: true };
const compareLabel = { textContent: '' };
const noResults = { hidden: true };
const search = { focus() { context.document.activeElement = this; } };
const root = {
  focused: false,
  focus() { this.focused = true; },
  querySelectorAll(selector) {
    if (selector === '[data-gpp-card]') return rows;
    if (selector === '[data-gpp-sel]') return rowChecks;
    if (selector === '[data-gpp-sel-all]') return allChecks;
    return [];
  },
  querySelector(selector) {
    if (selector === '[data-gpp-search]') return search;
    if (selector === '[data-gpp-sel-hint]') return hint;
    if (selector === '[data-gpp="cmpclear"]') return clear;
    if (selector === '[data-gpp="compare"]') return compare;
    if (selector === '[data-gpp-compare-label]') return compareLabel;
    if (selector === '[data-gpp-none]') return noResults;
    return null;
  }
};
const portal = {
  innerHTML: '',
  querySelector(selector) { return selector === '[data-gpp-client-list]' ? { scrollTop: 0 } : null; }
};
elements['gpp-drawer'] = root;
elements['gpp-drawer-overlay'] = { hidden: true, classList: { toggle() {}, remove() {} } };
elements['gpp-sel'] = { setAttribute() {}, focus() {} };
elements['gpp-drawer-portal'] = portal;
const body = {
  appendChild(element) { elements[element.id] = element; }
};
const state = {
  gpp: { active: 'asha', profiles },
  members: profiles.asha.d.members, start: 2026, end: 2045, ret: 58, retP: 58, hor: 6,
  goal: 100000, link: false, grat: {}, assets: [], policies: []
};
const context = {
  window: null,
  S: state,
  UI: { rv: 'year' },
  GPP_KEYS: ['members', 'start', 'end', 'ret', 'retP', 'hor', 'goal', 'link', 'grat', 'assets', 'policies'],
  esc(value) { return String(value).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]); },
  tr(value) { return value; },
  DEF() { return { members: [{ age: 40 }], assets: [], start: 2026, end: 2045, ret: 58, retP: 58, hor: 6, goal: 100000 }; },
  MB(id, name, role, age) { return { id, name, role, age }; },
  save() {},
  render() { renders++; },
  toast(message) { toastMessage = message; },
  confirmBox() {},
  dg: { addEventListener() {} },
  document: {
    activeElement: null,
    body,
    addEventListener(name, callback) { listeners[name] = callback; },
    getElementById(id) { return elements[id] || null; },
    createElement() { return { id: '', innerHTML: '' }; },
    querySelector() { return null; },
    querySelectorAll() { return []; }
  },
  addEventListener() {},
  matchMedia() { return { matches: false }; },
  setTimeout() { return 1; },
  clearTimeout() {},
  Date, JSON, Object, Array, String, Number, Math
};
context.window = context;
vm.createContext(context);
vm.runInContext(source, context);

context.gppBarHTML(true);
assert.ok(portal.innerHTML.includes('class="gpp-page-head"') &&
  portal.innerHTML.includes('Wealth Management &amp; Goal Plans') &&
  portal.innerHTML.includes('Start Your Goal Plan') &&
  portal.innerHTML.includes('data-gpp-active-select') &&
  portal.innerHTML.includes('placeholder="Search clients..."'),
'The page renders its header card, active-client selector, and search toolbar');
assert.strictEqual((portal.innerHTML.match(/data-gpp-sel-all/g) || []).length, 2,
  'Select-all controls exist in the table header and the mobile toolbar');
assert.ok(!portal.innerHTML.includes('data-gpp-close') && !portal.innerHTML.includes('gpp-drawer-footer'),
  'The page omits the close button and bottom footer');
assert.ok(styles.includes('#gpp-drawer-overlay{display:block;z-index:5;') &&
  styles.includes(':has(#vr-side) #gpp-drawer-overlay{left:256px}'),
'The page remains below the app header and leaves a desktop sidebar unobscured when present');
assert.ok(source.includes('#vr-side a,#vr-side button,#vr-mob-menu-btn,header.hd nav button'),
  'Sidebar, mobile menu, and app navigation remain usable and close the Clients page');

const originalMarkup = portal.innerHTML;
rowChecks[0].checked = true;
listeners.change({ target: rowChecks[0] });
assert.deepStrictEqual(Array.from(context.gppCompareState().selected), ['asha'],
  'A single row checkbox updates the selected plan list');
assert.strictEqual(compare.disabled, true, 'Compare remains disabled below two selected plans');
assert.strictEqual(allChecks[0].indeterminate, true, 'Select all becomes indeterminate for a partial selection');
assert.strictEqual(rows[0].selected, true, 'The selected row receives its highlight in place');
assert.strictEqual(portal.innerHTML, originalMarkup, 'Toggling a row does not rebuild portal markup');
assert.strictEqual(renders, 0, 'Toggling a row does not trigger an app render');

rowChecks[1].checked = true;
listeners.change({ target: rowChecks[1] });
assert.strictEqual(compare.disabled, false, 'Compare enables at two selected plans');
allChecks[0].checked = true;
listeners.change({ target: allChecks[0] });
assert.deepStrictEqual(Array.from(context.gppCompareState().selected), ids.slice(0, 5),
  'Select all is capped at five visible plans');
assert.strictEqual(rowChecks[5].disabled, true, 'Unselected rows are disabled at the five-plan cap');
assert.strictEqual(allChecks[0].indeterminate, true, 'The all-visible checkbox reflects the capped partial selection');
assert.strictEqual(compareLabel.textContent, 'Compare (5)', 'The Compare button count updates in place');

allChecks[1].checked = false;
listeners.change({ target: allChecks[1] });
assert.deepStrictEqual(Array.from(context.gppCompareState().selected), [], 'Unchecking select all clears every selection');
assert.strictEqual(compare.disabled, true, 'Compare disables when selections are cleared');
assert.strictEqual(rowChecks[5].disabled, false, 'The row selection cap is released after clearing');
assert.strictEqual(allChecks[0].checked, false, 'Both desktop and mobile select-all controls stay synchronized');
assert.strictEqual(portal.innerHTML, originalMarkup, 'Select-all changes are applied without rebuilding portal markup');
const activeSelect = { value: 'bina', matches(selector) { return selector === '[data-gpp-active-select]'; } };
listeners.change({ target: activeSelect });
assert.strictEqual(state.gpp.active, 'bina', 'The header client selector switches the active plan');
assert.strictEqual(toastMessage, 'Switched to Bina', 'The active client change retains existing switch feedback');

console.log('  ok   Mobile Clients drawer shell and in-place plan selection');
