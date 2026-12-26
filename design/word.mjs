// «ولور» drawn from the mark's own parts: the ring, the tail, a stem. Baseline y=0, the ring's radius is R
const D = Math.PI / 180, f = n => +n.toFixed(2);
export function word({ R = 60, hole = 26, ox = -7, oy = -4, st = 35, asc = 214, ro = 118, ri = 88, tipA = 108, gapW = 40, gapR = 34 } = {}) {
  const ring = (x, y) => `M${f(x - R)} ${f(y)}a${R} ${R} 0 1 1 ${2 * R} 0a${R} ${R} 0 1 1 ${-2 * R} 0z`, hol = (x, y) => `M${f(x + ox - hole)} ${f(y + oy)}a${hole} ${hole} 0 1 0 ${2 * hole} 0a${hole} ${hole} 0 1 0 ${-2 * hole} 0z`;
  // the tail: outer circle leaves the ring's right side upright and sweeps left; the inner one meets it in the tip
  const tail = (x, y, top) => { const cx = x + R - ro, tip = [cx + ro * Math.cos(tipA * D), y + ro * Math.sin(tipA * D)], a = [x + R - st, y + (top ?? 6)];
    return `M${f(x + R)} ${f(y)}A${ro} ${ro} 0 0 1 ${f(tip[0])} ${f(tip[1])}A${ri + 22} ${ri + 22} 0 0 0 ${f(a[0])} ${f(a[1])}`; };
  const P = [], y = -R; let x = 0; // right to left; x is the right edge of the next letter
  const vav = (xr) => { const cx = xr - R; P.push(ring(cx, y) + hol(cx, y)); P.push(tail(cx, y, 30) + `L${f(cx + 6)} ${f(y + 40)}L${f(cx + R)} ${f(y)}z`); return cx - R; };
  x = vav(0) - gapW;
  // lam: a stem with a slanted head, turning into the joint that enters the ring's foot
  const s = x, j = s - st; P.push(`M${f(s)} ${f(-asc)}L${f(s)} ${f(-46)}A46 46 0 0 1 ${f(s - 46)} 0L${f(s - 100)} 0L${f(s - 100)} ${f(-st * .9)}L${f(j - 14)} ${f(-st * .9)}A14 14 0 0 0 ${f(j)} ${f(-st * .9 - 14)}L${f(j)} ${f(-asc + 16)}z`);
  x = vav(j - 8) - gapR + 14;
  // re: the tail alone, with the stem's slanted head
  const rx = x; P.push(`M${f(rx)} ${f(y - 22)}L${f(rx)} ${f(y)}A${ro} ${ro} 0 0 1 ${f(rx - ro + ro * Math.cos(tipA * D))} ${f(y + ro * Math.sin(tipA * D))}A${ri + 22} ${ri + 22} 0 0 0 ${f(rx - st)} ${f(y + 6)}L${f(rx - st)} ${f(y - 8)}z`);
  const x0 = rx - ro + ro * Math.cos(tipA * D) - 4; return { parts: P, box: [f(x0), -asc - 4, f(-x0 + 4), f(asc + (-R + ro) + 10)] }; }
