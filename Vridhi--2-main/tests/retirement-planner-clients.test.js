#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const ui = fs.readFileSync(path.join(root, 'modules', 'retirement-planner', 'ui.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'modules', 'retirement-planner', 'ui.css'), 'utf8');

assert.ok(ui.includes('const METRICS_CACHE = new Map()'), 'Retirement client metrics use a calculation cache');
assert.ok(ui.includes('window.METRICS_CACHE = METRICS_CACHE'), 'Metrics cache remains available to lazy rendering');
assert.ok(ui.includes('Search clients...'), 'Clients page has search');
assert.ok(ui.includes('Select 2–5 plans to compare'), 'Comparison helper text is present');
assert.ok(ui.includes('Corpus Today') && ui.includes('Needed Today') && ui.includes('Funded (%)') && ui.includes('Lasts Until'),
  'Desktop table exposes the required plan columns');
assert.ok(ui.includes('Start Your Retirement Plan'), 'Header exposes the retirement plan start action');
assert.ok(ui.includes('Retirement Planner › Clients'), 'Header exposes the requested breadcrumb');
assert.ok(ui.includes('data-fhpc-active-select'), 'Header includes the active client selector');
assert.ok(ui.includes('const icon = \'<svg width="24" height="24" viewBox="0 0 24 24"'),
  'Clients profile icon has intrinsic dimensions independent of CSS loading');
assert.ok(ui.includes('<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5H4v14h4'),
  'Comparison header icon has intrinsic dimensions independent of CSS loading');
assert.ok(css.includes('.fhp-page-icon svg{display:block;flex:none;width:24px!important;height:24px!important;max-width:24px!important;'),
  'Clients profile icons resist broad SVG layout overrides');
assert.ok(html.includes('modules/retirement-planner/ui.css?v=162') &&
  html.includes('modules/retirement-planner/ui.js?v=162'),
  'Updated client icon assets use fresh cache keys');
assert.ok(!ui.includes('Clients | Year by Year') && !ui.includes('Clients</button><button'), 'The Clients page has no tab toggle');
assert.ok(ui.includes('RP.rv = "clients"'), 'The report route remains fixed to the Clients view');
assert.ok(css.includes('.fhp-head') && css.includes('.fhpc-table') && css.includes('.fhpc-progress'),
  'Scoped page-shell, table, and funding progress styles are present');
assert.ok(css.includes('@media (max-width:900px)'), 'Mobile client card styles are present');

console.log('  ok   Retirement Planner Clients page redesign preserves the client and comparison shell');
