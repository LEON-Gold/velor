// node icon.mjs (in this folder): the icon as a page, in the size asked for
import fs from "node:fs"; import { build } from "./mark.mjs"; import { word } from "./word.mjs";
export const G = { r1: 86, r2: 100, hole: 52, push: 12, sag: 40, gap: 14, tip: 170, apex: 76, th: -50 }, m = build(G), wd = word({ st: 30, hole: 30 });
const mark = (w, fill = "#FBF6E9") => `<svg width="${w}" height="${w}" viewBox="-134 -134 268 268"><path fill="${fill}" d="${m.vav}"/><path fill="${fill}" d="${m.fold}"/></svg>`;
const wsvg = (h, fill) => `<svg height="${h}" viewBox="${wd.box.join(" ")}">${wd.parts.map(d => `<path fill="${fill}" d="${d}"/>`).join("")}</svg>`;
// the icon at any size: a dark green stone lit from below by gold
export const icon = (z, r = .235, k = .575) => `<div style="width:${z}px;height:${z}px;border-radius:${z * r}px;position:relative;overflow:hidden;display:grid;place-items:center;background:
  radial-gradient(120% 62% at 50% 112%, #FFF1CC 0%, #EFC777 16%, rgb(190 137 52 / .82) 34%, rgb(84 74 34 / .55) 58%, transparent 82%), linear-gradient(#0B1510, #0A130E 45%, #14241A);
  box-shadow: inset 0 ${z * .004}px ${z * .006}px rgb(255 246 220 / .35), inset ${z * .02}px 0 ${z * .07}px ${-z * .012}px rgb(240 204 130 / .8), inset ${-z * .02}px 0 ${z * .07}px ${-z * .012}px rgb(240 204 130 / .8), inset 0 ${-z * .014}px ${z * .05}px rgb(255 240 205 / .85)">
  <div style="display:grid;filter:drop-shadow(0 ${z * .012}px ${z * .03}px rgb(6 10 7 / .55))">${mark(z * k)}</div></div>`;
const page = b => `<!doctype html><meta charset=utf-8><style>*{box-sizing:border-box}body{margin:0}</style>${b}`;
fs.writeFileSync("icon.html", page(icon(1024))); fs.writeFileSync("icon-square.html", page(icon(1024, 0, .52))); // the square one for the phone's own mask; photograph both at 1024 × 1024
