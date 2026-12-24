// A shop PC with neither internet nor Microsoft's WebView2 (an old Windows 10, for example): the installer must bring its own (2026-12-25).
//   node desktop/tests/no-webview.mjs <old setup.exe> <new setup.exe>      run after windows.mjs, on a throwaway Windows only
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const [OLD, NEW] = process.argv.slice(2).map(f => path.resolve(f));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (n, ok, x = "") => { console.log((ok ? "ok   " : "FAIL ") + n + (!ok && x !== "" ? "  → " + x : "")); if (!ok) fails++; };
const ps = c => { try { return execFileSync("powershell", ["-NoProfile", "-Command", "[Console]::OutputEncoding=[Text.Encoding]::UTF8;" + c], { encoding: "utf8" }).trim(); } catch (e) { return "error " + e.message.slice(0, 200); } };
const until = async (f, ms) => { for (const t = Date.now(); Date.now() - t < ms;) { try { const v = await f(); if (v) return v; } catch {} await sleep(500); } return null; };
const ID = "{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"; // WebView2, as the installer itself looks for it
const webview = () => ps(`@('HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\EdgeUpdate\\Clients\\${ID}','HKCU:\\Software\\Microsoft\\EdgeUpdate\\Clients\\${ID}') | ForEach-Object { (Get-ItemProperty $_ -ErrorAction SilentlyContinue).pv } | Where-Object { $_ -and $_ -ne '0.0.0.0' }`);
const exe = () => ps("(Get-ChildItem $env:LOCALAPPDATA -Recurse -Filter vellor.exe -ErrorAction SilentlyContinue | Where-Object FullName -notlike '*\\Temp\\*' | Select-Object -First 1).FullName");
const kill = n => { try { execFileSync("taskkill", ["/IM", n, "/F", "/T"], { stdio: "ignore" }); } catch {} };
const setup = (f, ms) => { try { execFileSync(f, ["/S"], { stdio: "ignore", timeout: ms }); return "0"; } catch (e) { kill(path.basename(f)); return String(e.status ?? e.code); } };
const screen = n => ps(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing;$b=[Windows.Forms.Screen]::PrimaryScreen.Bounds;$m=New-Object Drawing.Bitmap $b.Width,$b.Height;$g=[Drawing.Graphics]::FromImage($m);$g.CopyFromScreen($b.Location,[Drawing.Point]::Empty,$b.Size);$m.Save("$pwd\\shots\\${n}.png")`);
fs.mkdirSync("shots", { recursive: true });

// like a new PC: no program, no WebView2, and Microsoft's download addresses out of reach
kill("vellor.exe"); if (exe()) { try { execFileSync(path.join(path.dirname(exe()), "uninstall.exe"), ["/S"]); } catch {} await until(() => !exe(), 20000); }
fs.appendFileSync("C:\\Windows\\System32\\drivers\\etc\\hosts", ["", "go.microsoft.com", "msedge.api.cdp.microsoft.com", "msedge.sf.dl.delivery.mp.microsoft.com", "msedge.f.tlu.dl.delivery.mp.microsoft.com", "msedge.b.tlu.dl.delivery.mp.microsoft.com"].join("\r\n0.0.0.0 ") + "\r\n"); ps("Clear-DnsClientCache");
const had = webview(); kill("msedgewebview2.exe");
console.log("webview before: " + had, ps("Get-ChildItem 'C:\\Program Files (x86)\\Microsoft\\EdgeWebView\\Application\\*\\Installer\\setup.exe' | ForEach-Object { $p = Start-Process $_.FullName -ArgumentList '--uninstall','--msedgewebview','--system-level','--verbose-logging','--force-uninstall' -Wait -PassThru; 'removed, code ' + $p.ExitCode }"));
await until(() => !webview(), 30000);
if (webview()) { console.log("skip: this Windows does not let its WebView2 go, so nothing was tested here"); process.exit(0); }
console.log("1.0.0 on such a PC: code " + setup(OLD, 60000) + ", program there: " + !!exe());
kill("vellor.exe"); if (exe()) { try { execFileSync(path.join(path.dirname(exe()), "uninstall.exe"), ["/S"]); } catch {} await until(() => !exe(), 20000); }

const t = Date.now(), code = setup(NEW, 420000); console.log(`installed in ${Math.round((Date.now() - t) / 1000)} s`);
check("without internet and without WebView2 the installer finishes", code === "0" && !!exe(), code); check("…and brought WebView2 itself", !!webview());
if (exe()) {
  spawn(exe(), [], { detached: true, stdio: "ignore", env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9222" } }).unref();
  const p = await until(async () => (await (await fetch("http://127.0.0.1:9222/json", { signal: AbortSignal.timeout(3000) })).json()).find(x => x.type === "page" && /tauri/.test(x.url)), 90000); await sleep(4000);
  screen("7-no-webview"); check("the program opens", !!p, ps("(Get-Process vellor,msedgewebview2 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty ProcessName) -join ' '"));
}
kill("vellor.exe"); console.log(fails ? `\n${fails} FAILED` : "\nall passed"); process.exit(fails ? 1 : 0);
