// the mark: «و» folded inside a coin. Every edge is a circle; three of them touch in one point T
const D = Math.PI / 180, f = n => +n.toFixed(2);
export function meet([a, b, r], [c, d, s]) { const dx = c - a, dy = d - b, q = Math.hypot(dx, dy), t = (r * r - s * s + q * q) / (2 * q), h = Math.sqrt(Math.max(0, r * r - t * t)), mx = a + t * dx / q, my = b + t * dy / q; return [[mx + h * dy / q, my - h * dx / q], [mx - h * dy / q, my + h * dx / q]]; }
const three = ([x1, y1], [x2, y2], [x3, y3]) => { const d = 2 * (x1 * (y2 - y3) + x2 * (y3 - y1) + x3 * (y1 - y2)), a = x1 * x1 + y1 * y1, b = x2 * x2 + y2 * y2, c = x3 * x3 + y3 * y3, x = (a * (y2 - y3) + b * (y3 - y1) + c * (y1 - y2)) / d, y = (a * (x3 - x2) + b * (x1 - x3) + c * (x2 - x1)) / d; return [x, y, Math.hypot(x1 - x, y1 - y)]; };
export function build({ R = 130, th = -48, r1 = 88, r2 = 101, hole = 43, push = 7, apex = 78, tip = 166, sag = 34, gap = 13 } = {}) {
  const u = [Math.cos(th * D), Math.sin(th * D)], T = [R * u[0], R * u[1]], c = r => [(R - r) * u[0], (R - r) * u[1], r], O = [0, 0, R], C1 = c(r1), C2 = c(r2);
  const A = [C1[0] + r1 * Math.cos(apex * D), C1[1] + r1 * Math.sin(apex * D)], P1 = [R * Math.cos(tip * D), R * Math.sin(tip * D)];
  const mx = (A[0] + P1[0]) / 2, my = (A[1] + P1[1]) / 2, L = Math.hypot(P1[0] - A[0], P1[1] - A[1]), n = [(P1[1] - A[1]) / L, -(P1[0] - A[0]) / L], M = [mx + n[0] * sag * (n[1] > 0 ? 1 : -1), my + n[1] * sag * (n[1] > 0 ? 1 : -1)];
  const K = three(A, M, P1), K2 = [K[0], K[1], K[2] - gap], left = (a, b) => a[0] < b[0] ? a : b;
  const P2 = left(...meet(O, K2)), qs = meet(C2, K2), Q = qs[0][1] > qs[1][1] ? qs[0] : qs[1], H = [C1[0] - push * u[0], C1[1] - push * u[1], hole];
  const p = a => `${f(a[0])} ${f(a[1])}`, vav = `M${p(T)}A${R} ${R} 0 1 1 ${p(P1)}A${f(K[2])} ${f(K[2])} 0 0 0 ${p(A)}A${r1} ${r1} 0 1 1 ${p(T)}z`,
    ring = `M${f(H[0] - hole)} ${f(H[1])}a${hole} ${hole} 0 1 0 ${2 * hole} 0a${hole} ${hole} 0 1 0 ${-2 * hole} 0z`, fold = `M${p(T)}A${R} ${R} 0 0 0 ${p(P2)}A${f(K2[2])} ${f(K2[2])} 0 0 0 ${p(Q)}A${r2} ${r2} 0 ${Math.abs(1) && 1} 1 ${p(T)}z`;
  return { vav: vav + ring, fold, circles: [O, C1, C2, H, K, K2], T, A, P1, P2, Q }; }
