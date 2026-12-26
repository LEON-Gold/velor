// how pages, panes and dialogs move (2.0.0, owner 2026-12-25: «نرم باشه … تو دسته‌بندی لوکس»). The rules: a figure never counts through
// wrong amounts, nothing waits for a movement to end before it can be used, and a PC set to «کاهش حرکت» sees none of it.
const calm = matchMedia("(prefers-reduced-motion: reduce)"), wideQ = matchMedia("(min-width: 1180px)"), midQ = matchMedia("(min-width: 900px)");
const EASE = "cubic-bezier(.22,1,.3,1)", $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = () => calm.matches || document.hidden || !document.body.animate;

/** where the last press was, while the page is still answering it */
let press = null, pressT = -1e9;
addEventListener("click", e => { press = e.target; pressT = performance.now(); }, true);
export const pressedIn = e => performance.now() - pressT < 400 && press instanceof Node && e.contains(press);

/** one page dissolves into the next (css/velvet.css): the menu is lifted out and stands still, and the new page is whole from its
    first frame, so nothing goes dark on the way. `turning` is true while the new page is being built */
export let turning = false;
/** a PC that shows fewer than 24 pictures a second while pages change, twice in a row, would only jerk: from then on, until the program is
    opened again, a page dissolves without its panes settling (1), and if that is too much as well it is simply there (2) */
let less = 0, slow = 0;
const pace = async t => { try { await t.ready; } catch { return; } let n = 0, on = true; const t0 = performance.now(), tick = () => { n++; if (on) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  try { await t.finished; } catch {} on = false; const s = (performance.now() - t0) / 1000; if (document.hidden || s < .2) return;
  slow = n / s < 24 ? slow + 1 : 0; if (slow > 1) { slow = 0; less++; document.documentElement.classList.add("lite"); } };
export function turn(paint) {
  if (less > 1 || !document.startViewTransition || still() || $("dialog[open]") || document.body.classList.contains("printing") || /^#\/print/.test(location.hash)) return paint();
  const t = document.startViewTransition(() => { turning = true; try { paint(); } finally { turning = false; } }); t.updateCallbackDone.catch(reportError); t.ready.catch(() => {}); t.finished.catch(() => {}); pace(t);
}
/** light or dark spreads from the button that was pressed */
export function turnTheme(set, from) {
  if (!document.startViewTransition || still()) return set();
  const b = from?.getBoundingClientRect(), x = b ? b.left + b.width / 2 : innerWidth / 2, y = b ? b.top + b.height / 2 : 0, R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)), root = document.documentElement;
  root.classList.add("vt-theme"); const t = document.startViewTransition(set), end = () => root.classList.remove("vt-theme");
  t.ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] }, { duration: 700, easing: "cubic-bezier(.5,0,.15,1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
  t.finished.then(end, end);
}

/** the panes of a new page arrive one after another, and the first rows of a list after their pane */
export function arrive() {
  if (still()) return; let k = 0;
  const up = e => { e.style.setProperty("--i", Math.min(k++, 9)); e.classList.add("rise"); $$(":scope > .list > .row, :scope > .row", e).slice(0, 12).forEach((r, n) => { r.style.setProperty("--n", n); r.classList.add("rowin"); }); };
  const low = innerHeight + 40, L = []; // what stands below the window is not moved: nobody would see it, and a weak PC would still have to draw it
  const into = e => e.matches(".cols, .deck, .grid-cards, .mkgrid, .stack, form.stack, .inv-form") ? [...e.children].forEach(into) : k < 24 && L.push(e);
  $$(".body > *").forEach(into); L.filter(e => e.getBoundingClientRect().top < low).slice(0, 24).forEach(up);
}

/** where the lit item of the menu and of each row of tabs was before a repaint, so that the light slides to the new one */
export function keepPlace() {
  const nav = $(".snav"), at = e => e && { x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight };
  return { top: nav ? nav.scrollTop : 0, nav: at($(".snav a.on")), seg: Object.fromEntries($$("#main .seg").map(s => [segKey(s), at($(".on", s))])) };
}
const segKey = s => { const b = $("button", s); return b ? (b.dataset.act || b.id || s.id || "") + (b.dataset.fe || "") + $$("button", s).length : ""; };
// while its group is still opening the light only comes up in its new place
const slide = (e, a) => { if (!e || !a) return; if (e.closest(".sg.mv")) return void e.animate({ opacity: [0, 0, 1] }, { duration: 420, pseudoElement: "::before" });
  const b = { x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth }; if (!b.w || (Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.w - b.w) < 1)) return;
  e.animate({ transform: [`translate(${a.x + a.w / 2 - b.x - b.w / 2}px, ${a.y - b.y}px) scaleX(${a.w / b.w})`, "none"] }, { duration: 460, easing: EASE, pseudoElement: "::before" }); };
export function takePlace(was) {
  const nav = $(".snav"), on = nav && $("a.on", nav);
  if (nav && midQ.matches) { nav.scrollTop = was.top; const lo = on ? on.offsetTop - nav.clientHeight + on.offsetHeight + 12 : 0; if (nav.scrollTop < lo) nav.scrollTop = lo; }
  if (still()) return; if (midQ.matches) slide(on, was.nav);
  for (const s of $$("#main .seg")) slide($(".on", s), was.seg[segKey(s)]);
}

/** a group of the menu opens or folds; it clips only while it moves, so that the light can slide from one group into another */
export function fold(g, shut, soft) {
  g.classList.toggle("shut", shut); if (!soft || still()) return;
  g.classList.add("mv"); clearTimeout(g.mvT); g.mvT = setTimeout(() => g.classList.remove("mv"), 420);
}

/** the pictures of the other pages are fetched and unpacked while nobody waits, so that no page change has to */
const warm = {};
export function ready() {
  const k = document.documentElement.dataset.theme === "light" ? "-light" : ""; if (warm[k] || !midQ.matches) return;
  warm[k] = []; const L = ["stage", ...["chain", "rings", "goods", "bars", "coins", "scale", "key"].map(n => "gold-" + n)], go = window.requestIdleCallback || (f => setTimeout(f, 60));
  const next = () => { const n = L.shift(); if (!n) return; const i = new Image(); i.src = `css/${n}${k}.webp`; warm[k].push(i); i.decode().catch(() => {}).then(() => go(next)); }; go(next);
}

/** the pendant of the big picture turns a little on its chain (css/sway-*.webm, laid exactly over the still); one element for the
    life of the page, so a repaint does not start it again. Phones, PCs that cannot play it and «کاهش حرکت» keep the still */
let film = null, tired = false;
/** a PC that loses a third of the film's pictures only makes it stutter: there the still, which is the same picture, stays */
const tire = () => { const q = film?.isConnected && !film.paused && film.getVideoPlaybackQuality?.(); if (q && q.totalVideoFrames > 48 && q.droppedVideoFrames > q.totalVideoFrames / 3) { tired = true; film.classList.remove("on"); film.pause(); } };
export function sway() {
  const home = $(".page:has(.deck)"), host = home || ($(".gate") && $("#main"));
  if (!host || tired || calm.matches || !(home ? wideQ : midQ).matches) { if (film) { film.pause(); film.away = true; } return; }
  const src = `css/sway-${home && document.documentElement.dataset.theme === "light" ? "light" : "dark"}.webm`;
  if (!film) {
    film = Object.assign(document.createElement("video"), { className: "sway", muted: true, loop: true, playsInline: true, tabIndex: -1 }); film.setAttribute("aria-hidden", "true");
    film.addEventListener("playing", () => { film.classList.add("on"); clearTimeout(film.look); film.look = setTimeout(tire, 6000); });
  }
  if (film.dataset.src !== src) { film.classList.remove("on"); film.dataset.src = src; film.src = src; }
  if (film.away) { film.away = false; film.currentTime = 0; } // back on the page: it starts from the still picture under it
  host.prepend(film); film.play().catch(() => {});
}
document.addEventListener("visibilitychange", () => { if (film?.isConnected) document.hidden ? film.pause() : tired || film.play().catch(() => {}); });

/** the panes of the home page and of the first page show a piece of a picture that is out of focus already (css/stage-soft*.webp): where
    each one stands on it. offsetLeft and offsetTop, because a pane that is still arriving is not in its place yet */
const at = e => { let x = 0, y = 0; for (; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };
let seen = null; const size = new ResizeObserver(() => cut());
export function cut() {
  const deck = wideQ.matches && $(".deck"), host = deck || (midQ.matches && $(".gate")); if (!host) return; const bar = (innerWidth - document.documentElement.clientWidth) / 2;
  $$(deck ? ".deck .card, .deck .stg-c, .warnc, .side" : ".gate .card").map(e => [e, ...at(e)]).forEach(([e, x, y]) => { e.style.setProperty("--gx", x + bar + "px"); e.style.setProperty("--gy", y + (deck && e.matches(".side") ? scrollY : 0) + "px"); });
  if (seen !== host) { size.disconnect(); size.observe(seen = host); size.observe(document.documentElement); }
}
let roll = 0; // the menu stands still while the page behind it moves
addEventListener("scroll", () => { if (!roll && wideQ.matches && $(".deck")) roll = requestAnimationFrame(() => { roll = 0; const s = $(".side"); if (s) s.style.setProperty("--gy", s.offsetTop + scrollY + "px"); }); }, { passive: true });

/** a dialog leaves in its own time (its way out is in css/velvet.css) and only then goes out of the page */
export const gone = d => still() ? d.remove() : setTimeout(() => d.remove(), 320);

/** the still life leans a little after the pointer */
let lean = 0;
addEventListener("pointermove", e => {
  if (lean || e.pointerType === "touch" || calm.matches || !midQ.matches) return;
  lean = requestAnimationFrame(() => { lean = 0; const s = $(".scene"); if (!s) return;
    s.style.setProperty("--dx", ((e.clientX / innerWidth - .5) * -14).toFixed(1) + "px"); s.style.setProperty("--dy", ((e.clientY / innerHeight - .5) * -8).toFixed(1) + "px"); });
}, { passive: true });
