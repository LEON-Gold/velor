// The offline program in Chrome, for the tests made since 2026-12-25: the app's own files, a stand-in for the program's
// commands (desktop/src-tauri/src; the real ones are tested on Windows), and the same content rules (CSP) as tauri.conf.json.
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

export const root = path.dirname(path.dirname(import.meta.filename));
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
export const check = (n, ok, x = "") => { console.log((ok ? "ok   " : "FAIL ") + n + (!ok && x !== "" ? "  → " + String(x).slice(0, 600) : "")); if (!ok) fails++; return ok; };
// a wait, and then until one page has given way to the next (while it does, the browser's own overlay counts in the page's width)
export const T = ms => `await new Promise(r=>setTimeout(r,${ms}));{const t0=Date.now();while(document.documentElement.matches(":active-view-transition")&&Date.now()-t0<3000)await new Promise(r=>setTimeout(r,20));}`;
export const set = (sel, v) => `{const e=document.querySelector(${JSON.stringify(sel)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}`;
export const text = "return document.getElementById('main').innerText;";
export const login = (u, p) => set("#lg [name=u]", u) + set("#lg [name=p]", p) + "document.getElementById('lg').requestSubmit();" + T(900);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".webm": "video/webm", ".webmanifest": "application/manifest+json" };

/** the program's version, from the one place that holds it */
export const version = JSON.parse(fs.readFileSync(path.join(root, "desktop/src-tauri/tauri.conf.json"), "utf8")).version;
/* what the program keeps on the PC lives in this process, so closing the window and opening it again behaves like Windows */
const NATIVE = `window.vellorDesktop = "${version}"; window.__calls = [];
window.__TAURI__ = { core: { invoke: async (c, body, o) => { window.__calls.push(c); const raw = body instanceof Uint8Array;
  const r = await fetch('/__native/' + c, { method: 'POST', headers: o && o.headers ? { 'x-name': o.headers.name || '', 'x-to': o.headers.to || '' } : {}, body: raw ? body : JSON.stringify(body || {}) });
  if (!r.ok) throw await r.text(); return c === 'bk_own' ? r.arrayBuffer() : r.json(); } } };`;

export async function open({ port, dev = port + 600, width = 1366, height = 768, csp = true } = {}) {
  const PC = { dir: null, there: true, own: null, ownAt: null, files: {}, saved: [], cancel: false, quit: 0, seen: 0, plan: null };
  const conf = JSON.parse(fs.readFileSync(path.join(root, "desktop/src-tauri/tauri.conf.json"), "utf8")).app.security.csp;
  const rules = !csp || !conf ? null : Object.entries(typeof conf === "string" ? {} : conf).map(([k, v]) => `${k} ${[].concat(v).join(" ")}`).join("; ");
  const native = async (c, q) => { let b = []; for await (const x of q) b.push(x); b = Buffer.concat(b); const name = q.headers["x-name"] || "", t = b.toString("utf8"), good = /^vellor-[a-z0-9.-]+\.json$/.test(name);
    const info = () => ({ list: PC.list || [], dir: PC.dir, there: !!PC.dir && PC.there, last: null, own: PC.own ? PC.ownAt : null });
    if (c === "bk_info") return info();
    if (c === "bk_pick") { PC.dir = "E:\\پشتیبان"; return info(); }
    if (c === "bk_write") { if (!good || !b.length) throw new Error("bad name"); PC.own = t; PC.ownAt = Date.now(); const out = q.headers['x-to'] === 'own' || !PC.dir ? null : PC.there; if (out) PC.files[name] = t; (PC.log ||= []).push([name, q.headers['x-to'] || '', out]); return { own: true, out }; }
    if (c === "bk_save_as") { if (!good) throw new Error("bad name"); if (PC.cancel) return false; PC.saved.push([name, t]); return true; }
    if (c === "bk_own") return PC.own || "";
    if (c === "close_seen") { PC.seen++; return null; } if (c === "quit") { PC.quit++; return null; }
    throw new Error("no such command: " + c); };
  const site = http.createServer(async (q, r) => { const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
    if (p.startsWith("/__native/")) { try { const v = await native(p.slice(10), q); r.writeHead(200); return r.end(typeof v === "string" ? v : JSON.stringify(v)); } catch (e) { r.writeHead(400); return r.end(e.message); } }
    const f = path.join(root, p === "/" ? "index.html" : p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory() || p.includes("/tests/")) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store", ...(rules && p === "/" ? { "Content-Security-Policy": rules } : {}) }); r.end(fs.readFileSync(f)); }).listen(port);
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), "vellor-h-"));
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", `--user-data-dir=${prof}`, `--remote-debugging-port=${dev}`, "about:blank"], { stdio: "ignore" });
  let ver; for (let i = 0; i < 80 && !ver; i++) { await sleep(150); try { ver = await (await fetch(`http://127.0.0.1:${dev}/json/version`)).json(); } catch {} }
  const ws = new WebSocket(ver.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map(), errors = [], outside = [], blocked = [];
  const dlg = { accept: true, text: "", seen: [] };
  const send = (method, params = {}, sessionId) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); }
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === "Log.entryAdded" && /Content Security Policy/.test(m.params.entry.text)) blocked.push(m.params.entry.text);
    if (m.method === "Network.requestWillBeSent") { const u = m.params.request.url; if (/^(https?|wss?):/.test(u) && !u.startsWith(`http://127.0.0.1:${port}`)) outside.push(u); }
    if (m.method === "Page.javascriptDialogOpening") { dlg.seen.push(m.params.message); send("Page.handleJavaScriptDialog", { accept: dlg.accept, promptText: dlg.text }, m.sessionId); } };
  const ctx = (await send("Target.createBrowserContext", {})).result.browserContextId;
  /** opens the program's window; a second call after close() is the program started again */
  async function win(hash = "", o = {}) {
    const { result: { targetId } } = await send("Target.createTarget", { url: "about:blank", browserContextId: ctx });
    const { result: { sessionId } } = await send("Target.attachToTarget", { targetId, flatten: true });
    for (const d of ["Page", "Runtime", "Network", "DOM", "Log"]) await send(d + ".enable", {}, sessionId);
    await send("Emulation.setDeviceMetricsOverride", { width: o.width || width, height: o.height || height, deviceScaleFactor: o.scale || 1, mobile: false }, sessionId);
    if (o.dark !== undefined) await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: o.dark ? "dark" : "light" }] }, sessionId);
    await send("Page.addScriptToEvaluateOnNewDocument", { source: NATIVE + (o.before || "") }, sessionId);
    await send("Page.navigate", { url: `http://127.0.0.1:${port}/${hash}` }, sessionId);
    const f = async js => { const r = await send("Runtime.evaluate", { expression: `(async()=>{${js}})()`, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId);
      if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || "eval failed"); return r.result.result.value; };
    f.ready = async (js, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms;) { try { if (await f("return " + js)) return true; } catch {} await sleep(60); } return false; };
    f.go = async (h, ms = 260) => { await f(`location.hash=${JSON.stringify(h)};` + T(ms)); return f(text); };
    f.file = async (sel, file) => { const { result: { root: d } } = await send("DOM.getDocument", {}, sessionId); const { result: { nodeId } } = await send("DOM.querySelector", { nodeId: d.nodeId, selector: sel }, sessionId); await send("DOM.setFileInputFiles", { nodeId, files: [file] }, sessionId); };
    f.shot = async (file, full) => { const r = await send("Page.captureScreenshot", { format: /png$/.test(file) ? "png" : "jpeg", ...(/png$/.test(file) ? {} : { quality: 82 }), captureBeyondViewport: !!full }, sessionId); fs.writeFileSync(file, Buffer.from(r.result.data, "base64")); };
    f.media = media => send("Emulation.setEmulatedMedia", { media }, sessionId);
    f.size = (w, h, mobile = false, scale = 1) => send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: scale, mobile }, sessionId);
    f.png = async () => Buffer.from((await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true }, sessionId)).result.data, "base64");
    f.key = async (key, code, mod = 0) => { for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key, code, modifiers: mod, windowsVirtualKeyCode: key.length === 1 ? key.toUpperCase().charCodeAt(0) : { Escape: 27, Enter: 13 }[key] }, sessionId); };
    f.close = () => send("Target.closeTarget", { targetId });
    await f.ready("!!window.__vellor && !document.getElementById('main').innerText.includes('در حال باز شدن')");
    if (!o.show) { await f("dispatchEvent(new KeyboardEvent('keydown',{key:'Shift'}))"); await f.ready("!document.getElementById('splash')"); } // a key goes past the opening screen
    return f;
  }
  const tmp = (n, data) => { const p = path.join(prof, n); fs.writeFileSync(p, data); return p; };
  const stop = () => { ws.close(); chrome.kill(); site.close(); site.closeAllConnections?.(); }, end = () => { stop(); console.log(fails ? `\n${fails} FAILED` : "\nall passed"); process.exit(fails ? 1 : 0); };
  return { PC, win, dlg, errors, outside, blocked, tmp, stop, end };
}
