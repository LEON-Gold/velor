// node tools/demo/build.mjs <folder>: the public show copy of the app, ready for any static host. The app's own files unchanged, plus
// demo.js (an invented shop, a store apart from every other copy). No service worker: one would clear the saved copies of the other
// sites on the same address. No tests, tools or notes go with it.
import fs from "node:fs"; import path from "node:path";
const root = path.resolve(import.meta.dirname, "../.."), out = path.resolve(process.argv[2] || ""), here = import.meta.dirname;
if (!process.argv[2] || out === root || root.startsWith(out + path.sep)) throw new Error("give an output folder outside the app");
fs.mkdirSync(out, { recursive: true });
for (const f of ["css", "js", "fonts", "icon-180.png", "icon-512.png", "manifest.webmanifest"]) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true, filter: s => !s.endsWith(".DS_Store") });
const version = JSON.parse(fs.readFileSync(root + "/desktop/src-tauri/tauri.conf.json", "utf8")).version;
fs.writeFileSync(out + "/js/demo.js", fs.readFileSync(here + "/demo.js", "utf8").replace("%VERSION%", version).replace("%SEED%", () => fs.readFileSync(here + "/seed.js", "utf8")));
const html = fs.readFileSync(root + "/index.html", "utf8"), at = '<script src="js/theme.js"></script>'; if (!html.includes(at)) throw new Error("index.html has changed: theme.js not found");
fs.writeFileSync(out + "/index.html", html.replace(at, '<meta name="robots" content="noindex">\n<script src="js/demo.js"></script>\n' + at));
fs.writeFileSync(out + "/.nojekyll", ""); fs.writeFileSync(out + "/README.md", `# ولور ${version}\n\nنسخه‌ی نمایشی برنامه‌ی حسابداری گالری ولور، با اطلاعات کاملاً ساختگی. هر چه وارد کنید فقط در مرورگر خودتان می‌ماند.\n\nاین پوشه خروجی ساخته‌شده است؛ منبع آن در مخزن velor است (\`tools/demo/build.mjs\`).\n`);
console.log("demo ready:", version, out);
