#!/usr/bin/env node
'use strict';

const assert = require('assert');
const path = require('path');
const { spawnSync } = require('child_process');
const {
  runReviewAgent,
  checkCssBraces,
  formatHumanReport
} = require('./review-agent.js');

// 1. Unit tests for CSS brace balancer
assert.strictEqual(checkCssBraces('.a { color: red; } @media (max-width: 720px) { .a { color: blue; } }').ok, true);
assert.strictEqual(checkCssBraces('.a { content: "}"; } /* { comment */').ok, true);
assert.strictEqual(checkCssBraces('.a { color: red; ').ok, false, 'Detects unclosed opening brace');
assert.strictEqual(checkCssBraces('.a { color: red; }}').ok, false, 'Detects extra closing brace');
assert.strictEqual(checkCssBraces('.a { color: red; } /* unclosed').ok, false, 'Detects unclosed comment');

// 2. Programmatic audit across all 6 dimensions
const report = runReviewAgent();
assert.strictEqual(report.ok, true, 'Full Review Agent audit passes with zero failures');
assert.strictEqual(report.summary.failed, 0, 'Zero failed checks in review report');
assert.ok(report.summary.passed >= 20, 'Runs at least 20 distinct review checks across all categories');

const categories = report.sections.map(s => s.category);
assert.deepStrictEqual(
  categories,
  ['static', 'security', 'financial', 'ui', 'performance', 'suites'],
  'Executes all 6 review categories in order'
);

// 3. Human-readable formatter output
const formatted = formatHumanReport(report);
assert.ok(formatted.includes('VRIDDHI CODE, REGRESSION & PERFORMANCE REVIEW AGENT'), 'Includes review header');
assert.ok(formatted.includes('APPROVED (Zero Functional or Performance Regressions)'), 'Includes approval verdict');

// 4. CLI --json and --category flag verification
const cliRes = spawnSync(
  process.execPath,
  [path.join(__dirname, 'review-agent.js'), '--json', '--category=static,security,financial,ui,performance'],
  { encoding: 'utf8' }
);
assert.strictEqual(cliRes.status, 0, 'CLI exits with code 0');
const parsed = JSON.parse(cliRes.stdout);
assert.strictEqual(parsed.ok, true, 'CLI JSON report ok is true');
assert.strictEqual(parsed.sections.length, 5, 'Category filter limits output to requested sections');

console.log('PASS: Vriddhi Code, Regression & Performance Review Agent verified');
