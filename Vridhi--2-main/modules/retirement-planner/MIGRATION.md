# Retirement Planner UI Split Migration

`modules/retirement-planner/ui.js` (3,587 lines, 273,320 bytes) was mechanically split into **9 synchronous classic `<script>` IIFE modules** (279,134 bytes total, +5,814 bytes wiring overhead, +8 script requests) compatible with strict `script-src 'self'` CSP and zero build tooling.

## File Map & Synchronous Load Order (`index.html`)

Scripts must remain synchronous (no `async` or `defer`) in this exact order:

| # | File (`modules/retirement-planner/`) | Lines | Bytes | Responsibility |
|---|--------------------------------------|-------|-------|----------------|
| 1 | `ui-core.js` | 116 | 6,743 | Creates `window.__RPUI_NS` and `NS.CORE` (`root`, `memo`, `simAge`); `FHE`, `esc`, `FH`, `initValues`, `$`/`$$`, `kids`, `steps`, `result`, `savedState`, `persist`, `applySaved`, `syncFromState` |
| 2 | `ui-wizard.js` | 716 | 57,020 | Wizard markup, field/validation helpers, `COLLEGE_YEARS`, income stream & lump-sum editors, `updateLive`, `fill*`, `renderSummarySection` |
| 3 | `ui-summary.js` | 517 | 48,885 | Scorecard (`sxParts`, `summaryMarkup`, `renderSummaryX`), `RPT`, `rp2Welcome`, `rptInner`, `window.fhHasReport`, `window.fhReportTab`, standalone HTML downloads, milestones |
| 4 | `ui-wizard-flow.js` | 384 | 25,459 | "How is this calculated?" modal, wizard navigation (`applyView`, `show`, `refresh`, `finish`, `bind`), print area |
| 5 | `ui-sim-alloc.js` | 199 | 18,859 | `reportHTML`, simulation slider (`simHTML`, `simSet`), fund allocation (`allocHTML`, `allocRefresh`) |
| 6 | `ui-horizon.js` | 532 | 38,637 | Year-by-year Horizon report (`window.hzGroupTitles`, `window.hzHydratePart`, `window.hzReport`), `window.RPUI`, mobile planner summary (`rp2Nav`, `rp2Body`) |
| 7 | `ui-clients.js` | 322 | 21,114 | Client profiles store & CRUD (`window.fhpClientList`), `NS.FHP` shared state holder, `window.fhpBar`, corpus holdings picker (`HP`, `#fh-hold-css`) |
| 8 | `ui-clients-drawer.js` | 830 | 54,492 | Client table/comparison KPIs, `FHP_METRICS_CACHE`, `window.fhpDrawerHTML`, `window.fhpOpenDrawer`, `window.fhpCloseDrawer`, `window.fhpClientSelectHTML`, `window.fhpCompareState`, name dialog & delegated listeners, `fhpCards` |
| 9 | `ui-page.js` | 114 | 7,925 | `window.clientHeroHTML`, `rpBannerHTML`, `clientHero`, `window.fhPage`, `window.fhOpen` |

## Shared Namespace (`window.__RPUI_NS`)

1. **Initialization**: `ui-core.js` creates `const NS = (window.__RPUI_NS = window.__RPUI_NS || {});`.
2. **Backward references (fast path)**: Every later file destructures helpers defined by earlier files into local `const` bindings at the top of its IIFE (`const { FHE, esc, FH, ... } = NS;`) so hot loops never perform namespace property lookups.
3. **Forward references (runtime-only)**: Functions called across seams before their defining file loads are wrapped once at the top of the consuming file (`const fhpStore = (...a) => NS.fhpStore(...a);`). None execute at load time.
4. **Shared mutable state (single references — never clone)**:
   - `NS.CORE = { root: null, memo: { key: "", r: null }, simAge: null }` (owned by `ui-core.js`).
   - `NS.FHP = { drawerOpen: false, closeTimer: 0, cmpSel: [], cmpMode: false, detOpen: {}, query: "", returnFocusId: "fhp-sel", inMutation: false, inlineVer: 0, openKebab: null, repositionRaf: 0 }` (owned by `ui-clients.js`).
5. **Public `window.*` exports (16, unchanged)**: `RPUI`, `clientHeroHTML`, `fhHasReport`, `fhOpen`, `fhPage`, `fhReportTab`, `fhpBar`, `fhpClientList`, `fhpClientSelectHTML`, `fhpCloseDrawer`, `fhpCompareState`, `fhpDrawerHTML`, `fhpOpenDrawer`, `hzGroupTitles`, `hzHydratePart`, `hzReport` (plus lazy `window.__vrHzDataCache`).

## How to Add Code in the Future

- **Add to the matching section file** (e.g. wizard fields in `ui-wizard.js`, horizon rows in `ui-horizon.js`, client drawer UI in `ui-clients-drawer.js`).
- **Share a new helper with later files**: attach it in `Object.assign(NS, { ... })` at the bottom of the defining file and destructure it at the top of consuming files.
- **Avoid new forward references**; if one is unavoidable and only runs after load, bind it with a late-bound wrapper (`const fn = (...a) => NS.fn(...a);`) and never call it during IIFE evaluation.
- **Keep shared mutable state on `NS.CORE` or `NS.FHP`** — never destructure a mutable primitive property (`const { simAge } = CORE` creates a stale copy).
- **Adding a new file**: insert its `<script src="modules/retirement-planner/<name>.js?v=...">` tag synchronously in `index.html`, update `tests/review-agent.js` dependency checks, and include it in tests that concatenate the Retirement Planner UI sources.
