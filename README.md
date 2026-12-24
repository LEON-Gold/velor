# حسابداری گالری ولور

Vellor gallery's own accounting app (2026-11-29), written from scratch: no build step, plain ES modules.

- `index.html`, `css/app.css`, `js/app.js` (screens), `js/calc.js` (money and gold arithmetic), `js/store.js` (data), `js/jalali.js` (Persian calendar), `sw.js` (offline).
- Data: on each device in IndexedDB, shared through `db.json` and `photos/` in the PRIVATE repo `LEON-Gold/vellor-data` via the GitHub API. Each device needs a fine-grained key with Contents read/write on that repo only, or the owner's «لینک اتصال دستگاه دیگر». The public app repo holds no data.
- One invoice per deal (owner, 2026-11-29): goods sold, goods received from a supplier (they become stock with a code, models and the wage paid), old gold bought from a customer, melt, miscellaneous gold, currencies and coins, money in and out. Goods rows are rial (single customer) or grams with wage (colleague). A party's balance is rials, grams and each currency, never converted. «ثبت‌کننده» under the invoice is for the report only, never shown or printed.
- Stock: products with models (size, weight, opening count); the count is opening + received − sold from invoices; «حد سفارش» warns. Categories are editable (defaults: the usual jewellery kinds).
- Users: one owner (everything), sellers (sale and buy invoices, parties; no profit, expenses or settings). PINs are stored hashed (PBKDF2).
- Test: `node tests/app.test.mjs` (Chrome; two phones against a stand-in GitHub); `WIDTH=1366` runs it as a Windows laptop browser. `SHOT_DIR=<dir>` saves screenshots.
- Layout: phone = bottom tabs; ≥900px = fixed side menu (248px) with every page, content up to 1120px, invoice totals beside the form. Motion is opacity/transform only (page enter 0.22s, headline numbers count up 0.6s), off under prefers-reduced-motion.
- Look (v59, 2026-12-13): «glass ledger», `css/glass.css` (linked `media="screen"`, so printing is untouched) over app.css: frosted cards on a sage/gold field, pill buttons and chips; the home dashboard uses `js/glass.js` (ring, half-ring, slim bars, sparklines). Test + screenshots: `node tests/glass-ui.test.mjs` (SHOT_DIR=<dir>).
- Publish: push `main` to the `velor` remote (LEON-Gold/velor; the older `vellor` repo is blocked by GitHub); Pages serves https://leon-gold.github.io/velor/.
- Windows program (`desktop/`, Tauri 2): the whole app packed in one offline installer for one shop PC; no GitHub, no updater.
  - `desktop/src-tauri/src/lib.rs`: the window, one running copy only, closing asks the page first (`window.vellorClose`). `backup.rs`: backups to the picked folder and the last 14 on the PC itself. The page's side is `NB` in `js/app.js`.
  - Build on the Mac: `cd desktop && cargo tauri build --runner cargo-xwin --target x86_64-pc-windows-msvc`. New version: `node desktop/tools/version.mjs 1.0.2`.
  - Tests: `node tests/offline-ui.test.mjs` (the page, with a stand-in for the program), `cargo test` in `desktop/src-tauri`, and the real installer on real Windows: `.github/workflows/windows.yml` (push a `win-*` branch; run it only when the program changes).
