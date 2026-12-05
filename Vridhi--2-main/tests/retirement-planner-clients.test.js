#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const css = fs.readFileSync(path.join(__dirname, '..', 'modules', 'goal-planner-clients', 'client-compare.css'), 'utf8');
const start = css.indexOf('/* Goal Planner Clients page shell */');
const end = css.indexOf('/* Row action menu', start);
assert.ok(start >= 0 && end > start, 'The Goal Planner page shell styles have a distinct scope');

const shell = css.slice(start, end);
assert.ok(shell.includes('#gpp-drawer-overlay') && shell.includes('#gpp-drawer .gpp-page-head'),
  'The redesigned page shell is anchored to the Goal Planner drawer IDs');
assert.ok(!shell.includes('.fhp-inline-clients') && !shell.includes('#fhp-drawer'),
  'The Retirement Planner drawer and Reports inline clients are not targeted');
shell.split('\n').forEach(line => {
  if (line.startsWith('html body')) {
    assert.ok(line.includes('#gpp-drawer'), 'Every page-shell selector is limited to #gpp-drawer');
  }
});

console.log('  ok   Retirement Planner and Reports client styles remain isolated');
