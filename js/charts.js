// the two small charts of the home page, as plain SVG / HTML strings; colours and sizes come from css/velvet.css
const f1 = x => (Math.round(x * 10) / 10).toString();
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** one bar a day; `hi` is the day drawn strong (today), `tips` the exact figure shown on pointing at or tabbing to a bar */
export function bars(vals, labels = [], hi = vals.length - 1, label = "", tips = []) {
  const mx = Math.max(...vals, 0) || 1;
  return `<div class="gbars" role="group" aria-label="${esc(label)}">${vals.map((v, i) => `<div class="gb${i === hi ? " hi" : ""}${v > 0 ? "" : " z"}" tabindex="0" role="img" aria-label="${esc(tips[i] || "")}" data-t="${esc(tips[i] || "")}" style="--h:${v > 0 ? Math.max(3, Math.round(v / mx * 100)) : 0}%"><i></i><span>${labels[i] || ""}</span></div>`).join("")}</div>`;
}

/** a thin line of plain numbers with a dot on the last one */
export function line(vals, w = 120, h = 34) {
  if (!vals || vals.length < 2) return "";
  const lo = Math.min(...vals), hi = Math.max(...vals), X = i => i / (vals.length - 1) * w, Y = v => hi === lo ? h / 2 : h - 3 - (v - lo) / (hi - lo) * (h - 6);
  const d = vals.map((v, i) => (i ? "L" : "M") + f1(X(i)) + " " + f1(Y(v))).join("");
  return `<svg class="gspark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path class="ln" d="${d}"/></svg>`;
}
