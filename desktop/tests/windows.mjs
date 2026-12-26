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

// The newest WebView (seen on Windows 2025, runtime 158) no longer takes the debugging port from the environment, only from
// Microsoft's documented policy. This is the test machine's own registry; the shop's PC never gets it.
for (const hive of ["HKCU", "HKLM"]) try { execFileSync("reg", ["add", hive + "\\Software\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments", "/v", "vellor.exe", "/t", "REG_SZ", "/d", "--remote-debugging-port=9222", "/f"], { stdio: "ignore" }); } catch { console.log("no policy in " + hive); }

let app = null;
const targets = async () => (await fetch("http://127.0.0.1:9222/json", { signal: AbortSignal.timeout(3000) })).json();
const closed = () => until(async () => { try { await targets(); return false; } catch { return true; } }, 15000); // the WebView of the last run let go of the port
// The debugging port did not answer: say why in the log instead of guessing from a picture
const why = async () => { for (const [n, c] of [["webview", "(Get-ItemProperty 'HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\EdgeUpdate\\Clients\\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}' -ErrorAction SilentlyContinue).pv"], ["port", "netstat -ano | Select-String ':9222' | Out-String"],
  ["processes", "Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'vellor.exe' -or ($_.Name -eq 'msedgewebview2.exe' -and $_.CommandLine -notmatch '--type=') } | ForEach-Object { $_.Name + ' ' + $_.CommandLine } | Out-String -Width 2000"]]) { try { console.log(`why ${n}: ` + ps(c).slice(0, 2500)); } catch (e) { console.log(`why ${n}: ` + e.message.slice(0, 200)); } }
  try { console.log("why pages: " + JSON.stringify((await targets()).map(t => [t.type, t.url]))); } catch (e) { console.log("why pages: " + e.message); } };
async function start() {
  await closed(); const exe = EXE(); let page = null;
  for (let i = 1; i <= 2 && !page; i++) { // the very first WebView of a fresh Windows can be slow, or come up without its port: look at the reason, then once more
    spawn(exe, [], { detached: true, stdio: "ignore", env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9222" } }).unref();
    page = await until(async () => (await targets()).find(t => t.type === "page" && /tauri/.test(t.url)), 60000);
    if (!page) { screen("no-window-" + i); await why(); pull(); await gone(); await closed(); }
  }
  if (!page) throw new Error("the window's debugging port did not answer (see why)");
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
  // «در حال باز شدن…» is on the page before the program has drawn anything: wait for the real first page
  if (!await until(() => app("const m=document.getElementById('main');return !!window.__vellor && m.innerText.length > 10 && !m.innerText.includes('در حال باز شدن')"), 30000)) throw new Error("the first page was not drawn");
}
const seen = async sel => { if (!await until(() => app(`return !!document.querySelector(${JSON.stringify(sel)})`))) throw new Error("not on the page: " + sel); };
const T = ms => `await new Promise(r=>setTimeout(r,${ms}));`;
const set = (sel, v) => `{const e=document.querySelector(${JSON.stringify(sel)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}))}`;
const text = () => app("return document.getElementById('main').innerText");
const go = async h => { await app(`location.hash=${JSON.stringify(h)};` + T(700)); return text(); };
const login = async () => { if (await app("return !!document.querySelector('#lg')")) await app(set("#lg [name=u]", "مدیر") + set("#lg [name=p]", "۱۳۷۹") + "document.getElementById('lg').requestSubmit();" + T(1500)); };
const party = n => app(`__vellor.DB.save('parties',{name:${JSON.stringify(n)},kind:'retail'});` + T(400));
const names = () => app("return __vellor.DB.all('parties').map(p=>p.name).sort().join('،')");
const jsons = d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.endsWith(".json")) : [];
const newest = d => jsons(d).map(f => path.join(d, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
const inside = f => { const j = JSON.parse(fs.readFileSync(f, "utf8")); return Object.values(j.data.parties).map(p => p.name).sort().join("،"); };

try {
  // ---------- version 1.0.0, then the new one over it ----------
  install(OLD); check("1.0.0 installs without a question", !!EXE());
  await start();
  await seen("[data-act=localonly]"); await app("document.querySelector('[data-act=localonly]').click();"); await seen("#ow");
  await app(set("#ow [name=n]", "مدیر") + set("#ow [name=p]", "۱۳۷۹") + "document.getElementById('ow').requestSubmit();" + T(1500));
  await party("مریم احمدی"); await sleep(1500); pull(); await gone();
  install(NEW);
  const v = ps(`(Get-Item '${EXE()}').VersionInfo.ProductVersion`); check(`installed over it: version ${VERSION}`, v.startsWith(VERSION), v);
  fs.mkdirSync(STICK, { recursive: true }); fs.mkdirSync(PICK, { recursive: true });
  await start(); await sleep(700); await app.shot("0-opening"); check("the opening screen leaves by itself", await until(() => app("return !document.getElementById('splash') && !document.documentElement.classList.contains('sp')"), 15000)); check("opened, it asks for a password", await app("return !!document.querySelector('#lg') && !document.querySelector('.side')")); await app.shot("0-sign-in"); await login();
  check("the data of 1.0.0 is still there", (await names()) === "مریم احمدی", await names());
  check("the new screens are the ones shown, not old saved files", await app("return typeof window.vellorClose === 'function'"));
  await sleep(1000); await app.shot("1-home"); screen("1-screen");
  for (const h of ["#/invoices", "#/till", "#/"]) console.log("info", h, "ms per frame while the page changes:", await app(`const L=[];let p=performance.now();const t=p;location.hash=${JSON.stringify(h)};await new Promise(r=>{const f=()=>{const n=performance.now();L.push(n-p);p=n;n-t<700?requestAnimationFrame(f):r()};requestAnimationFrame(f)});L.sort((a,b)=>a-b);return 'half under '+L[L.length>>1].toFixed(0)+', longest '+L.at(-1).toFixed(0)+', frames '+L.length+';'`)); await go("#/inv/new"); await app.shot("1-new-invoice"); await go("#/");
  check("the help page says which version this is", (await go("#/help")).includes("نسخه‌ی " + VERSION.replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]).replaceAll(".", "٫"))); await go("#/");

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

  // ---------- by itself, at the shop's hours ----------
  const later = async h => { await app(`localStorage.setItem('vellor.bkAuto',String(Date.now()-${h}*3600e3));setTimeout(()=>location.reload(),50);`); await sleep(1500); await until(() => app("return !!document.querySelector('.side')")); }; // as if the last one was h hours ago
  await party("پنج ساعت بعد"); await later(4); await sleep(1500); const n4 = jsons(STICK).length; await later(6);
  check("every 5 hours a backup goes on the stick by itself, not before", !!await until(() => inside(newest(STICK)).includes("پنج ساعت بعد"), 20000) && n4 === f1.length, `${n4} ${jsons(STICK).join()}`);
  await party("فلش جدا بود"); fs.renameSync(STICK, STICK + "-"); await later(6); const wn = await until(async () => { await go("#/more"); const t = await go("#/"); return /روی فلش یا هارد ذخیره نشد/.test(t) && t; }, 15000); await app.shot("4-no-stick");
  check("the stick is not there at its hour: the first page says so, a copy stays on this PC", !!wn && inside(newest(OWN)).includes("فلش جدا بود"));
  fs.renameSync(STICK + "-", STICK); await app("setTimeout(()=>location.reload(),50);"); await sleep(1500);
  check("the stick is back: the backup goes on it by itself", !!await until(() => inside(newest(STICK)).includes("فلش جدا بود"), 20000)); await until(() => app("return !!document.querySelector('.side')"));
  await app("document.querySelector('[data-act=lock]').click();" + T(500)); await app.shot("4-lock"); check("«قفل» covers the page until the password", await app("return !!document.querySelector('.lockdlg[open]') && getComputedStyle(document.querySelector('main')).visibility==='hidden'"));
  await app(set(".lockdlg [name=p]", "۱۳۷۹") + "document.querySelector('.lockdlg form').requestSubmit();" + T(1200)); check("…and the password opens it", await app("return !document.querySelector('.lockdlg') && !!document.querySelector('.side')"));

  // ---------- one window ----------
  spawn(EXE(), [], { detached: true, stdio: "ignore" }).unref(); await sleep(4000);
  check("opening it a second time keeps one program", running() === 1, running());

  // ---------- how heavy the look is on a PC without a graphics card (this machine has none): the share of one core, and the same with 2.1.0's live blur put back ----------
  { const cpu = () => +ps("(Get-Process msedgewebview2,vellor -ErrorAction SilentlyContinue | Measure-Object CPU -Sum).Sum").trim().replace(",", "."), rest = async s => { await sleep(3000); const a = cpu(), t = Date.now(); await sleep(s * 1000); return Math.round((cpu() - a) / (Date.now() - t) * 1e5); };
    await app.send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
    await app.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] }); // a Windows Server has its movements off, an ordinary PC does not
    await go("#/log"); const quiet = await rest(5); await go("#/"); const now = await rest(8);
    const film = await app("const v=document.querySelector('.sway'),q=v&&v.getVideoPlaybackQuality();return q?[q.totalVideoFrames,q.droppedVideoFrames,v.paused].join('/'):'none'");
    await app("const s=document.createElement('style');s.id='was';s.textContent='body:has(.deck) :is(.deck .card,.warnc,.side){background:var(--glass),var(--glass-deep)!important;backdrop-filter:blur(22px)!important}.deck .stg-c{backdrop-filter:blur(10px)!important}.lens::before{animation-timing-function:linear!important}';document.head.append(s)"); const was = await rest(8);
    await app("document.getElementById('was').remove()"); const turns = async () => { const a = cpu(); for (const h of ["#/parties", "#/till", "#/inv/new", "#/"]) { await go(h); await sleep(600); } return +((cpu() - a) / 4).toFixed(2); }, turn = await turns(), lite = await app("return document.documentElement.classList.contains('lite')");
    console.log(`weight: at rest on an ordinary page ${quiet}%, on the home page ${now}% (2.1.0's blur: ${was}%), a page change ${turn} s of processor, film shown/lost/stopped ${film}, too slow for all of it: ${lite}`);
    check("the film was there while it was measured", /^\d+\//.test(film) && parseInt(film) > 0, film); check("the home page at rest is lighter than with the live blur of 2.1.0", now < was, `${now}% / ${was}%`); check("an ordinary page at rest does nothing", quiet < 10, quiet + "%");
    await app.send("Emulation.setEmulatedMedia", { features: [] }); await app.send("Emulation.clearDeviceMetricsOverride"); }

  // ---------- closing ----------
  await party("سارا نوری"); x(); await sleep(2000); screen("5-close");
  check("× with something new: asks, does not close", running() === 1 && await app("return !!document.querySelector('dialog.exitdlg')"));
  app("document.querySelector('.exitdlg [data-x=bk]').click()").catch(() => {});
  check("«پشتیبان بگیر و خارج شو» closes", await gone());
  check("…and the backup has the last change", inside(newest(STICK)).includes("سارا نوری"));
  await start(); await login(); check("after closing, everything is there", /رضا کریمی/.test(await names()) && /سارا نوری/.test(await names()) && /فلش جدا بود/.test(await names()), await names());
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

  // ---------- the shop moves from the site: a fresh PC starts from the file made there (tests/move-ui.test.mjs) ----------
  pull(); await gone(); await closed(); for (const d of [path.join(LOCAL, "EBWebView"), ROAM]) fs.rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  const FROM = "C:\\پشتیبان سایت"; fs.mkdirSync(FROM, { recursive: true }); fs.copyFileSync(path.join(import.meta.dirname, "from-site.json"), path.join(FROM, "vellor-1405-10-05.json"));
  await start(); check("a fresh PC offers to start from a backup", await app("return !!document.getElementById('imp0')"));
  const { root } = (await app.send("DOM.getDocument")).result, { nodeId } = (await app.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#imp0" })).result;
  await app.send("DOM.setFileInputFiles", { nodeId, files: [path.join(FROM, "vellor-1405-10-05.json")] }); await seen("#lg");
  await app(set("#lg [name=u]", "مدیر") + set("#lg [name=p]", "Vellor1405") + "document.getElementById('lg').requestSubmit();"); check("the name and password of the site open it", !!await until(() => app("return !!document.querySelector('.side')")));
  const mv = await app("const D=__vellor.DB,i=D.get('invoices','I1'),p=D.get('parties','P1'),g=D.get('products','G1');return [i.no,i.items[0].weight,i.price,i.pays[0].amount,p.name,p.openG,p.openR,g.variants[0].weight].join()");
  check("the records of the site are there, number for number", mv === "10001,2.4,250000000,700000000,مشتری نمونه,-1.25,5000000,3.42", mv);
  await go("#/product/G1"); check("the product's picture is there", !!await until(() => app("return [...document.images].some(i=>i.src.startsWith('blob:')&&i.naturalWidth===40)"))); await app.shot("7-product");
  await go("#/party/P1"); check("the customer's card is there", !!await until(() => app("return [...document.images].some(i=>i.src.startsWith('blob:')&&i.naturalWidth===40)")));

  check("nothing went to the internet", outside.length === 0, [...new Set(outside)].slice(0, 5).join(" "));
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) { screen("stopped"); check("the run finished", false, e.stack); }
pull();
console.log(fails ? `\n${fails} FAILED` : "\nall passed"); process.exit(fails ? 1 : 0);
