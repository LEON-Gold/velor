// The real installer on a real Windows (2026-12-25), run by .github/workflows/windows.yml. Everything in it is invented.
//   node desktop/tests/windows.mjs <old setup.exe> <new setup.exe> <version>
// The program is driven through the WebView's debugging port; closing, files, processes and dialogs are Windows' own.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const [OLD, NEW, VERSION] = process.argv.slice(2);
const ID = "gallery.vellor.desktop", ROAM = path.join(process.env.APPDATA, ID), LOCAL = path.join(process.env.LOCALAPPDATA, ID), OWN = path.join(ROAM, "backups");
const STICK = "C:\\پشتیبان ولور", PICK = "C:\\stick2";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const outside = [], errors = [];
const check = (n, ok, x = "") => { console.log((ok ? "ok   " : "FAIL ") + n + (!ok && x !== "" ? "  → " + x : "")); if (!ok) fails++; return ok; };
const ps = c => execFileSync("powershell", ["-NoProfile", "-Command", "[Console]::OutputEncoding=[Text.Encoding]::UTF8;" + c], { encoding: "utf8" }).trim();
const until = async (f, ms = 15000) => { for (const t = Date.now(); Date.now() - t < ms;) { try { const v = await f(); if (v) return v; } catch {} await sleep(200); } return null; };
fs.mkdirSync("shots", { recursive: true });
const screen = n => { try { ps(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing;$b=[Windows.Forms.Screen]::PrimaryScreen.Bounds;$m=New-Object Drawing.Bitmap $b.Width,$b.Height;$g=[Drawing.Graphics]::FromImage($m);$g.CopyFromScreen($b.Location,[Drawing.Point]::Empty,$b.Size);$m.Save("$pwd\\shots\\${n}.png")`); } catch (e) { console.log("no shot " + n); } };

const running = () => ps("@(Get-Process vellor -ErrorAction SilentlyContinue).Count") | 0;
const EXE = () => { const p = ps(`(Get-ChildItem $env:LOCALAPPDATA -Recurse -Filter vellor.exe -ErrorAction SilentlyContinue | Where-Object FullName -notlike '*\\Temp\\*' | Select-Object -First 1).FullName`); return p || null; };
const install = f => execFileSync(path.resolve(f), ["/S"], { stdio: "ignore" });
const x = () => { try { execFileSync("taskkill", ["/IM", "vellor.exe"], { stdio: "ignore" }); } catch {} }; // without /F: the same message as ×
const pull = () => { try { execFileSync("taskkill", ["/IM", "vellor.exe", "/F", "/T"], { stdio: "ignore" }); } catch {} }; // like a power cut for the program
const gone = () => until(() => running() === 0, 20000);

let app = null;
async function start() {
  spawn(EXE(), [], { detached: true, stdio: "ignore", env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9222" } }).unref();
  const page = await until(async () => (await (await fetch("http://127.0.0.1:9222/json")).json()).find(t => t.type === "page" && /tauri/.test(t.url)), 40000);
  if (!page) { screen("no-window"); throw new Error("the window did not open"); }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const wait = new Map();
  const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); }
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === "Network.requestWillBeSent" && /^(https?|wss?):/.test(m.params.request.url) && !/^https?:\/\/(tauri|ipc)\.localhost\//.test(m.params.request.url)) outside.push(m.params.request.url);
    if (m.method === "Page.javascriptDialogOpening") send("Page.handleJavaScriptDialog", { accept: true }); };
  for (const d of ["Runtime", "Network", "Page"]) await send(d + ".enable");
  app = async js => { const r = await send("Runtime.evaluate", { expression: `(async()=>{${js}})()`, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || "eval failed"); return r.result.result.value; };
  app.send = send;
  app.shot = async n => { const r = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(`shots/${n}.png`, Buffer.from(r.result.data, "base64")); };
  await until(() => app("return !!window.__vellor && document.getElementById('main').innerText.length > 10"));
}
const T = ms => `await new Promise(r=>setTimeout(r,${ms}));`;
const set = (sel, v) => `{const e=document.querySelector(${JSON.stringify(sel)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}))}`;
const text = () => app("return document.getElementById('main').innerText");
const go = async h => { await app(`location.hash=${JSON.stringify(h)};` + T(700)); return text(); };
const login = async () => { if (await app("return !!document.querySelector('#lg')")) await app(set("#lg [name=u]", "مدیر") + set("#lg [name=p]", "۱۳۷۹") + "document.getElementById('lg').requestSubmit();" + T(1500)); };
const party = n => app(`__vellor.DB.save('parties',{name:${JSON.stringify(n)},kind:'retail'});` + T(400));
const names = () => app("return __vellor.DB.all('parties').map(p=>p.name).sort().join('،')");
const jsons = d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.endsWith(".json")) : [];
const inside = f => { const j = JSON.parse(fs.readFileSync(f, "utf8")); return Object.values(j.data.parties).map(p => p.name).sort().join("،"); };

try {
  // ---------- version 1.0.0, then the new one over it ----------
  install(OLD); check("1.0.0 installs without a question", !!EXE());
  await start();
  await app("document.querySelector('[data-act=localonly]').click();" + T(500));
  await app(set("#ow [name=n]", "مدیر") + set("#ow [name=p]", "۱۳۷۹") + "document.getElementById('ow').requestSubmit();" + T(1500));
  await party("مریم احمدی"); await sleep(1500); pull(); await gone();
  install(NEW);
  const v = ps(`(Get-Item '${EXE()}').VersionInfo.ProductVersion`); check(`installed over it: version ${VERSION}`, v.startsWith(VERSION), v);
  fs.mkdirSync(STICK, { recursive: true }); fs.mkdirSync(PICK, { recursive: true });
  await start(); await login();
  check("the data of 1.0.0 is still there", (await names()) === "مریم احمدی", await names());
  check("the new screens are the ones shown, not old saved files", await app("return typeof window.vellorClose === 'function'"));
  await sleep(1000); await app.shot("1-home"); screen("1-screen");

  // ---------- one invoice, printing ----------
  const inv = await app("const D=__vellor.DB,p=D.all('parties')[0],J=await import('./js/jalali.js');const t=J.today();return D.save('invoices',{no:5001,partyId:p.id,day:t,price:97000000,items:[{dir:'out',mode:'r',qty:1,weight:2.4,karat:18,wage:14}],pays:[{dir:'in',method:'cash',amount:5000000}]}).id");
  const it = await go("#/inv/" + inv); await app.shot("2-invoice"); check("an invoice opens", /مریم احمدی/.test(it), it.slice(0, 150));
  await go("#/print/inv/" + inv); const pdf = await app.send("Page.printToPDF", { preferCSSPageSize: true, printBackground: true });
  if (pdf.result?.data) fs.writeFileSync("shots/invoice.pdf", Buffer.from(pdf.result.data, "base64"));
  check("the invoice prints to a page", (pdf.result?.data || "").length > 5000, JSON.stringify(pdf.error || ""));
  await go("#/");

  // ---------- backups ----------
  await go("#/sync"); const own = await until(() => jsons(OWN)[0]);
  check("a copy on this PC is made by itself", !!own, String(own));
  await app("document.querySelector('[data-act=bkpick]').click();"); await sleep(3000); screen("3-folder-window");
  // the person's own way: type the folder in Windows' window and press «Select Folder»
  ps(`Add-Type -AssemblyName System.Windows.Forms;[Windows.Forms.SendKeys]::SendWait('${PICK}{ENTER}');Start-Sleep 1;[Windows.Forms.SendKeys]::SendWait('{ENTER}')`);
  const first = await until(() => jsons(PICK)[0], 10000); screen("3-folder-chosen");
  check("choosing a folder in Windows' window writes the first backup there", !!first && inside(path.join(PICK, first)) === "مریم احمدی", String(first));
  if (!first) { ps(`Add-Type -AssemblyName System.Windows.Forms;[Windows.Forms.SendKeys]::SendWait('{ESC}{ESC}')`); await sleep(1000); }
  fs.writeFileSync(path.join(ROAM, "backup.json"), JSON.stringify({ dir: STICK })); // another folder, with a Persian name
  await go("#/"); const sy = await go("#/sync"); check("the page shows the folder", sy.includes("پشتیبان ولور"), sy.slice(0, 300));
  await party("رضا کریمی"); await app("document.querySelector('[data-act=bknow]').click();"); await until(() => jsons(STICK)[0]); await app.shot("4-backup");
  const f1 = jsons(STICK); check("«پشتیبان الان» writes one whole file to a folder with a Persian name", f1.length === 1 && inside(path.join(STICK, f1[0])) === "رضا کریمی،مریم احمدی" && !fs.readdirSync(STICK).some(f => f.endsWith(".part")), f1.join());

  // ---------- one window ----------
  spawn(EXE(), [], { detached: true, stdio: "ignore" }).unref(); await sleep(4000);
  check("opening it a second time keeps one program", running() === 1, running());

  // ---------- closing ----------
  await party("سارا نوری"); x(); await sleep(2000); screen("5-close");
  check("× with something new: asks, does not close", running() === 1 && await app("return !!document.querySelector('dialog.exitdlg')"));
  app("document.querySelector('.exitdlg [data-x=bk]').click()").catch(() => {});
  check("«پشتیبان بگیر و خارج شو» closes", await gone());
  check("…and the backup has the last change", inside(path.join(STICK, jsons(STICK)[0])).includes("سارا نوری"));
  await start(); await login(); check("after closing, everything is there", (await names()) === "رضا کریمی،سارا نوری،مریم احمدی", await names());
  x(); check("× with nothing new: closes at once", await gone());

  // ---------- trouble ----------
  await start(); await login(); await party("قطع برق"); pull(); await gone();
  await start(); await login(); check("cut off 0.4 s after a save: the save is there", (await names()).includes("قطع برق"), await names());
  app("setTimeout(()=>{for(;;);},50)").catch(() => {}); await sleep(1500); x(); await sleep(2500); const still = running(); x();
  check("a frozen page cannot trap the person: the second × closes", await gone(), "after the first: " + still); pull();
  fs.rmSync(path.join(LOCAL, "EBWebView"), { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  await start(); const g = await until(async () => { const t = await text(); return /پشتیبان همین کامپیوتر/.test(t) && t; }); await app.shot("6-lost");
  check("the data is lost: this PC's own copy is offered", !!g);
  await app("document.querySelector('[data-act=bkown]').click();" + T(1500)); await login();
  check("…and one tap brings it back", (await names()).includes("سارا نوری"), await names());
  await sleep(1000); x(); await sleep(1500); if (running()) app("document.querySelector('.exitdlg [data-x=out]').click()").catch(() => {});
  check("«بدون پشتیبان خارج شو» closes", await gone());

  // ---------- removing and installing again ----------
  const un = path.join(path.dirname(EXE()), "uninstall.exe"); execFileSync(un, ["/S"]); await until(() => !EXE(), 20000);
  check("it can be removed", !EXE()); install(NEW); await start(); await login();
  check("removed and installed again: the data is still there", (await names()).includes("سارا نوری"), await names());
  check("nothing went to the internet", outside.length === 0, [...new Set(outside)].slice(0, 5).join(" "));
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) { screen("stopped"); check("the run finished", false, e.stack); }
pull();
console.log(fails ? `\n${fails} FAILED` : "\nall passed"); process.exit(fails ? 1 : 0);
