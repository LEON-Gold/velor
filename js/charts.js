// the small charts of the home page, as plain SVG / HTML strings; colours and sizes come from css/velvet.css
const f1 = x => (Math.round(x * 10) / 10).toString();
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** one bar a day; `hi` is the day drawn strong (today), `tips` the exact figure shown on pointing at or tabbing to a bar */
export function bars(vals, labels = [], hi = vals.length - 1, label = "", tips = []) {
  const mx = Math.max(...vals, 0) || 1;
  return `<div class="gbars" role="group" aria-label="${esc(label)}">${vals.map((v, i) => `<div class="gb${i === hi ? " hi" : ""}${v > 0 ? "" : " z"}" tabindex="0" role="img" aria-label="${esc(tips[i] || "")}" data-t="${esc(tips[i] || "")}" style="--k:${i};--h:${v > 0 ? Math.max(3, Math.round(v / mx * 100)) : 0}%"><i></i><span>${labels[i] || ""}</span></div>`).join("")}</div>`;
}

/** a thin line of plain numbers over a fading fill, with a lit point on the last one (its height is `--y`, in px of an h-high box) */
export function line(vals, w = 120, h = 34) {
  if (!vals || vals.length < 2) return "";
  const lo = Math.min(...vals), hi = Math.max(...vals), X = i => i / (vals.length - 1) * w, Y = v => hi === lo ? h / 2 : h - 4 - (v - lo) / (hi - lo) * (h - 10);
  const d = vals.map((v, i) => (i ? "L" : "M") + f1(X(i)) + " " + f1(Y(v))).join("");
  return `<svg class="gspark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="gsa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-opacity=".42"/><stop offset="1" stop-opacity="0"/></linearGradient></defs><path class="ar" d="${d}L${w} ${h}L0 ${h}Z"/><path class="ln" d="${d}"/></svg><i style="--y:${f1(Y(vals[vals.length - 1]))}px"></i>`;
}

/** parts of a whole as arcs inside one another, largest outside: `parts` = [{ t, v }] with v from 0 to 1; the same figures stand beside it as text */
export function arcs(parts, total, unit, fmt) {
  const R = [56, 44, 32], C = r => 2 * Math.PI * r;
  return `<div class="arcs"><figure><svg viewBox="0 0 124 124" aria-hidden="true"><g transform="rotate(-90 62 62)">${parts.map((p, i) => `<circle class="bg" cx="62" cy="62" r="${R[i]}"/><circle class="c${i}" cx="62" cy="62" r="${R[i]}" stroke-dasharray="${f1(Math.max(.02, p.v) * C(R[i]))} ${f1(C(R[i]))}"/>`).join("")}</g></svg><span>${total}<small>${esc(unit)}</small></span></figure>
    <ul>${parts.map(p => `<li><i></i><span>${esc(p.t)}</span><b>${fmt(p.v)}</b></li>`).join("")}</ul></div>`;
}

/** one number inside a ring of light; the dots around it only frame it, they carry no figure */
export function lens(value, label) {
  let d = ""; for (let k = 0; k < 4; k++) { const r = 56 + k * 8, n = 44 + k * 6; for (let i = 0; i < n; i++) { const a = (i + (k % 2) / 2) / n * 2 * Math.PI; d += `<circle cx="${f1(84 + r * Math.cos(a))}" cy="${f1(84 + r * Math.sin(a))}" r="${(1.25 - k * .24).toFixed(2)}"/>`; } }
  return `<div class="lens"><svg viewBox="0 0 168 168" aria-hidden="true">${d}</svg><b>${value}</b><small>${esc(label)}</small></div>`;
}
