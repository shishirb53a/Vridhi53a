#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const compareCss = fs.readFileSync(path.join(ROOT, 'modules', 'goal-planner-clients', 'client-compare.css'), 'utf8');
const drawerCss = fs.readFileSync(path.join(ROOT, 'modules', 'app-shell', 'mobile-drawer.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  PASS:', name);
}

function balancedBraces(css) {
  const opens = (css.match(/\{/g) || []).length;
  const closes = (css.match(/\}/g) || []).length;
  return opens === closes && opens > 0;
}

function extractMediaBlock(css, query) {
  const idx = css.indexOf(query);
  if (idx < 0) return '';
  const open = css.indexOf('{', idx);
  if (open < 0) return '';
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}') {
      depth--;
      if (depth === 0) return css.slice(idx, i + 1);
    }
  }
  return '';
}

console.log('Running Client Screens Mobile Responsiveness tests (Goal Planner & Retirement Planner)...');

test('CSS syntax and cache-busting versions are valid', () => {
  assert.ok(balancedBraces(compareCss), 'client-compare.css must have balanced braces');
  assert.ok(balancedBraces(drawerCss), 'mobile-drawer.css must have balanced braces');
  assert.ok(indexHtml.includes('modules/goal-planner-clients/client-compare.css?v=14'),
    'index.html loads updated client-compare.css?v=14');
  assert.ok(indexHtml.includes('modules/app-shell/mobile-drawer.css?v=6'),
    'index.html loads updated mobile-drawer.css?v=6');
});

test('both Client screens use balanced mobile card grids with >=44px touch targets and zero orphaned cells', () => {
  const mq900 = extractMediaBlock(compareCss, '@media (max-width:900px)');
  assert.ok(mq900.length > 0, '@media (max-width:900px) block exists in client-compare.css');
  assert.ok(mq900.includes('tr.gpp-row>td:nth-child(3){grid-column:1/-1'),
    'Status row spans full width so Current/Target Corpus and Corpus/Needed Today pair symmetrically');
  assert.ok(mq900.includes('tr.gpp-row>td:nth-child(7):not(.gpp-c-act){grid-column:1/-1'),
    'Retirement Planner Lasts Until row spans full width with no orphan half-row');
  assert.ok(mq900.includes('.gpp-c-name') && mq900.includes('flex-wrap:wrap') && mq900.includes('overflow-wrap:anywhere'),
    'Long plan names and Active/Best chips wrap cleanly without horizontal overflow');
  assert.ok(mq900.includes('.gpp-acts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) 44px') &&
    mq900.includes('.gpp-acts .gpp-act{min-height:44px') &&
    mq900.includes('.gpp-acts .gpp-kebab>summary{width:44px;height:44px;min-height:44px}'),
    'Action buttons and kebab menu use uniform mobile grid with >=44px tap targets');
  assert.ok(mq900.includes('.gpp-search input{min-height:44px;font-size:16px}'),
    'Search input uses 16px font on mobile to prevent iOS Safari auto-zoom');
});

test('header cards, narrow phones (320-430px), dialogs, and compare matrix adapt cleanly', () => {
  const mq520 = extractMediaBlock(compareCss, '@media (max-width:520px)');
  const mq420 = extractMediaBlock(compareCss, '@media (max-width:420px)');
  const mq360 = extractMediaBlock(compareCss, '@media (max-width:360px)');
  assert.ok(mq520.includes('dialog#dg:has(#gpp-f),html body dialog#dg:has(#fhp-f)') &&
    mq520.includes('font-size:16px;min-height:44px') &&
    mq520.includes('.tb button{flex:1 1 120px;min-height:44px}'),
    'Add/Rename Client dialogs fit narrow mobile viewports with 16px inputs and 44px buttons');
  assert.ok(mq420.includes('.gpp-detail-grid{grid-template-columns:1fr') &&
    mq420.includes('.gpp-best-banner') &&
    mq420.includes('.gpp-cmp-corner'),
    'Expanded details collapse to 1 column and compare view tightens cleanly at <=420px');
  assert.ok(mq360.includes('.gpp-acts{grid-template-columns:repeat(3,minmax(0,1fr)) 40px') &&
    mq360.includes('.gpp-table tr.gpp-row{padding:10px 10px 10px 40px'),
    '320px-360px narrow phones fit all row controls without clipping or horizontal overflow');
  assert.ok(compareCss.includes('.gpp-compare .gpp-table-wrap{max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}') &&
    compareCss.includes('box-shadow:1px 0 0 var(--bd)'),
    'Compare table isolates horizontal scroll inside its wrapper with a clear frozen-column divider');
});

test('#fhp-drawer and #gpp-drawer share full-height mobile scroll behavior and safe-area clearance', () => {
  const mq960 = extractMediaBlock(drawerCss, '@media (max-width: 960px)');
  assert.ok(mq960.includes('html:not(#vrx) body .gpp-drawer.gpp-drawer-wide') &&
    mq960.includes('max-height: none;') &&
    mq960.includes('border-radius: 0;') &&
    mq960.includes('html:not(#vrx) body .gpp-drawer.gpp-drawer-wide .gpp-client-list'),
    'mobile-drawer.css prevents <=639px bottom-sheet max-height clipping on both #gpp-drawer and #fhp-drawer');
  assert.ok(compareCss.includes(':is(#gpp-drawer,#fhp-drawer) .gpp-client-list{padding:0 12px calc(24px + env(safe-area-inset-bottom,0px))') &&
    compareCss.includes('.rp-clients-page{padding-bottom:calc(16px + env(safe-area-inset-bottom,0px))'),
    'Both Client screens and drawers include safe-area bottom clearance');
  assert.ok(compareCss.includes('html body .gpp-kebab[open]>.gpp-menu{position:fixed;z-index:120;'),
    'Kebab menu z-index (120) renders above mobile bottom dock (80) and header (90) while staying below #vr-drawer (2000)');
});

test('desktop Client screen rules remain preserved', () => {
  assert.ok(compareCss.includes('html body #gpp-drawer.gpp-drawer-wide{position:fixed;display:flex;flex-direction:column;') &&
    compareCss.includes('html body #gpp-drawer .gpp-head,html body .rp-clients-page .gpp-head{') &&
    compareCss.includes('html body #gpp-drawer .gpp-main-card,html body .rp-clients-page .gpp-main-card{') &&
    compareCss.includes('html body .gpp-acts{display:flex;align-items:center;gap:6px;flex-wrap:nowrap}'),
    'Desktop table, header card, and action row layout rules remain intact');
});

console.log(`\nAll ${passed}/${passed} Client Screens Mobile Responsiveness tests passed.`);
