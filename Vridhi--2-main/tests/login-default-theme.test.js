#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

const loginCss = read('modules/auth/login.css');
const bootInit = read('modules/app-shell/boot-init.js');
const proJs = read('modules/theme/professional-themes.js');
const themeJs = read('modules/theme/theme.js');
const apJs = read('modules/theme/appearance-pro.js');

console.log('Running Login Page Default Theme isolation tests...');

/* 1. CSS token boundary, balanced braces, and zero dark-mode overrides on #lg */
(function testLoginCssDefaultThemeContract() {
  const open = (loginCss.match(/\{/g) || []).length;
  const close = (loginCss.match(/\}/g) || []).length;
  assert.strictEqual(open, close, `login.css braces must be balanced (${open} vs ${close})`);

  assert.ok(/html\.lk\s*\{\s*zoom:\s*1\s*!important/.test(loginCss),
    'html.lk resets root zoom so user Text Size settings never scale login');
  assert.ok(/html body #lg#lg#lg[\s\S]*color-scheme:\s*light\s*!important/.test(loginCss),
    '#lg enforces color-scheme: light');

  for (const token of [
    '--bg: #f4f6f9',
    '--card: #ffffff',
    '--tx: #0c1524',
    '--mu: #4b586e',
    '--bd: #dce3ec',
    '--ac: #0f2a4a',
    '--acb: #0f2a4a',
    '--brand: #0f2a4a',
    '--lg1: #0b1b33',
    '--lg2: #16355c',
    '--ds-accent: #0f2a4a',
    '--ds-surface: #ffffff'
  ]) {
    assert.ok(loginCss.includes(token), `login.css pins default Sovereign Slate token: ${token}`);
  }

  assert.ok(!/data-theme=["']?dark["']?/i.test(loginCss),
    'login.css contains zero dark-mode theme overrides');
  assert.ok(!/prefers-color-scheme:\s*dark/i.test(loginCss),
    'login.css contains zero OS dark-mode overrides');

  assert.ok(!/\.lc::?before\b/.test(loginCss),
    'login.css omits top accent line (.lc::before) on login card');
  assert.ok(loginCss.includes('html[lang="hi"] body #lg#lg#lg'),
    'login.css preserves Hindi Devanagari font fallback');
  assert.ok(loginCss.includes('@media (max-width: 480px)') &&
    loginCss.includes('@media (max-height: 640px)') &&
    loginCss.includes('@media (prefers-reduced-motion: reduce)'),
    'login.css preserves mobile, short-viewport, and reduced-motion rules');
  console.log('  PASS: login.css pins Sovereign Slate Light tokens with zero dark-mode overrides');
})();

/* 2. Pre-paint boot-init.js isolates login from saved dark mode without wiping it */
(function testBootInitIsolation() {
  function runBoot({ authed, savedMode }) {
    const ls = new Map(savedMode ? [['vr-theme-mode', savedMode]] : []);
    const ss = new Map(authed ? [['fs-auth', '1']] : []);
    const attrs = {};
    const classes = new Set();
    const ctx = {
      document: {
        documentElement: {
          setAttribute(k, v) { attrs[k] = v; },
          classList: { add(c) { classes.add(c); } }
        }
      },
      localStorage: {
        getItem: (k) => (ls.has(k) ? ls.get(k) : null),
        setItem: (k, v) => ls.set(k, String(v)),
        removeItem: (k) => ls.delete(k)
      },
      sessionStorage: {
        getItem: (k) => (ss.has(k) ? ss.get(k) : null),
        setItem: (k, v) => ss.set(k, String(v)),
        removeItem: (k) => ss.delete(k)
      }
    };
    vm.createContext(ctx);
    vm.runInContext(bootInit, ctx);
    return { attrs, classes, ls };
  }

  const locked = runBoot({ authed: false, savedMode: 'dark' });
  assert.strictEqual(locked.classes.has('lk'), true, 'Unauthenticated boot adds lk class');
  assert.strictEqual(locked.attrs['data-theme'], 'light', 'Unauthenticated boot forces light data-theme');
  assert.strictEqual(locked.ls.get('vr-theme-mode'), 'dark', 'Unauthenticated boot preserves saved vr-theme-mode');

  const unlocked = runBoot({ authed: true, savedMode: 'dark' });
  assert.strictEqual(unlocked.classes.has('lk'), false, 'Authenticated boot stays unlocked');
  assert.strictEqual(unlocked.attrs['data-theme'], 'dark', 'Authenticated boot restores saved dark mode');
  console.log('  PASS: boot-init.js opens login in light default mode and preserves user dark mode for sign-in');
})();

/* 3. Runtime theme.js + professional-themes.js isolation across login, theme change, unlock, and sign-out */
(function testRuntimeThemeIsolationAndRestore() {
  const ls = new Map([
    ['vr-pro', 'bordeaux'],
    ['vr-theme-mode', 'dark'],
    ['vr-accent-cc', '#7f1d3a']
  ]);
  const attrs = { 'data-skin': 'enterprise' };
  const styles = {};
  const bodyStyles = {};
  const classes = new Set(['lk']);
  const observers = [];

  const dataset = new Proxy({}, {
    get(_, prop) {
      const attr = 'data-' + String(prop).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
      return attrs[attr];
    },
    set(_, prop, val) {
      const attr = 'data-' + String(prop).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
      attrs[attr] = String(val);
      return true;
    },
    deleteProperty(_, prop) {
      const attr = 'data-' + String(prop).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
      delete attrs[attr];
      return true;
    }
  });

  function notifyObservers() {
    observers.slice().forEach((cb) => cb());
  }

  const rootEl = {
    dataset,
    classList: {
      contains: (c) => classes.has(c),
      add: (c) => { classes.add(c); notifyObservers(); },
      remove: (c) => { classes.delete(c); notifyObservers(); }
    },
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    setAttribute: (k, v) => { attrs[k] = String(v); },
    removeAttribute: (k) => { delete attrs[k]; },
    style: {
      setProperty: (k, v) => { styles[k] = v; },
      removeProperty: (k) => { delete styles[k]; }
    }
  };

  const sandbox = {
    window: null,
    localStorage: {
      getItem: (k) => (ls.has(k) ? ls.get(k) : null),
      setItem: (k, v) => ls.set(k, String(v)),
      removeItem: (k) => ls.delete(k)
    },
    document: {
      documentElement: rootEl,
      body: {
        style: {
          setProperty: (k, v) => { bodyStyles[k] = v; },
          removeProperty: (k) => { delete bodyStyles[k]; }
        }
      },
      addEventListener() {},
      querySelectorAll: () => []
    },
    matchMedia: () => ({ matches: true, addEventListener() {} }), // OS in dark mode!
    MutationObserver: function (cb) {
      this.observe = () => { observers.push(cb); };
    }
  };
  sandbox.window = sandbox;
  sandbox.window.document = sandbox.document;
  sandbox.window.localStorage = sandbox.localStorage;
  sandbox.window.matchMedia = sandbox.matchMedia;

  vm.createContext(sandbox);
  vm.runInContext(proJs, sandbox);
  vm.runInContext(themeJs, sandbox);

  const state = { theme: 'dark', cc: '#7f1d3a', palette: 'yellow' };
  sandbox.window.VRTheme.configure({
    getState: () => state,
    save() {},
    render() {},
    toast() {}
  });

  // While locked (login page visible), Default Theme (Sovereign Slate Light) must be active despite Dark OS + Bordeaux saved
  assert.strictEqual(attrs['data-theme'], 'light', 'Login page stays in light mode even when user & OS are dark');
  assert.strictEqual(attrs['data-pro-theme'], 'obsidian', 'Login page uses Sovereign Slate (obsidian) default theme');
  assert.strictEqual(styles['--bg'], '#f4f6f9', 'Login page canvas stays Sovereign Slate light (#f4f6f9)');
  assert.strictEqual(styles['--card'], '#ffffff', 'Login page card stays light (#ffffff)');
  assert.strictEqual(styles['--brand'], '#0f2a4a', 'Login page accent stays Sovereign Slate navy (#0f2a4a)');
  assert.strictEqual(ls.get('vr-pro'), 'bordeaux', 'Saved vr-pro preference is untouched while on login');
  assert.strictEqual(ls.get('vr-theme-mode'), 'dark', 'Saved vr-theme-mode preference is untouched while on login');
  assert.strictEqual(ls.get('vr-accent-cc'), '#7f1d3a', 'Saved vr-accent-cc preference is untouched while on login');

  // Even if vrPro.set('emerald') is invoked while locked, login stays in Sovereign Slate Light
  sandbox.window.vrPro.set('emerald');
  assert.strictEqual(attrs['data-pro-theme'], 'obsidian', 'Theme change does not apply visually to login page');
  assert.strictEqual(styles['--bg'], '#f4f6f9', 'Login canvas remains Sovereign Slate Light after vrPro.set');
  assert.strictEqual(ls.get('vr-pro'), 'emerald', 'Theme preference still persists for authenticated session');

  // Sign in (remove lk) -> saved Emerald + Dark Mode immediately applies to the authenticated workspace
  rootEl.classList.remove('lk');
  assert.strictEqual(attrs['data-theme'], 'dark', 'Signing in restores user dark mode');
  assert.strictEqual(attrs['data-pro-theme'], 'emerald', 'Signing in restores user Enterprise Theme (emerald)');
  assert.strictEqual(styles['--bg'], '#08120e', 'Authenticated workspace receives Emerald dark canvas');
  assert.strictEqual(styles['--card'], '#101d17', 'Authenticated workspace receives Emerald dark card');

  // Sign out / idle-lock (add lk back) -> login immediately returns to Sovereign Slate Light without losing user prefs
  rootEl.classList.add('lk');
  assert.strictEqual(attrs['data-theme'], 'light', 'Signing out returns login to light mode');
  assert.strictEqual(attrs['data-pro-theme'], 'obsidian', 'Signing out returns login to Default Theme (obsidian)');
  assert.strictEqual(styles['--bg'], '#f4f6f9', 'Signing out restores Sovereign Slate Light canvas');
  assert.strictEqual(styles['--brand'], '#0f2a4a', 'Signing out restores Sovereign Slate default brand accent');
  assert.strictEqual(ls.get('vr-pro'), 'emerald', 'Signing out preserves saved Enterprise Theme');
  assert.strictEqual(ls.get('vr-theme-mode'), 'dark', 'Signing out preserves saved dark mode');
  assert.strictEqual(ls.get('vr-accent-cc'), '#7f1d3a', 'Signing out preserves saved custom accent');

  // appearance-pro.js guards mode toggle while locked
  assert.ok(/function applyModeToggle\(\)\s*\{\s*if\s*\(root\.classList\.contains\('lk'\)\)\s*return;/.test(apJs),
    'appearance-pro.js prevents mode toggling while login gate (html.lk) is active');

  console.log('  PASS: theme.js, professional-themes.js, and appearance-pro.js isolate login and restore user theme on sign-in');
})();

/* 4. Login password toggle renders eye / eye-off SVG icons without text and toggles/resets cleanly */
(function testLoginPasswordEyeToggle() {
  const indexHtml = read('index.html');
  const regJs = read('modules/user-management/registry.js');

  const ltMatch = /<button[^>]*id="lt"[^>]*>([\s\S]*?)<\/button>/.exec(indexHtml);
  assert.ok(ltMatch, 'index.html renders #lt password visibility button');
  assert.ok(ltMatch[0].includes('aria-label="Show password"') && ltMatch[0].includes('aria-controls="lp"') && ltMatch[0].includes('aria-pressed="false"'),
    '#lt preserves accessible aria-label, aria-controls, and aria-pressed');
  assert.ok(ltMatch[1].includes('class="lt-eye"') && ltMatch[1].includes('class="lt-eye-off"') && ltMatch[1].includes('hidden'),
    '#lt renders inline .lt-eye and .lt-eye-off[hidden] SVG icons');
  assert.ok(!ltMatch[1].replace(/<[^>]+>/g, '').trim(),
    '#lt contains no visible Show/Hide text label');

  assert.ok(loginCss.includes('padding-right: 48px !important;') &&
    loginCss.includes('html body #lg#lg#lg .fl.pw button svg') &&
    loginCss.includes('html body #lg#lg#lg .fl.pw button svg[hidden]'),
    'login.css styles #lt SVG icon dimensions and enforces display:none on [hidden] icon');

  const eyeOn = { hidden: false };
  const eyeOff = { hidden: true };
  const attrs = { 'aria-label': 'Show password', title: 'Show password', 'aria-pressed': 'false' };
  const listeners = {};
  const pwInput = { type: 'password', value: '' };
  const tgBtn = {
    querySelector: (s) => (s === '.lt-eye' ? eyeOn : s === '.lt-eye-off' ? eyeOff : null),
    setAttribute: (k, v) => { attrs[k] = String(v); },
    getAttribute: (k) => attrs[k] || null,
    addEventListener: (ev, fn) => { listeners[ev] = fn; }
  };
  const noopEl = {
    value: '', checked: false, textContent: '', hidden: false, title: '',
    addEventListener() {}, focus() {}
  };
  const ls = new Map();
  const ss = new Map();
  const sb = {
    window: null,
    location: { protocol: 'https:', pathname: '/', search: '', hash: '', reload() {} },
    history: { replaceState() {} },
    Uint32Array,
    Promise,
    MutationObserver: function () { this.observe = () => {}; },
    setTimeout() { return 0; },
    localStorage: {
      getItem: (k) => (ls.has(k) ? ls.get(k) : null),
      setItem: (k, v) => ls.set(k, String(v)),
      removeItem: (k) => ls.delete(k)
    },
    sessionStorage: {
      getItem: (k) => (ss.has(k) ? ss.get(k) : null),
      setItem: (k, v) => ss.set(k, String(v)),
      removeItem: (k) => ss.delete(k)
    },
    document: {
      documentElement: { classList: { contains: () => true, add() {}, remove() {} } },
      getElementById(id) {
        if (id === 'lp') return pwInput;
        if (id === 'lt') return tgBtn;
        if (id === 'so') return listeners._so || (listeners._so = { addEventListener: (ev, fn) => { listeners['so_' + ev] = fn; } });
        return noopEl;
      }
    }
  };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(regJs, sb);

  assert.strictEqual(typeof listeners.click, 'function', 'registry.js registers #lt click handler');
  listeners.click();
  assert.strictEqual(pwInput.type, 'text', 'First #lt click reveals password input');
  assert.strictEqual(eyeOn.hidden, true, 'Revealing password hides open-eye icon');
  assert.strictEqual(eyeOff.hidden, false, 'Revealing password shows eye-off icon');
  assert.strictEqual(attrs['aria-label'], 'Hide password', 'aria-label updates to Hide password');
  assert.strictEqual(attrs['aria-pressed'], 'true', 'aria-pressed updates to true');

  listeners.click();
  assert.strictEqual(pwInput.type, 'password', 'Second #lt click masks password input');
  assert.strictEqual(eyeOn.hidden, false, 'Masking password restores open-eye icon');
  assert.strictEqual(eyeOff.hidden, true, 'Masking password hides eye-off icon');
  assert.strictEqual(attrs['aria-label'], 'Show password', 'aria-label resets to Show password');
  assert.strictEqual(attrs['aria-pressed'], 'false', 'aria-pressed resets to false');

  // Reveal then sign out/lock -> must reset back to masked password and open-eye icon
  listeners.click();
  assert.strictEqual(pwInput.type, 'text');
  listeners.so_click();
  assert.strictEqual(pwInput.type, 'password', 'Signing out/locking resets password field to masked');
  assert.strictEqual(eyeOn.hidden, false, 'Signing out/locking restores open-eye icon');
  assert.strictEqual(eyeOff.hidden, true, 'Signing out/locking hides eye-off icon');
  assert.strictEqual(attrs['aria-label'], 'Show password', 'Signing out/locking restores Show password aria-label');
  console.log('  PASS: #lt renders eye / eye-off SVG icons cleanly and preserves toggle + reset behavior');
})();

console.log('All 4/4 Login Page Default Theme isolation & toggle tests passed.');

