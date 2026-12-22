// copies the Vellor web app (the repo root) into desktop/dist, so the Windows app carries every file and needs no internet
import { cpSync, rmSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../", import.meta.url)), out = fileURLToPath(new URL("../dist/", import.meta.url));
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
for (const f of ["index.html", "css", "js", "fonts", "icon-180.png", "icon-512.png", "logo.jpg", "manifest.webmanifest"]) cpSync(root + f, out + f, { recursive: true });
console.log("dist ready");
