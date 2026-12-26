// The opening screen (js/splash.js): node tests/splash-ui.test.mjs   (Chrome; ports 8951 / 9551)
// It stands there from the first paint, draws the shop's own mark, waits for the page, leaves by itself or at a press, and never
// stays in the way when something goes wrong.
import fs from "node:fs";
import { open, check, sleep, root } from "./harness.mjs";
const X = await open({ port: 8951 }), { win, errors, blocked, outside, end } = X, GONE = "!document.getElementById('splash')&&!document.documentElement.classList.contains('sp')";
try {
  const html = fs.readFileSync(root + "/index.html", "utf8"), logo = fs.readFileSync(root + "/js/logo.js", "utf8"), d = [...html.slice(html.indexOf('id="splash"')).matchAll(/ d="([^"]+)"/g)].map(m => m[1]);
  check("it draws the shop's own mark and word, the same as js/logo.js", logo.includes(`MARK = "${d.slice(0, 3).join("")}"`) && logo.includes(`WORD = "${d[3]}"`));
  // the page itself notes what it sees, at the first moment the sign-in card is there: a busy computer may let the test in too late
  const NOTE = `;{const i=setInterval(()=>{const s=document.getElementById('splash'),p=document.querySelector('.gate > .card');if(!s||!p)return;clearInterval(i);const r=s.getBoundingClientRect(),t=performance.now();window.__sp=[r.width===innerWidth&&r.height===innerHeight,document.elementFromPoint(innerWidth/2,innerHeight/2)?.closest('#splash')===s,getComputedStyle(p).animationPlayState];
    const j=setInterval(()=>{if(s.isConnected)return;clearInterval(j);window.__spT=performance.now()-t},16)},16)}`;
  const A = await win("", { show: true, before: NOTE }), s = await A("return window.__sp");
  check("it covers the page, and the page behind waits with its entrance", s && s[0] && s[1] && /paused/.test(s[2]), JSON.stringify(s));
  check("it leaves by itself", await A.ready(GONE + "&&!!window.__spT", 9000)); const took = await A("return window.__spT"); check("…in less than five seconds", took < 5000, took);
  await sleep(300); check("…and the page behind has arrived", await A("const p=document.querySelector('.gate > .card');return getComputedStyle(p).opacity==='1'&&document.elementFromPoint(innerWidth/2,innerHeight/2)?.closest('#splash')==null"));
  await A.close(); const B = await win("", { show: true, before: NOTE + ";{const i=setInterval(()=>{if(!window.__sp)return;clearInterval(i);document.getElementById('splash').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))},16)}" }); await B.ready("!!window.__spT", 9000); const cut = await B("return window.__spT"); check("a press goes straight in", cut < took - 900, cut + " / " + took);
  await B.close(); const C = await win("", { show: true, before: ";{const o=window.setTimeout;window.setTimeout=(f,ms,...a)=>o(f,ms===12000?50:ms,...a)}" }); check("when the time is up it lets go without the app's help", await C("return performance.now()") < 2000 ? await C.ready(GONE, 400) : await C.ready(GONE, 1));
  check("the content rules blocked nothing", blocked.length === 0, blocked.join(" | ").slice(0, 300)); check("nothing went to the internet", outside.length === 0, outside.join()); check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("the run finished", false, e.stack); }
end();
