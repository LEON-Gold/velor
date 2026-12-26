// css/stage-soft.webp and css/stage-soft-light.webp: the picture of the home page already out of focus. The panes of glass show a piece of
// it (js/motion.js cut) instead of blurring the page behind them again at every frame.   node design/soft.mjs   (Chrome; from the repo)
import { readFileSync, writeFileSync } from "node:fs"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright-core");
const b = await chromium.launch({ channel: "chrome" }), p = await b.newPage();
for (const t of ["", "-light"]) {
  const u = await p.evaluate(async src => {
    const i = new Image(); i.src = src; await i.decode(); const W = 1920, H = 1200, P = 80, sheet = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };
    const [c, x] = sheet(W + 2 * P, H + 2 * P); // the edges go on outwards, or the blur would darken them
    x.drawImage(i, 0, 0, W, 1, P, 0, W, P); x.drawImage(i, 0, H - 1, W, 1, P, H + P, W, P); x.drawImage(i, P, P, W, H);
    x.drawImage(c, P, 0, 1, H + 2 * P, 0, 0, P, H + 2 * P); x.drawImage(c, P + W - 1, 0, 1, H + 2 * P, P + W, 0, P, H + 2 * P);
    const [s, y] = sheet(c.width, c.height); y.filter = "blur(25px)"; y.drawImage(c, 0, 0);
    const [o, z] = sheet(480, 300); z.imageSmoothingQuality = "high"; z.drawImage(s, P, P, W, H, 0, 0, 480, 300); return o.toDataURL("image/webp", .94);
  }, "data:image/webp;base64," + readFileSync(`css/stage${t}.webp`, "base64"));
  const f = Buffer.from(u.split(",")[1], "base64"); writeFileSync(`css/stage-soft${t}.webp`, f); console.log(`css/stage-soft${t}.webp`, f.length);
}
await b.close();
