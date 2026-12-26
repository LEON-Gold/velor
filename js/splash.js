// The opening screen (owner, 2026-12-25). A line of gold draws the shop's mark, the metal fills it, the name appears; then the mark
// flies to the pendant of the page behind it and becomes that pendant (css/mark-gold.webp is the same pendant, in the same light and
// from the same place: design/stage.py --mark). The drawing is in index.html, so it stands there before any script has come; the
// movement is at the end of css/velvet.css. A click or a key goes straight in, and «کاهش حرکت» sees no show at all.
const $ = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms)), calm = matchMedia("(prefers-reduced-motion: reduce)");

/** the square of the pendant on the page that is open, if it shows one */
function pendant() {
  const film = $(".sway"); if (film?.isConnected && film.offsetWidth) return film.getBoundingClientRect();
  const b = $(".gate > .brand"); if (!b || !matchMedia("(max-width: 899px)").matches) return null;
  let y = -scrollY; for (let e = b; e; e = e.offsetParent) y += e.offsetTop; // where it will stand, not where its entrance begins
  return { left: innerWidth / 2 - 95, top: y - 32, width: 190 }; // .gate .brand::before: a picture 760 wide, 74 up
}

let done = false;
/** leaves as soon as the page behind is ready and the mark has been seen */
export async function open() {
  const s = $("#splash"), root = document.documentElement; if (!s || done) return; done = true;
  let skip; const press = new Promise(r => { skip = () => r(true); }), on = ["pointerdown", "keydown"]; on.forEach(k => addEventListener(k, skip, true));
  const show = calm.matches ? [] : s.getAnimations({ subtree: true }).map(a => a.finished), fast = await Promise.race([press, Promise.all(show).then(() => false, () => false), wait(6000)]) || !show.length;
  on.forEach(k => removeEventListener(k, skip, true)); if (!s.isConnected) return; // js/theme.js has already let go
  const sq = $("#splash .sp-sq"), to = fast ? null : pendant(), at = sq.getBoundingClientRect(); s.classList.add(fast ? "cut" : "go"); root.classList.remove("sp");
  if (to) sq.animate({ transform: ["none", `translate(${to.left + to.width / 2 - at.left - at.width / 2}px, ${to.top + to.width / 2 - at.top - at.width / 2}px) scale(${to.width / at.width})`] }, { duration: 1000, easing: "cubic-bezier(.65,0,.12,1)", fill: "forwards" });
  else if (!fast) sq.animate({ transform: ["none", "scale(1.12)"], opacity: [1, 0] }, { duration: 700, easing: "ease-in-out", fill: "forwards" });
  await wait(fast ? 260 : 1500); s.remove();
}
