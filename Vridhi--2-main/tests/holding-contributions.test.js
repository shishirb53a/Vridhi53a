#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const appCore = fs.readFileSync(path.join(__dirname, '..', 'modules', 'app-core', 'app.js'), 'utf8');
const holdingTable = appCore.slice(appCore.indexOf('function holdRows()'), appCore.indexOf('function hold(){'));
const annualAddSource = holdingTable.match(/const annualAdd=o=>[^;]+;/);

assert.ok(annualAddSource, 'View Holdings defines its yearly contribution total calculation');
const annualAdd = vm.runInNewContext(annualAddSource[0] + ' annualAdd');

assert.strictEqual(annualAdd({ x: { add: 150000, madd: 0 } }), 150000);
assert.strictEqual(annualAdd({ x: { add: 0, madd: 25000 } }), 300000);
assert.strictEqual(annualAdd({ x: { add: 150000, madd: 25000 } }), 450000);
assert.strictEqual(annualAdd({ x: { type: 'gratuity', add: 0, madd: 25000 } }), 0);
assert.ok(holdingTable.includes('g.a.reduce((q,o)=>q+annualAdd(o),0)'),
  'Category yearly contribution subtotals use the annualized contribution');
assert.ok(holdingTable.includes('L.reduce((q,o)=>q+annualAdd(o),0)'),
  'The total row uses the annualized contribution');

console.log('View Holdings annualizes monthly contributions in yearly totals');
