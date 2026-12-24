// When a backup is made by itself (owner 2026-12-25: «در ساعاتی که مغازه تعیین می‌کند… می‌تواند هر ۵ ساعت باشد»).
// The shop chooses one of: every so many hours, at fixed hours of the day, or off. Only times are decided here; app.js does
// the writing. A backup whose hour came while the program was closed is made as soon as it is opened again.
export const EVERY = [1, 2, 3, 5, 8, 12, 24];
export const PLAN0 = { mode: "every", every: 5, at: ["14:00", "21:00"] };
const HM = /^([01]\d|2[0-3]):([0-5]\d)$/, H = 3600e3;
export const hmOk = x => HM.test(x);
/** the saved choice, with anything missing or odd replaced by the default */
export function plan(rec) {
  const r = rec || {}, at = [...new Set((Array.isArray(r.at) ? r.at : PLAN0.at).filter(hmOk))].sort();
  const mode = ["every", "at", "off"].includes(r.mode) ? r.mode : PLAN0.mode;
  return { mode: mode === "at" && !at.length ? "every" : mode, every: EVERY.includes(+r.every) ? +r.every : PLAN0.every, at };
}
const slot = (now, hm, dayOff) => { const d = new Date(now), [h, m] = hm.split(":"); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + dayOff, +h, +m).getTime(); };
const slots = (at, now) => [-1, 0, 1].flatMap(o => at.map(x => slot(now, x, o))).sort((a, b) => a - b);
/** is a backup due? `last` = when the last planned one was done (0 = never) */
export function due(P, last, now) {
  if (P.mode === "off") return false;
  if (!last || last > now + 60e3) return true; // never yet, or the PC's clock was put back
  if (P.mode === "every") return now - last >= P.every * H;
  return last < slots(P.at, now).filter(t => t <= now).pop();
}
/** when the next one comes (ms); 0 = off */
export function next(P, last, now) {
  if (P.mode === "off") return 0;
  if (due(P, last, now)) return now;
  return P.mode === "every" ? last + P.every * H : slots(P.at, now).find(t => t > now);
}
