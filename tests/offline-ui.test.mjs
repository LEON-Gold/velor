import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const root = path.dirname(path.dirname(import.meta.filename));
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const check = (n, ok, x = "") => { console.log((ok ? "ok   " : "FAIL ") + n + (x && !ok ? "  " + x : "")); if (!ok) fails++; };
// The offline Windows app (2026-12-21): with window.vellorDesktop the app starts from a backup file or empty, never shows
// GitHub sign-in, never calls the internet, hides «دانلود برنامه‌ها», and a backup made on one PC restores on a fresh one.
// node tests/offline-ui.test.mjs   (Chrome; ports 8871 / 9471)
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const site = http.createServer((q, r) => { const p = decodeURIComponent(new URL(q.url, "http://x").pathname); const f = path.join(root, p === "/" ? "index.html" : p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory() || p.includes("/tests/")) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(fs.readFileSync(f)); }).listen(8871);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), "vellor-off-"));
const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", `--user-data-dir=${prof}`, "--remote-debugging-port=9471", "about:blank"], { stdio: "ignore" });
let ver; for (let i = 0; i < 50 && !ver; i++) { await sleep(200); try { ver = await (await fetch("http://127.0.0.1:9471/json/version")).json(); } catch {} }
const ws = new WebSocket(ver.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const wait = new Map(), errors = [], outside = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === "Network.requestWillBeSent") { const u = m.params.request.url; if (/^https?:/.test(u) && !u.startsWith("http://127.0.0.1:8871")) outside.push(u); }
  if (m.method === "Page.javascriptDialogOpening") send("Page.handleJavaScriptDialog", { accept: true }, m.sessionId); };
const send = (method, params = {}, sessionId) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
/* a stand-in for the program's own commands (desktop/src-tauri/src); the real ones are tested on Windows (desktop/tests) */
const NATIVE = `window.vellorDesktop = true; window.__n = { dir: null, there: true, own: null, files: {}, quit: 0, seen: 0, pick: 'E:\\\\پشتیبان' };
window.__TAURI__ = { core: { invoke: async (c, body, o) => { const n = window.__n, s = sessionStorage;
  const own = s.getItem('own'); if (c === 'bk_info') return { dir: n.dir, there: !!n.dir && n.there, last: null, own: own ? +s.getItem('ownAt') : null };
  if (c === 'bk_pick') { n.dir = n.pick; return {}; }
  if (c === 'bk_write') { if (!/^vellor-[0-9-]+\\.json$/.test(o.headers.name) || !body.length) throw 'bad name'; const t = new TextDecoder().decode(body); s.setItem('own', t); s.setItem('ownAt', Date.now()); const out = n.dir ? n.there : null; if (out) n.files[o.headers.name] = t; return { own: true, out }; }
  if (c === 'bk_save_as') { n.saved = o.headers.name; return n.cancel ? false : true; }
  if (c === 'bk_own') return new TextEncoder().encode(own || '').buffer;
  if (c === 'close_seen') n.seen++; if (c === 'quit') n.quit++; } } };`;
async function device() { // a browser of its own, like a new Windows PC
  const ctx = (await send("Target.createBrowserContext", {})).result.browserContextId;
  const { result: { targetId } } = await send("Target.createTarget", { url: "about:blank", browserContextId: ctx });
  const { result: { sessionId } } = await send("Target.attachToTarget", { targetId, flatten: true });
  for (const d of ["Page", "Runtime", "Network", "DOM"]) await send(d + ".enable", {}, sessionId);
  await send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false }, sessionId);
  await send("Page.addScriptToEvaluateOnNewDocument", { source: NATIVE }, sessionId);
  await send("Page.navigate", { url: "http://127.0.0.1:8871/" }, sessionId); await sleep(1800);
  const f = async js => { const r = await send("Runtime.evaluate", { expression: `(async()=>{${js}})()`, awaitPromise: true, returnByValue: true }, sessionId);
    if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || "eval failed"); return r.result.result.value; };
  f.file = async (sel, file) => { const { result: { root: d } } = await send("DOM.getDocument", {}, sessionId);
    const { result: { nodeId } } = await send("DOM.querySelector", { nodeId: d.nodeId, selector: sel }, sessionId);
    await send("DOM.setFileInputFiles", { nodeId, files: [file] }, sessionId); };
  f.shot = async file => { const r = await send("Page.captureScreenshot", { format: "jpeg", quality: 70 }, sessionId); fs.writeFileSync(file, Buffer.from(r.result.data, "base64")); };
  return f;
}
const SHOTS = process.env.SHOTS;
const T = ms => `await new Promise(r=>setTimeout(r,${ms}));{const t0=Date.now();while(document.documentElement.matches(":active-view-transition")&&Date.now()-t0<3000)await new Promise(r=>setTimeout(r,20));}`; // and until one page has given way to the next
const set = (sel, v) => `{const e=document.querySelector(${JSON.stringify(sel)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}))}`;
const text = "return document.getElementById('main').innerText";

try {
  const A = await device();
  const g = await A(text); if (SHOTS) await A.shot(path.join(SHOTS, "1-start.jpg"));
  check("start page: backup file and «شروع بدون پشتیبان», no GitHub, no sign-in", /انتخاب فایل پشتیبان/.test(g) && /شروع بدون پشتیبان/.test(g) && !/گیت‌هاب/.test(g) && !(await A("return !!document.getElementById('rl')")), g.slice(0, 200));
  await A("document.querySelector('[data-act=localonly]').click();" + T(500));
  await A(set("#ow [name=n]", "مدیر") + set("#ow [name=p]", "۱۳۷۹") + "document.getElementById('ow').requestSubmit();" + T(1200));
  await A("__vellor.DB.save('parties',{name:'مریم احمدی',kind:'retail'});" + T(300));
  const menu = await A("return document.body.innerText");
  check("menu: no «دانلود برنامه‌ها», «پشتیبان» is there", !/دانلود برنامه‌ها/.test(menu) && /پشتیبان/.test(menu));
  if (SHOTS) await A.shot(path.join(SHOTS, "2-home.jpg"));
  const sy = await A("location.hash='#/sync';" + T(800) + text); if (SHOTS) await A.shot(path.join(SHOTS, "3-backup.jpg"));
  check("#/sync: backup only, nothing about GitHub", !/گیت‌هاب|همگام‌سازی دستگاه‌ها/.test(sy) && /پشتیبان/.test(sy), sy.slice(0, 200));
  const mk = await A("return { own: !!sessionStorage.getItem('own'), when: document.body.innerText.includes('نسخه‌ی خودکار روی همین کامپیوتر') }");
  check("a copy on this PC is made without asking, and the page says so", mk.own && mk.when, JSON.stringify(mk));
  // closing: something new since the last backup on a stick → the app's own question; «برگرد» stays, no answer never quits by itself
  await A("vellorClose();" + T(300)); if (SHOTS) await A.shot(path.join(SHOTS, "3b-close.jpg"));
  const q1 = await A("return { d: !!document.querySelector('dialog.exitdlg'), quit: __n.quit, seen: __n.seen }");
  check("closing with fresh changes asks first", q1.d && !q1.quit && q1.seen === 1, JSON.stringify(q1));
  await A("__n.cancel=1; document.querySelector('.exitdlg [data-x=bk]').click();" + T(700));
  check("backup cancelled while closing: stays open and says so", await A("return !__n.quit && /پشتیبان ذخیره نشد/.test(document.querySelector('.exitdlg').innerText)"));
  await A("document.querySelector('.exitdlg [data-x=stay]').click();" + T(200));
  await A("document.querySelector('[data-act=bkpick]').click();" + T(900)); if (SHOTS) await A.shot(path.join(SHOTS, "3c-folder.jpg"));
  const pk = await A("return { files: Object.keys(__n.files), t: document.getElementById('main').innerText }");
  check("picking a folder writes the first backup there and shows the folder", pk.files.length === 1 && pk.t.includes("پشتیبان الان") && pk.t.includes("E:"), JSON.stringify(pk.files) + pk.t.slice(0, 300));
  await A("__n.there=false; location.hash='#/'; await new Promise(r=>setTimeout(r,300)); location.hash='#/sync';" + T(700));
  check("stick pulled out: the page says to plug it in", /فلش یا هارد را وصل کنید/.test(await A(text)));
  await A("__n.there=true; vellorClose();" + T(500));
  check("nothing new since the backup: closes without a question", await A("return __n.quit === 1 && !document.querySelector('dialog.exitdlg')"));
  const bk = path.join(prof, "vellor-backup.json");
  fs.writeFileSync(bk, await A("return await (await __vellor.DB.exportAll()).text()"));
  const B = await device();
  await B.file("#imp0", bk); await B(T(1500));
  const lg = await B(text);
  check("fresh PC: after the backup file, the sign-in page", /ورود/.test(lg), lg.slice(0, 200));
  await B(set("#lg [name=u]", "مدیر") + set("#lg [name=p]", "۱۳۷۹") + "document.getElementById('lg').requestSubmit();" + T(1200));
  const pt = await B("location.hash='#/parties';" + T(800) + text);
  if (SHOTS) await B.shot(path.join(SHOTS, "4-restored.jpg"));
  check("fresh PC: the party from the backup is there", /مریم احمدی/.test(pt), pt.slice(0, 200));
  // the storage is lost, but the program's own copy is still on the PC
  await A("for (const s of ['vellor','vellor-fs']) indexedDB.deleteDatabase(s); localStorage.clear();" ); await A("setTimeout(()=>location.reload(),50)"); await sleep(1800);
  const lost = await A(text); if (SHOTS) await A.shot(path.join(SHOTS, "5-own-copy.jpg"));
  check("lost data: the start page offers this PC's own copy", /پشتیبان همین کامپیوتر/.test(lost), lost.slice(0, 200));
  await A("document.querySelector('[data-act=bkown]').click();" + T(1200));
  check("one tap brings it back", (await A("return __vellor.DB.all('parties').map(p=>p.name).join()")) === "مریم احمدی");
  check("nothing went to the internet", outside.length === 0, outside.slice(0, 3).join(" "));
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("the run finished", false, e.message); }
finally { ws.close(); chrome.kill(); site.close(); }
console.log(fails ? `\n${fails} FAILED` : "\nall passed"); process.exit(fails ? 1 : 0);
