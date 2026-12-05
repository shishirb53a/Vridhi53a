# Retirement Planner UI Split Migration

`modules/retirement-planner/ui.js` (3,631 lines) was mechanically split into 9 synchronous classic `<script>` modules loaded in deterministic dependency order in `index.html`:

1. `modules/retirement-planner/ui-core.js` — `window.__RPUI_NS` namespace, shared `CORE` state reference (`root`, `memo`, `simAge`), `FH`, `FHE`, `esc`, `$`/`$$`, `result()`, `persist()`, `applySaved()`, `syncFromState()`
2. `modules/retirement-planner/ui-wizard.js` — wizard markup, field/validation helpers, income stream & lump-sum CRUD, `updateLive()`, `fill*()`
3. `modules/retirement-planner/ui-summary.js` — scorecard (`sxParts`, `summaryMarkup`), standalone HTML downloads, `window.fhHasReport`, `window.fhReportTab`, milestones
4. `modules/retirement-planner/ui-wizard-flow.js` — "How is this calculated?" modal, wizard navigation (`show`, `refresh`, `finish`, `bind`), print area
5. `modules/retirement-planner/ui-sim-alloc.js` — plan simulation slider (`simHTML`, `simSet`) and fund allocation (`allocHTML`, `allocRefresh`)
6. `modules/retirement-planner/ui-horizon.js` — Year-by-year horizon report (`window.hzGroupTitles`, `window.hzHydratePart`, `window.hzReport`), sub-tab state (`window.RPUI`), mobile planner summary (`rp2Nav`, `rp2Body`)
7. `modules/retirement-planner/ui-clients.js` — client profiles store & CRUD (`window.fhpClientList`), shared `FHP` client UI state holder, `window.fhpBar`, corpus holdings picker (`HP`, `#fh-hold-css`)
8. `modules/retirement-planner/ui-clients-drawer.js` — client table/comparison KPIs, `window.fhpDrawerHTML`, `window.fhpOpenDrawer`, `window.fhpCloseDrawer`, `window.fhpClientSelectHTML`, `window.fhpCompareState`, name dialog & delegated listeners
9. `modules/retirement-planner/ui-page.js` — `window.clientHeroHTML`, `window.fhPage`, `window.fhOpen`

## Notes for Maintainers & Tests
- All 9 modules remain classic synchronous `<script>` IIFEs compatible with strict `script-src 'self'` CSP and zero build tooling.
- `window.*` exports (`RPUI`, `clientHeroHTML`, `fhHasReport`, `fhOpen`, `fhPage`, `fhReportTab`, `fhpBar`, `fhpClientList`, `fhpClientSelectHTML`, `fhpCloseDrawer`, `fhpCompareState`, `fhpDrawerHTML`, `fhpOpenDrawer`, `hzGroupTitles`, `hzHydratePart`, `hzReport`) keep identical names, signatures, and load-time registration order.
- Tests evaluating or inspecting the planner UI load all 9 files in the order above (or inspect `ui-clients.js` directly for `fhpClientList` / `fhpBar`).
