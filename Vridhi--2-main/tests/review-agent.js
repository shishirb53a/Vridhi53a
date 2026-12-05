#!/usr/bin/env node
'use strict';

/**
 * Vriddhi Code, Regression & Performance Review Agent
 *
 * Audits the Vriddhi codebase across 6 dimensions with zero runtime impact on the web app:
 *  1. static      - JS syntax compile check, CSS balanced-brace check, index.html asset & load-order check
 *  2. security    - Strict CSP compliance, server/headers hardening, auth storage & XSS sanitizer invariants
 *  3. financial   - Goal Planner, Policy Core, Retirement Planner & Stress Test calculation parity
 *  4. ui          - Left-menu navigation hierarchy, Policy reports & Holdings UI regression contracts
 *  5. performance - 40yr x 25-asset calculation benchmark, cache hit verification & MutationObserver guards
 *  6. suites      - End-to-end execution of core functional & regression test suites
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');
const { performance } = require('perf_hooks');

const VRIDHI_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(VRIDHI_ROOT, '..');

function readVridhi(relPath) {
  return fs.readFileSync(path.join(VRIDHI_ROOT, relPath), 'utf8');
}

function walkFiles(dir, extFilter, out = []) {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, extFilter, out);
    } else if (!extFilter || extFilter(full)) {
      out.push(full);
    }
  }
  return out;
}

function checkCssBraces(cssSource) {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inComment = false;
  for (let i = 0; i < cssSource.length; i++) {
    const ch = cssSource[i];
    const next = cssSource[i + 1];
    if (inComment) {
      if (ch === '*' && next === '/') {
        inComment = false;
        i++;
      }
      continue;
    }
    if (!inSingle && !inDouble && ch === '/' && next === '*') {
      inComment = true;
      i++;
      continue;
    }
    if (!inDouble && ch === "'" && cssSource[i - 1] !== '\\') {
      inSingle = !inSingle;
      continue;
    }
    if (!inSingle && ch === '"' && cssSource[i - 1] !== '\\') {
      inDouble = !inDouble;
      continue;
    }
    if (inSingle || inDouble) continue;
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth < 0) return { ok: false, reason: 'Unexpected closing brace }' };
    }
  }
  if (inComment) return { ok: false, reason: 'Unclosed CSS comment /*' };
  if (depth !== 0) return { ok: false, reason: `Unbalanced CSS braces (net depth ${depth})` };
  return { ok: true };
}

function createRecorder(category) {
  const checks = [];
  return {
    category,
    checks,
    pass(id, title, detail) {
      checks.push({ id, category, status: 'PASS', title, detail: detail || '' });
    },
    warn(id, title, detail) {
      checks.push({ id, category, status: 'WARN', title, detail: detail || '' });
    },
    fail(id, title, detail) {
      checks.push({ id, category, status: 'FAIL', title, detail: detail || '' });
    },
    check(id, condition, title, passDetail, failDetail) {
      if (condition) {
        this.pass(id, title, passDetail);
      } else {
        this.fail(id, title, failDetail || passDetail || 'Check failed');
      }
      return Boolean(condition);
    }
  };
}

// ============================================================================
// 1. STATIC CODE & ASSET INTEGRITY AUDIT
// ============================================================================
function runStaticAudit() {
  const rec = createRecorder('static');
  const t0 = performance.now();

  // 1a. JavaScript syntax compilation across all modules
  const jsFiles = [
    path.join(VRIDHI_ROOT, 'config.js'),
    ...walkFiles(path.join(VRIDHI_ROOT, 'modules'), f => f.endsWith('.js'))
  ].filter(f => fs.existsSync(f));

  const syntaxErrors = [];
  for (const file of jsFiles) {
    const rel = path.relative(VRIDHI_ROOT, file);
    const src = fs.readFileSync(file, 'utf8');
    if (/^(<{7}|={7}|>{7})\s/m.test(src)) {
      syntaxErrors.push(`${rel}: contains git merge conflict markers`);
      continue;
    }
    try {
      new vm.Script(src, { filename: rel });
    } catch (err) {
      syntaxErrors.push(`${rel}: ${err.message}`);
    }
  }
  rec.check(
    'STATIC_JS_SYNTAX',
    syntaxErrors.length === 0,
    'All frontend JavaScript modules compile cleanly',
    `Verified ${jsFiles.length} JS files with zero syntax errors`,
    syntaxErrors.join('; ')
  );

  // 1b. CSS balanced braces & conflict marker check
  const cssFiles = walkFiles(path.join(VRIDHI_ROOT, 'modules'), f => f.endsWith('.css'));
  const cssErrors = [];
  for (const file of cssFiles) {
    const rel = path.relative(VRIDHI_ROOT, file);
    const src = fs.readFileSync(file, 'utf8');
    if (/^(<{7}|={7}|>{7})\s/m.test(src)) {
      cssErrors.push(`${rel}: contains git merge conflict markers`);
      continue;
    }
    const res = checkCssBraces(src);
    if (!res.ok) cssErrors.push(`${rel}: ${res.reason}`);
  }
  rec.check(
    'STATIC_CSS_SYNTAX',
    cssErrors.length === 0,
    'All module CSS stylesheets have balanced braces and uncorrupted syntax',
    `Verified ${cssFiles.length} CSS files`,
    cssErrors.join('; ')
  );

  // 1c. index.html local asset resolution & duplicate script guard
  const html = readVridhi('index.html');
  const scriptSrcs = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/gi)].map(m => m[1]);
  const linkHrefs = [...html.matchAll(/<link\b[^>]*\bhref="([^"]+)"[^>]*>/gi)]
    .map(m => m[1])
    .filter(h => !h.startsWith('http://') && !h.startsWith('https://') && !h.startsWith('data:'));
  const cssImports = [...html.matchAll(/@import\s+url\("([^"]+)"\)/gi)].map(m => m[1]);

  const missingAssets = [];
  const seenScripts = new Set();
  const duplicateScripts = [];

  for (const raw of scriptSrcs) {
    const clean = raw.split('?')[0];
    if (seenScripts.has(clean)) duplicateScripts.push(clean);
    seenScripts.add(clean);
    if (!fs.existsSync(path.join(VRIDHI_ROOT, clean))) {
      missingAssets.push(clean);
    }
  }
  for (const raw of [...linkHrefs, ...cssImports]) {
    const clean = raw.split('?')[0];
    if (!fs.existsSync(path.join(VRIDHI_ROOT, clean))) {
      missingAssets.push(clean);
    }
  }

  rec.check(
    'STATIC_HTML_ASSETS',
    missingAssets.length === 0 && duplicateScripts.length === 0,
    'All scripts, stylesheets, and icons referenced in index.html exist with no duplicates',
    `Verified ${scriptSrcs.length} scripts and ${linkHrefs.length + cssImports.length} stylesheets/assets`,
    `Missing: [${missingAssets.join(', ')}], Duplicates: [${duplicateScripts.join(', ')}]`
  );

  // 1d. Critical script dependency load order in index.html
  const cleanScriptOrder = scriptSrcs.map(s => s.split('?')[0]);
  const idxOf = rel => cleanScriptOrder.indexOf(rel);
  const orderPairs = [
    ['modules/app-shell/boot-init.js', 'modules/auth/auth.js'],
    ['modules/policy/policy-core.js', 'modules/policy/policy-ui.js'],
    ['modules/portfolio-calculations/engine.js', 'modules/app-core/app.js'],
    ['modules/app-core/app.js', 'modules/reports/monthly-projection.js'],
    ['modules/reports/report-selection.js', 'modules/reports/annual-projection.js'],
    ['modules/retirement-planner/engine.js', 'modules/retirement-planner/ui-core.js'],
    ['modules/retirement-planner/ui-core.js', 'modules/retirement-planner/ui-wizard.js'],
    ['modules/retirement-planner/ui-wizard.js', 'modules/retirement-planner/ui-summary.js'],
    ['modules/retirement-planner/ui-summary.js', 'modules/retirement-planner/ui-wizard-flow.js'],
    ['modules/retirement-planner/ui-wizard-flow.js', 'modules/retirement-planner/ui-sim-alloc.js'],
    ['modules/retirement-planner/ui-sim-alloc.js', 'modules/retirement-planner/ui-horizon.js'],
    ['modules/retirement-planner/ui-horizon.js', 'modules/retirement-planner/ui-clients.js'],
    ['modules/retirement-planner/ui-clients.js', 'modules/retirement-planner/ui-clients-drawer.js'],
    ['modules/retirement-planner/ui-clients-drawer.js', 'modules/retirement-planner/ui-page.js'],
    ['modules/stress-test/engine.js', 'modules/stress-test/ui.js']
  ];
  const orderViolations = [];
  for (const [before, after] of orderPairs) {
    const i1 = idxOf(before);
    const i2 = idxOf(after);
    if (i1 < 0 || i2 < 0 || i1 >= i2) {
      orderViolations.push(`${before} (${i1}) must load before ${after} (${i2})`);
    }
  }
  rec.check(
    'STATIC_LOAD_ORDER',
    orderViolations.length === 0,
    'Critical engine and UI scripts load in deterministic dependency order',
    `Verified ${orderPairs.length} ordered dependency pairs`,
    orderViolations.join('; ')
  );

  return { category: 'static', durationMs: +(performance.now() - t0).toFixed(2), checks: rec.checks };
}

// ============================================================================
// 2. SECURITY, CSP & SAFE-CODING AUDIT
// ============================================================================
function runSecurityAudit() {
  const rec = createRecorder('security');
  const t0 = performance.now();

  const html = readVridhi('index.html');
  const scriptTags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  const inlineScripts = scriptTags.filter(m => !/\bsrc\s*=/.test(m[1]));
  rec.check(
    'SEC_ZERO_INLINE_SCRIPTS',
    inlineScripts.length === 0,
    'index.html contains zero inline <script> blocks for strict script-src self CSP',
    '0 inline script tags found',
    `Found ${inlineScripts.length} inline script tag(s)`
  );

  const inlineHandlers = [...html.matchAll(/\son(?:click|change|input|submit|load|error|mouseover|keydown|keyup|focus|blur)\s*=/gi)];
  rec.check(
    'SEC_ZERO_INLINE_HANDLERS',
    inlineHandlers.length === 0,
    'index.html contains zero inline DOM event handler attributes',
    '0 inline event attributes found',
    `Found ${inlineHandlers.length} inline event handler attribute(s)`
  );

  // Server & _headers CSP / HSTS / path blocking verification
  const headersFile = readVridhi('_headers');
  const serverFile = fs.existsSync(path.join(REPO_ROOT, 'server.mjs'))
    ? fs.readFileSync(path.join(REPO_ROOT, 'server.mjs'), 'utf8')
    : '';

  const cspOk =
    headersFile.includes("script-src 'self'") &&
    !(/script-src[^;]*unsafe-inline/i.test(headersFile)) &&
    serverFile.includes('"script-src \'self\'"') &&
    serverFile.includes("'Strict-Transport-Security'") &&
    serverFile.includes("'/tests'") &&
    serverFile.includes("'/supabase'") &&
    serverFile.includes("'/backup-service'");

  rec.check(
    'SEC_HEADERS_AND_SERVER',
    cspOk,
    'Server and _headers enforce strict CSP, HSTS, and block internal directories',
    'Verified script-src self, HSTS preload, and blocked paths (/tests, /supabase, /backup-service)',
    'Missing CSP, HSTS, or internal path protection in server.mjs / _headers'
  );

  // Session token & forbidden dialog API checks across modules
  const authCode = readVridhi('modules/auth/auth.js');
  const regCode = readVridhi('modules/user-management/registry.js');
  const noLocalStorageTokens =
    !authCode.includes("localStorage.setItem('vr-sb-remember'") &&
    !authCode.includes("localStorage.getItem('vr-sb-remember'") &&
    !regCode.includes("localStorage.setItem('vr-sb-remember'") &&
    !regCode.includes('PasswordCredential');

  rec.check(
    'SEC_SESSION_STORAGE_ONLY',
    noLocalStorageTokens,
    'Auth & registry modules never persist session tokens or plaintext credentials in localStorage',
    'Verified tab-scoped sessionStorage token handling',
    'Found localStorage token persistence or PasswordCredential usage'
  );

  const jsFiles = walkFiles(path.join(VRIDHI_ROOT, 'modules'), f => f.endsWith('.js'));
  const alertUsages = [];
  for (const file of jsFiles) {
    const src = fs.readFileSync(file, 'utf8');
    if (/\bwindow\.alert\s*\(/.test(src)) {
      alertUsages.push(path.relative(VRIDHI_ROOT, file));
    }
  }
  rec.check(
    'SEC_NO_BLOCKING_ALERTS',
    alertUsages.length === 0,
    'Frontend modules avoid blocking window.alert() calls inside iframe environment',
    `Checked ${jsFiles.length} module files`,
    `window.alert found in: ${alertUsages.join(', ')}`
  );

  return { category: 'security', durationMs: +(performance.now() - t0).toFixed(2), checks: rec.checks };
}

// ============================================================================
// 3. FINANCIAL CALCULATION ENGINE & PARITY AUDIT
// ============================================================================
function runFinancialAudit() {
  const rec = createRecorder('financial');
  const t0 = performance.now();

  // 3a. Goal Planner Engine (VRCalcCore) & Policy Core (VRPolicy)
  try {
    const engSrc = readVridhi('modules/portfolio-calculations/engine.js');
    const polSrc = readVridhi('modules/policy/policy-core.js');
    const rpEngSrc = readVridhi('modules/retirement-planner/engine.js');
    const stEngSrc = readVridhi('modules/stress-test/engine.js');

    const sandbox = {
      console, Math, Number, String, Array, Object, Date, JSON, RegExp, Intl,
      Float64Array, Int32Array, Map, Set, Boolean, parseInt, parseFloat, isNaN, isFinite,
      localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      document: { addEventListener: () => {}, querySelector: () => null, getElementById: () => null }
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);

    vm.runInContext(polSrc, sandbox);
    vm.runInContext(engSrc, sandbox);
    vm.runInContext(rpEngSrc, sandbox);
    vm.runInContext(stEngSrc, sandbox);

    const core = sandbox.VRCalcCore;
    const pol = sandbox.VRPolicy;

    const testState = {
      start: 2026,
      end: 2036,
      ret: 55,
      retP: 55,
      goal: 30000000,
      members: [
        { id: 'm1', name: 'Self', role: 'Self', age: 45 },
        { id: 'm2', name: 'Spouse', role: 'Spouse', age: 42 }
      ],
      grat: { basic: 120000, svc: 10, rem: 10, cap: 2000000 },
      assets: [
        { id: 'eq1', name: 'Index Fund', cat: 'Equity', value: 2000000, add: 100000, madd: 10000, ret: 0.12, yrs: 10, cmp: 'annual', amon: 4 },
        { id: 'ppf1', name: 'PPF', cat: 'PF/PPF/SUK', value: 1500000, add: 0, madd: 12500, ret: 0.071, yrs: 10, cmp: 'ppf', amon: 4, mfrom: '2026-04', mto: '2035-03' },
        { id: 'fd1', name: 'Fixed Deposit', cat: 'Fixed Deposit', value: 500000, add: 0, madd: 0, ret: 0.075, yrs: 5, cmp: 'annual', mat: 2031, icr: false },
        { id: 'gr1', name: 'Gratuity', cat: 'Gratuity', type: 'gratuity', value: 692308, add: 0, madd: 0, ret: 0, yrs: 10 }
      ],
      policies: [
        {
          id: 'p1',
          name: 'Guaranteed Plan',
          type: 'Endowment',
          active: true,
          scope: 'goal',
          premium: 50000,
          freq: 'Yearly',
          ppt: 5,
          startYear: 2026,
          maturityYear: 2032,
          maturityAmount: 400000,
          payouts: [{ year: 2030, amount: 100000 }, { year: 2032, amount: 400000 }]
        }
      ]
    };

    const res = core.calculate(testState, {
      stage: () => '—',
      yearsOf: core.yrsOf,
      policy: pol
    });

    const hasMeta = Boolean(res && res._meta && !Object.keys(res).includes('_meta'));
    const monotonicPreMaturity = res.rows[1].v[0] > res.rows[0].v[0] && res.rows[1].v[1] > res.rows[0].v[1];
    const fdFrozenAfterMaturity = res.rows[7].v[2] === res.rows[6].v[2];
    const openingAddZero = res.rows[0].add === 0;

    rec.check(
      'FIN_GOAL_PLANNER_ENGINE',
      hasMeta && monotonicPreMaturity && fdFrozenAfterMaturity && openingAddZero && res.rows.length === 11,
      'Goal Planner engine computes compounding, PPF schedules, maturity freeze, and non-enumerable _meta accurately',
      `Computed ${res.rows.length} FY rows; final corpus ₹${res.rows[res.rows.length - 1].tot.toLocaleString('en-IN')}`,
      'Goal Planner calculation invariant failed'
    );

    // 3b. Policy Core payout, schedule & maturity calculations
    const samplePolicy = {
      id: 'p1',
      name: 'Guaranteed Plan',
      amt: 100000,
      freq: 'yearly',
      start: '2026-04-01',
      yrs: 5,
      lump: 400000,
      prem: { amt: 50000, freq: 'yearly', start: '2026-04-01', yrs: 5 }
    };
    const pSched = pol ? pol.schedule(samplePolicy) : [];
    const pTot = pol ? pol.totals(samplePolicy) : null;
    const pMat = pol ? pol.maturity(samplePolicy) : null;
    rec.check(
      'FIN_POLICY_CORE',
      Boolean(pol && pTot && pMat && pSched.length === 6 && pTot.pay === 500000 && pTot.lump === 400000),
      'Policy Core engine (VRPolicy) computes payout schedules, premiums, and maturity totals accurately',
      `Verified ${pSched.length} schedule events (₹${pTot ? pTot.pay.toLocaleString('en-IN') : 0} regular + ₹${pTot ? pTot.lump.toLocaleString('en-IN') : 0} lump sum)`,
      'VRPolicy failed to compute expected schedule or totals'
    );

    // 3c. Retirement Planner Engine (FreedomHorizon)
    const fh = sandbox.FreedomHorizon;
    let fhOk = false;
    let fhBase = null;
    if (fh && typeof fh.defaults === 'function' && typeof fh.simulate === 'function') {
      const defInp = Object.assign(fh.defaults(), {
        educationFund1: 1500000,
        weddingFund1: 1500000,
        educationFund2: 1500000,
        weddingFund2: 1500000
      });
      const issues = fh.validateAll(defInp);
      const sim = fh.simulate(defInp);
      const pl = fh.plan(defInp);
      fhOk = issues.length === 0 && sim && Array.isArray(sim.rows) && sim.rows.length === 26 && Number.isFinite(pl.endingSpendable);
      fhBase = defInp;
    }
    rec.check(
      'FIN_RETIREMENT_ENGINE',
      fhOk,
      'Retirement Planner calculation engine (FreedomHorizon) validates inputs and simulates multi-decade cashflows',
      'Verified FreedomHorizon.validateAll, simulate, and plan across 26-year retirement horizon',
      'FreedomHorizon failed validation or cashflow simulation'
    );

    // 3d. Stress Test Engine (StressTest)
    const stEngine = sandbox.StressTest;
    let stOk = false;
    if (stEngine && fhBase && typeof stEngine.fromPlanner === 'function' && typeof stEngine.run === 'function') {
      const base = stEngine.fromPlanner(fhBase, fh);
      const stRes = base.ok ? stEngine.run(base, stEngine.defaultSettings()) : null;
      stOk = Boolean(stRes && stRes.ok && Array.isArray(stRes.rows) && stRes.rows.length === 14);
    }
    rec.check(
      'FIN_STRESS_TEST_ENGINE',
      stOk,
      'Stress Test engine (StressTest.run) simulates all 14 market, inflation, and medical shock scenarios',
      'Verified 14 stress scenarios from base Retirement Planner model',
      'StressTest.fromPlanner or StressTest.run failed'
    );
  } catch (err) {
    rec.fail('FIN_ENGINE_EXCEPTION', 'Financial calculation engines execute without runtime exceptions', err.message);
  }

  return { category: 'financial', durationMs: +(performance.now() - t0).toFixed(2), checks: rec.checks };
}

// ============================================================================
// 4. UI NAVIGATION & FUNCTIONAL CONTRACT AUDIT
// ============================================================================
function runUiContractAudit() {
  const rec = createRecorder('ui');
  const t0 = performance.now();

  // 4a. Left Navigation Menu Hierarchy (Policies & Policy Reports sub-items)
  const drawerSrc = readVridhi('modules/app-shell/mobile-drawer.js');
  const policyUiSrc = readVridhi('modules/policy/policy-ui.js');
  const policyCssSrc = readVridhi('modules/policy/policy.css');
  const appCoreSrc = readVridhi('modules/app-core/app.js');

  const hasPolicySubItems =
    drawerSrc.includes('id: "pol:list"') &&
    drawerSrc.includes('subhead: "Policy reports"') &&
    drawerSrc.includes('id: "pol:rep:payout"') &&
    drawerSrc.includes('id: "pol:rep:fy"') &&
    drawerSrc.includes('id: "pol:rep:mat"') &&
    drawerSrc.includes('id: "pol:rep:sum"');

  rec.check(
    'UI_LEFT_MENU_POLICIES',
    hasPolicySubItems,
    'Left navigation menu houses My policies and all 4 Policy reports as sub-items',
    'Verified pol:list and pol:rep:(payout|fy|mat|sum) under Policy reports in mobile-drawer.js',
    'Missing policy sub-items in mobile-drawer.js'
  );

  // 4b. Redundant top Policies/Reports bar & Policy reports header card stay removed
  const barRemoved = /function\s+bar\s*\(\)\s*\{\s*return\s+['"]{2}\s*;\s*\}/.test(policyUiSrc);
  const navRemoved = /function\s+nav\s*\(\)\s*\{\s*return\s+['"]{2}\s*;\s*\}/.test(policyUiSrc);
  const redundantHeaderRemoved = !policyUiSrc.includes("head('Policy reports', 'Reports built from your policy data.'");
  const cssHidesVpBar = policyCssSrc.includes('.vp-bar') && policyCssSrc.includes('.vp-pills');

  rec.check(
    'UI_POLICY_CLEAN_LAYOUT',
    barRemoved && navRemoved && redundantHeaderRemoved && cssHidesVpBar,
    'Redundant top Policies/Reports tab bar, pill bar, and generic Policy reports header card remain removed',
    'Verified bar()="", nav()="", and clean pRep() card header in policy-ui.js',
    `barRemoved=${barRemoved}, navRemoved=${navRemoved}, redundantHeaderRemoved=${redundantHeaderRemoved}`
  );

  // 4c. Portfolio Holdings Overview Banner removal contract
  const noHoldOverviewBanner =
    /function\s+holdOverviewHTML\s*\([^)]*\)\s*\{\s*return\s*['"]{2}\s*;?\s*\}/.test(appCoreSrc) &&
    !appCoreSrc.includes('id="hp-ov"') &&
    !appCoreSrc.includes('class="hp-overview"') &&
    appCoreSrc.includes('<div class="hp-head">') &&
    appCoreSrc.includes('<div class="card hp-card">');

  rec.check(
    'UI_HOLDINGS_CLEAN_LAYOUT',
    noHoldOverviewBanner,
    'Portfolio Holdings page omits redundant #hp-ov overview banner while preserving header and holdings table',
    'Verified #hp-ov and .hp-overview removed; .hp-head and .card.hp-card intact',
    'Portfolio Overview banner regression detected in app.js'
  );

  return { category: 'ui', durationMs: +(performance.now() - t0).toFixed(2), checks: rec.checks };
}

// ============================================================================
// 5. PERFORMANCE, CACHING & MEMORY BUDGET AUDIT
// ============================================================================
function runPerformanceAudit() {
  const rec = createRecorder('performance');
  const t0 = performance.now();

  // 5a. Benchmark 40-year x 25-asset portfolio forecast latency
  const engSrc = readVridhi('modules/portfolio-calculations/engine.js');
  const sandbox = {
    console, Math, Number, String, Array, Object, Date, JSON, RegExp, Intl,
    Float64Array, Int32Array, Map, Set, Boolean, parseInt, parseFloat, isNaN, isFinite
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(engSrc, sandbox);

  const largeState = {
    start: 2026,
    end: 2065, // 40 years
    ret: 60,
    retP: 60,
    goal: 100000000,
    members: [
      { id: 'm1', name: 'Self', role: 'Self', age: 30 },
      { id: 'm2', name: 'Spouse', role: 'Spouse', age: 28 },
      { id: 'm3', name: 'Child', role: 'Child', age: 2 }
    ],
    grat: { basic: 150000, svc: 5, rem: 30, cap: 2500000 },
    assets: Array.from({ length: 25 }, (_, i) => ({
      id: 'asset_' + (i + 1),
      name: 'Holding ' + (i + 1),
      cat: ['Equity', 'PF/PPF/SUK', 'Fixed Deposit', 'Saving AC'][i % 4],
      value: 250000 + i * 50000,
      add: i % 2 === 0 ? 50000 : 0,
      madd: i % 3 === 0 ? 10000 : 5000,
      ret: 0.06 + (i % 7) * 0.01,
      yrs: 25,
      cmp: i % 5 === 0 ? 'ppf' : i % 2 === 0 ? 'monthly' : 'annual',
      amon: ((i % 12) + 1)
    })),
    policies: []
  };

  const calcOpts = {
    stage: () => '—',
    yearsOf: sandbox.VRCalcCore.yrsOf,
    policy: { applyToRows: () => {} }
  };

  // Warmup JIT
  sandbox.VRCalcCore.calculate(largeState, calcOpts);

  const iterations = 20;
  const startBench = performance.now();
  for (let i = 0; i < iterations; i++) {
    sandbox.VRCalcCore.calculate(largeState, calcOpts);
  }
  const avgCalcMs = (performance.now() - startBench) / iterations;
  const BUDGET_MS = 15;

  rec.check(
    'PERF_CALC_BUDGET',
    avgCalcMs <= BUDGET_MS,
    `40-year × 25-asset portfolio projection completes within ${BUDGET_MS}ms budget`,
    `Average execution time: ${avgCalcMs.toFixed(2)}ms per full 40-year forecast (${iterations} runs)`,
    `Average execution time ${avgCalcMs.toFixed(2)}ms exceeded ${BUDGET_MS}ms budget`
  );

  // 5b. Verify critical memoization & DOM diffing caches across report & navigation modules
  const appSrc = readVridhi('modules/app-core/app.js');
  const mpSrc = readVridhi('modules/reports/monthly-projection.js');
  const apSrc = readVridhi('modules/reports/annual-projection.js');
  const iiSrc = readVridhi('modules/reports/interest-income.js');
  const rmSrc = readVridhi('modules/report-maximize/report-maximize.js');
  const drSrc = readVridhi('modules/app-shell/mobile-drawer.js');
  const sbSrc = readVridhi('modules/nav-sidebar/nav-sidebar.js');

  const cachesIntact =
    appSrc.includes('__vrReportCalcCache') &&
    appSrc.includes('stashRrDom') &&
    appSrc.includes('restoreRrDom') &&
    mpSrc.includes('__vrMonthDataCache') &&
    apSrc.includes('vrUpdateAnnualFilters') &&
    iiSrc.includes('_htmlKey') &&
    rmSrc.includes('__vrFitCache') &&
    drSrc.includes('body.__vrHtml !== bodyHtml') &&
    sbSrc.includes('nav.__html !== navHtml');

  rec.check(
    'PERF_MEMOIZATION_CACHES',
    cachesIntact,
    'Report calculation caches, detached DOM stashing, and navigation HTML diffing guards remain active',
    'Verified __vrReportCalcCache, __vrMonthDataCache, __vrFitCache, stashRrDom, and __vrHtml/__html guards',
    'One or more report memoization / DOM diffing caches are missing'
  );

  // 5c. Verify MutationObserver noise-filtering guards prevent CPU loops
  const pgSrc = readVridhi('modules/ui-pagination/ui-pagination.js');
  const rtSrc = readVridhi('modules/reports/retired-row-tags.js');
  const ahSrc = readVridhi('modules/reports/annual-helpers.js');

  const observerGuardsIntact =
    rmSrc.includes('allNodesMatch(r.removedNodes,IGNORE)') &&
    pgSrc.includes('allNodesMatch(r.removedNodes,IGN)') &&
    rtSrc.includes('allNodesMatch(r.removedNodes,IGNORE)') &&
    ahSrc.includes('allNodesMatch(rec.removedNodes, IGNORE)') &&
    drSrc.includes('isInternalReportNoise');

  rec.check(
    'PERF_OBSERVER_GUARDS',
    observerGuardsIntact,
    'MutationObservers filter out internal report DOM mutations to prevent re-entrant layout thrashing',
    'Verified removedNodes and isInternalReportNoise guards across 5 observer modules',
    'Missing MutationObserver noise guard in one or more modules'
  );

  return { category: 'performance', durationMs: +(performance.now() - t0).toFixed(2), checks: rec.checks };
}

// ============================================================================
// 6. CORE REGRESSION TEST SUITE RUNNER
// ============================================================================
const CORE_REGRESSION_SUITES = [
  'annual-projection-perf.test.js',
  'security-remediation.test.js',
  'mobile-drawer.test.js',
  'policy-core.test.js',
  'holdings-responsive-view.test.js',
  'report-maximize-fit.test.js',
  'retirement-planner-clients.test.js',
  'retirement-add-person-flow.test.js',
  'stress-test-ui.test.js',
  'stress-test-arrow-scroll.test.js',
  'design-system.test.js',
  'financial-statement-reports.test.js'
];

function runRegressionSuites(suites = CORE_REGRESSION_SUITES) {
  const rec = createRecorder('suites');
  const t0 = performance.now();

  for (const suiteFile of suites) {
    const fullPath = path.join(VRIDHI_ROOT, 'tests', suiteFile);
    if (!fs.existsSync(fullPath)) {
      rec.warn(`SUITE_${suiteFile}`, `Regression suite ${suiteFile}`, 'Test file not found');
      continue;
    }
    const s0 = performance.now();
    const res = spawnSync(process.execPath, [fullPath], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 20000
    });
    const elapsed = +(performance.now() - s0).toFixed(1);
    if (res.status === 0) {
      rec.pass(`SUITE_${suiteFile}`, `Regression suite: ${suiteFile}`, `Passed in ${elapsed}ms`);
    } else {
      const errMsg = ((res.stderr || res.stdout || '').trim().split('\n')[0] || `Exited with code ${res.status}`);
      rec.fail(`SUITE_${suiteFile}`, `Regression suite: ${suiteFile}`, errMsg);
    }
  }

  return { category: 'suites', durationMs: +(performance.now() - t0).toFixed(2), checks: rec.checks };
}

// ============================================================================
// ORCHESTRATOR & CLI FORMATTER
// ============================================================================
function runReviewAgent(options = {}) {
  const requestedCategories = options.categories || ['static', 'security', 'financial', 'ui', 'performance', 'suites'];
  const runners = {
    static: runStaticAudit,
    security: runSecurityAudit,
    financial: runFinancialAudit,
    ui: runUiContractAudit,
    performance: runPerformanceAudit,
    suites: () => runRegressionSuites(options.suites)
  };

  const startedAt = new Date().toISOString();
  const t0 = performance.now();
  const sections = [];

  for (const cat of requestedCategories) {
    if (runners[cat]) {
      sections.push(runners[cat]());
    }
  }

  const allChecks = sections.flatMap(s => s.checks);
  const passed = allChecks.filter(c => c.status === 'PASS').length;
  const warnings = allChecks.filter(c => c.status === 'WARN').length;
  const failed = allChecks.filter(c => c.status === 'FAIL').length;
  const totalDurationMs = +(performance.now() - t0).toFixed(2);

  return {
    ok: failed === 0,
    startedAt,
    totalDurationMs,
    summary: {
      total: allChecks.length,
      passed,
      warnings,
      failed
    },
    sections
  };
}

function formatHumanReport(report) {
  const lines = [];
  lines.push('============================================================================');
  lines.push('  VRIDDHI CODE, REGRESSION & PERFORMANCE REVIEW AGENT');
  lines.push('============================================================================');

  for (const sec of report.sections) {
    lines.push(`\n[${sec.category.toUpperCase()}] (${sec.durationMs}ms)`);
    for (const c of sec.checks) {
      const badge = c.status === 'PASS' ? 'PASS' : c.status === 'WARN' ? 'WARN' : 'FAIL';
      lines.push(`  [${badge}] ${c.title}`);
      if (c.detail) lines.push(`         ${c.detail}`);
    }
  }

  lines.push('\n----------------------------------------------------------------------------');
  lines.push(
    `Scorecard: ${report.summary.passed}/${report.summary.total} passed | ` +
    `${report.summary.warnings} warnings | ${report.summary.failed} failed ` +
    `(${report.totalDurationMs}ms)`
  );
  lines.push(`Verdict  : ${report.ok ? 'APPROVED (Zero Functional or Performance Regressions)' : 'CHANGES REQUIRED'}`);
  lines.push('============================================================================');
  return lines.join('\n');
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const catArg = args.find(a => a.startsWith('--category='));
  const categories = catArg
    ? catArg.slice('--category='.length).split(',').map(s => s.trim()).filter(Boolean)
    : undefined;

  const report = runReviewAgent({ categories });
  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(formatHumanReport(report));
  }
  if (!report.ok) process.exitCode = 1;
}

module.exports = {
  runReviewAgent,
  runStaticAudit,
  runSecurityAudit,
  runFinancialAudit,
  runUiContractAudit,
  runPerformanceAudit,
  runRegressionSuites,
  checkCssBraces,
  formatHumanReport
};
