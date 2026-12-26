# the still lifes behind the pages (gold on dark green velvet, in the light of stage.py). All geometry is made here.
#   python still.py <chain|rings|goods|bars|coins|scale|key> <out.png> <width> <height> <samples> [light|dark]     (needs the bpy package, Blender 5.3)
import bpy, sys, math, json, random, re, os
import numpy as np
from mathutils import Vector, Matrix, Euler, noise
WHAT, out, W, H, SPP = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]); LIGHT = len(sys.argv) > 6 and sys.argv[6] == "light"
here = os.path.dirname(os.path.abspath(__file__)); random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection
def obj(name, data, M=None):
    o = bpy.data.objects.new(name, data); col.objects.link(o)
    if M is not None: o.matrix_world = M
    return o
def mat(name, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    for k, v in kw.items(): b.inputs[k.replace("_", " ")].default_value = v
    return m
gold = mat("gold", Base_Color=(0.96, 0.57, 0.17, 1), Metallic=1.0, Roughness=0.16)
satin = mat("satin", Base_Color=(0.95, 0.58, 0.19, 1), Metallic=1.0, Roughness=0.3)
gem = mat("gem", Base_Color=(.86, .94, 1, 1), Roughness=.02, Metallic=.92, Emission_Color=(.55, .80, 1, 1), Emission_Strength=.05) # the facets catch the lights; true glass shows only the dark room
velvet = mat("velvet", Base_Color=(0.66, 0.57, 0.43, 1) if LIGHT else (0.006, 0.021, 0.013, 1), Roughness=.95, Sheen_Weight=1.0 if LIGHT else .22, Sheen_Roughness=.32, Sheen_Tint=(1, .97, .9, 1) if LIGHT else (.30, .56, .40, 1), Specular_IOR_Level=.1)
cloth = mat("cloth", Base_Color=(0.50, 0.62, 0.51, 1) if LIGHT else (0.005, 0.018, 0.011, 1), Roughness=.95, Sheen_Weight=.6, Sheen_Roughness=.4, Sheen_Tint=(1, 1, .96, 1) if LIGHT else (.24, .48, .34, 1), Specular_IOR_Level=.05)

# ---------- shapes ----------
def mesh(name, v, f, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v], [], [tuple(q) for q in f]); me.materials.append(m); me.polygons.foreach_set("use_smooth", [smooth] * len(me.polygons)); return me
def torus(R, prof, A=200, sx=1.0): # prof: closed list of (radial offset, height)
    v, f = [], []; B = len(prof)
    for i in range(A):
        t = 2 * math.pi * i / A
        for a, h in prof: v.append(((R + a) * math.cos(t) * sx, (R + a) * math.sin(t), h))
    for i in range(A):
        for j in range(B): f.append((i * B + j, ((i + 1) % A) * B + j, ((i + 1) % A) * B + (j + 1) % B, i * B + (j + 1) % B))
    return mesh("torus", v, f, gold)
def oval(a, b, n=20, e=2.0):
    k = lambda u: math.copysign(abs(u) ** (2 / e), u); return [(a * k(math.cos(2 * math.pi * j / n)), b * k(math.sin(2 * math.pi * j / n))) for j in range(n)]
def lathe(prof, m, A=160): # prof: list of (radius, height), from the top's middle to the bottom's
    v, f = [], []; B = len(prof)
    for i in range(A):
        t = 2 * math.pi * i / A
        for r, h in prof: v.append((r * math.cos(t), r * math.sin(t), h))
    for i in range(A):
        for j in range(B - 1): f.append((i * B + j, i * B + j + 1, ((i + 1) % A) * B + j + 1, ((i + 1) % A) * B + j))
    return mesh("lathe", v, f, m)
def rod(p, q, r, m=gold):
    p, q = Vector(p), Vector(q); d = q - p; M = d.to_track_quat("Z", "Y").to_matrix().to_4x4(); M.translation = p; return obj("rod", lathe([(0, d.length), (r, d.length), (r, 0), (0, 0)], m, 32), M)
def outline(d):
    t = re.findall(r"[MAaz]|-?\d+(?:\.\d+)?", d); i = 0; cur = None; loops = []; pts = []
    def arc(p, r, large, sweep, q):
        dx, dy = q[0] - p[0], q[1] - p[1]; L = math.hypot(dx, dy); h = math.sqrt(max(0, r * r - L * L / 4)); s = 1 if (large != sweep) else -1; cx, cy = (p[0] + q[0]) / 2 - s * h * dy / L, (p[1] + q[1]) / 2 + s * h * dx / L
        a0, a1 = math.atan2(p[1] - cy, p[0] - cx), math.atan2(q[1] - cy, q[0] - cx)
        if sweep and a1 < a0: a1 += 2 * math.pi
        if not sweep and a1 > a0: a1 -= 2 * math.pi
        n = max(6, int(abs(a1 - a0) * 30)); return [(cx + r * math.cos(a0 + (a1 - a0) * k / n), cy + r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(1, n + 1)]
    while i < len(t):
        c = t[i]
        if c == "M": cur = (float(t[i+1]), float(t[i+2])); pts = [cur]; i += 3
        elif c in "Aa": v = list(map(float, t[i+1:i+8])); q = (v[5], v[6]) if c == "A" else (cur[0] + v[5], cur[1] + v[6]); pts += arc(cur, v[0], int(v[3]), int(v[4]), q); cur = q; i += 8
        else: loops.append(pts[:-1]); i += 1
    return loops
def mark(base, edge, dome, m=gold, G=520): # the shop's mark, 1 unit across, rising from z = 0
    mk = json.load(open(os.path.join(here, "mark.json"))); ax = np.linspace(-134, 134, G); X, Y = np.meshgrid(ax, ax); D2 = np.full(X.shape, 1e9, np.float32); IN = np.zeros(X.shape, bool)
    for P in [np.array(L) for n in ("vav", "fold") for L in outline(mk[n])]:
        for (x0, y0), (x1, y1) in zip(P, np.roll(P, -1, axis=0)):
            dx, dy = x1 - x0, y1 - y0; L2 = dx * dx + dy * dy
            if L2 < 1e-9: continue
            t = np.clip(((X - x0) * dx + (Y - y0) * dy) / L2, 0, 1); np.minimum(D2, (X - x0 - t * dx) ** 2 + (Y - y0 - t * dy) ** 2, out=D2)
            if y0 != y1: IN ^= ((y0 > Y) != (y1 > Y)) & (X < dx * (Y - y0) / dy + x0)
    D = np.sqrt(D2) * np.where(IN, 1, -1); u = np.clip(D / 5.5, 0, 1); q = np.clip(D / 34, 0, 1); Z = base + edge * np.sqrt(1 - (1 - u) ** 2) + dome * (1 - (1 - q) ** 2); Z[D <= 0] = 0
    near = D > -1; idx = -np.ones(X.shape, int); idx[near] = np.arange(near.sum()); v = np.stack([X[near], -Y[near], Z[near]], 1) / 260; a, b, c, d = idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]; ok = (a >= 0) & (b >= 0) & (c >= 0) & (d >= 0)
    return mesh("mark", v.tolist(), np.stack([a[ok], d[ok], c[ok], b[ok]], 1).tolist(), m)
def M(loc, rot=(0, 0, 0), s=1.0): return Matrix.Translation(loc) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Scale(s, 4)
def bar(L, B, T): # an ingot: narrower on top, round edges
    v = []; n = 7; r = .045
    me = bpy.data.meshes.new("bar"); k = .84; P = [(-L/2, -B/2, 0), (L/2, -B/2, 0), (L/2, B/2, 0), (-L/2, B/2, 0), (-L/2*(1-.14*B/L), -B/2*k, T), (L/2*(1-.14*B/L), -B/2*k, T), (L/2*(1-.14*B/L), B/2*k, T), (-L/2*(1-.14*B/L), B/2*k, T)]
    me.from_pydata(P, [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); me.materials.append(satin); return me
def coin(R=.5, T=.085):
    A = 360; v, f = [], []; prof = [(0, T - .014), (.86, T - .014), (.885, T - .001), (.93, T), (.975, T - .006), (1.0, T - .02), (1.0, .02), (.975, .006), (.93, 0), (0, 0)]; B = len(prof)
    for i in range(A):
        t = 2 * math.pi * i / A
        for j, (r, h) in enumerate(prof): rr = R * r * (1 - (.006 if j in (5, 6) and i % 3 == 0 else 0)); v.append((rr * math.cos(t), rr * math.sin(t), h))
    for i in range(A):
        for j in range(B - 1): f.append((i * B + j, i * B + j + 1, ((i + 1) % A) * B + j + 1, ((i + 1) % A) * B + j))
    return mesh("coin", v, f, gold)

# ---------- the seven still lifes, each about 2.4 wide around x = 0, standing on z = 0 ----------
if WHAT == "chain":
    link = torus(.30, oval(.085, .085, 22), 120, 1.36); pts = []
    for i in range(1601): u = i / 1600; pts.append(Vector((-2.6 + 5.0 * u, -.55 + 1.15 * math.sin(u * 5.4 + .5), .16 + .10 * math.sin(u * 9))))
    acc = 0; n = 0
    for i in range(1, 1600):
        acc += (pts[i] - pts[i-1]).length
        if acc < .56: continue
        acc = 0; t = (pts[i+1] - pts[i-1]).normalized(); up = Vector((0, 0, 1)); b = up.cross(t).normalized(); up = t.cross(b); a = math.radians(24 if n % 2 else 112); y = b * math.cos(a) + up * math.sin(a); R = Matrix((t, y, t.cross(y))).transposed().to_4x4(); R.translation = pts[i] + Vector((0, 0, .14)); obj("l", link, R); n += 1
elif WHAT == "rings":
    a = torus(.80, oval(.075, .20, 32, 2.6)); obj("r1", a, M((-.42, .1, .84), (84, 0, 24))); obj("r2", torus(.66, oval(.07, .17, 32, 2.6)), M((.42, -.18, .72), (80, 0, -38)))
elif WHAT == "goods":
    for k, (x, y, s) in enumerate(((.30, .62, 1.0), (.25, .59, 1.0), (.31, .63, 1.0))): obj("b", torus(1.02 - k * .03, oval(.05, .062, 20)), M((x, y, .08 + k * .15), (k * 2 - 1, 2 - k, 0)))
    obj("ring", torus(.52, oval(.05, .075, 24, 2.4)), M((-.52, -.78, .60), (90, 0, 28))); T = M((-.52, -.78, 1.19), (0, 0, 28))
    n = 8; vv = [(.56 * math.cos(2 * math.pi * i / n), .56 * math.sin(2 * math.pi * i / n), .34) for i in range(n)] + [(.82 * math.cos(2 * math.pi * (i + .5) / n), .82 * math.sin(2 * math.pi * (i + .5) / n), .20) for i in range(n)] + [(math.cos(math.pi * i / n), math.sin(math.pi * i / n), .02) for i in range(2 * n)] + [(math.cos(math.pi * i / n), math.sin(math.pi * i / n), -.02) for i in range(2 * n)] + [(.5 * math.cos(2 * math.pi * (i + .5) / n), .5 * math.sin(2 * math.pi * (i + .5) / n), -.46) for i in range(n)] + [(0, 0, -.86)]
    F = [tuple(range(n))]
    for i in range(n):
        j = (i + 1) % n; F += [(i, n + i, j), (i, 2*n + 2*i, n + i), (n + i, 2*n + 2*i, 2*n + 2*i + 1), (n + i, 2*n + 2*i + 1, 2*n + (2*i + 2) % (2*n)), (j, n + i, 2*n + (2*i + 2) % (2*n))]
        F += [(6*n + i, 4*n + 2*i + 1, 4*n + 2*i), (6*n + i, 4*n + (2*i + 2) % (2*n), 4*n + 2*i + 1), (6*n + i, 6*n + (i + 1) % n, 4*n + (2*i + 2) % (2*n)), (6*n + n, 6*n + (i + 1) % n, 6*n + i)]
    F += [(2*n + i, 4*n + i, 4*n + (i + 1) % (2*n), 2*n + (i + 1) % (2*n)) for i in range(2 * n)]
    obj("gem", mesh("gem", vv, F, gem, False), T @ Matrix.Translation((0, 0, .06)) @ Matrix.Scale(.27, 4))
    for i in range(6): a = 2 * math.pi * i / 6; p = T @ Vector((.13 * math.cos(a), .13 * math.sin(a), -.12)); q = T @ Vector((.262 * math.cos(a), .262 * math.sin(a), .10)); rod(p, q, .017); obj("tip", torus(.004, oval(.02, .02, 12), 12), Matrix.Translation(q))
elif WHAT == "bars":
    me = bar(1.55, .74, .30); mk = mark(2, 5.5, 1.5)
    for loc, r in (((-.36, .12, 0), 8), ((.50, .22, 0), 14), ((.06, .12, .303), -6)):
        o = obj("bar", me, M(loc, (0, 0, 90 + r))); b = o.modifiers.new("b", "BEVEL"); b.width = .045; b.segments = 6; b.limit_method = "NONE"; obj("m", mk, M((loc[0], loc[1], loc[2] + .299), (0, 0, r), .40))
    o = obj("bar", me, M((1.02, -.62, .02), (0, 0, 28))); b = o.modifiers.new("b", "BEVEL"); b.width = .045; b.segments = 6; b.limit_method = "NONE"; obj("m", mk, M((1.02, -.62, .319), (0, 0, 14), .40))
    [setattr(p, "use_smooth", True) for p in me.polygons]
elif WHAT == "coins":
    me = coin(); mk = mark(1, 4, 1)
    def stack(x, y, n):
        for i in range(n): a, b = random.uniform(-.025, .025), random.uniform(-.025, .025); T = M((x + a, y + b, i * .086), (random.uniform(-.5, .5), random.uniform(-.5, .5), random.uniform(0, 360))); obj("c", me, T)
        obj("m", mk, M((x + a, y + b, (n - 1) * .086 + .071), (0, 0, 8), .66))
    stack(-.62, .45, 11); stack(.46, .55, 7); stack(-.02, -.42, 4)
    T = M((1.02, -.30, .47), (68, 0, -24)); obj("c", me, T); obj("m", mk, T @ Matrix.Translation((0, 0, .071)) @ Matrix.Scale(.66, 4))
    T = M((-1.12, -.55, .02), (0, 0, 30)); obj("c", me, T); obj("m", mk, T @ Matrix.Translation((0, 0, .071)) @ Matrix.Scale(.66, 4))
elif WHAT == "scale":
    obj("base", lathe([(0, .16), (.10, .16), (.14, .15), (.40, .10), (.46, .075), (.48, .04), (.46, 0), (0, 0)], gold)); obj("post", lathe([(0, 2.0), (.03, 1.99), (.05, 1.95), (.03, 1.90), (.035, 1.75), (.075, 1.70), (.035, 1.64), (.032, .9), (.075, .84), (.036, .78), (.04, .24), (.10, .15), (0, .15)], gold))
    tilt = math.radians(5); C = Vector((0, 0, 1.71)); e = Vector((math.cos(tilt), 0, math.sin(tilt))); A, B = C - e * 1.05, C + e * 1.05; rod(A, C, .024); rod(C, B, .024)
    pan = lathe([(0, .012), (.18, .024), (.32, .07), (.41, .14), (.425, .145), (.43, .135), (.34, .055), (.19, .008), (0, -.004)], gold)
    for P, low in ((A, .40), (B, .40)):
        obj("k", torus(.035, oval(.012, .012, 12), 40), Matrix.Translation(P - Vector((0, 0, .02))) @ M((0, 0, 0), (90, 0, 0))); b = P - Vector((0, 0, 1.12)); obj("pan", pan, Matrix.Translation(b))
        for k in range(3): a = 2 * math.pi * k / 3 + .5; rod(P - Vector((0, 0, .05)), b + Vector((.42 * math.cos(a), .42 * math.sin(a), .14)), .0065)
    me = coin(.5, .085); b = A - Vector((0, 0, 1.12)); [obj("c", me, M((b.x + random.uniform(-.03, .03), b.y + random.uniform(-.03, .03), b.z + .03 + i * .047), (0, 0, i * 40), .5)) for i in range(4)]
    n = bar(.42, .22, .10); o = obj("ib", n, M((B.x, B.y, B.z - 1.10), (0, 0, 24))); q = o.modifiers.new("b", "BEVEL"); q.width = .014; q.segments = 5; q.limit_method = "NONE"
    obj("m", mark(7, 5.5, 1.5), M((0, -.0125, 2.16), (90, 0, 0), .44))
elif WHAT == "key":
    T = M((-.05, 0, .16), (3, -3, -20)) ; K = lambda *a, **k: T @ M(*a, **k); obj("bow", mark(12, 6, 1.5), K((-.86, 0, 0), (0, 0, 0), 1.05))
    sh = lathe([(0, 1.86), (.062, 1.85), (.072, 1.83), (.072, .32), (.105, .30), (.105, .24), (.072, .22), (.072, .14), (.12, .12), (.12, .04), (.06, .02), (0, .02)], gold, 60); obj("shaft", sh, K((-.36, 0, .045), (0, 90, 0)))
    for x, h, w in ((1.10, .34, .11), (1.27, .24, .09), (1.42, .36, .10)):
        me = bpy.data.meshes.new("bit"); X, Y, Zz = w / 2, h, .034; me.from_pydata([(-X, 0, -Zz), (X, 0, -Zz), (X, -Y, -Zz), (-X, -Y, -Zz), (-X, 0, Zz), (X, 0, Zz), (X, -Y, Zz), (-X, -Y, Zz)], [], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]); me.materials.append(gold); o = obj("bit", me, K((x, -.05, .045))); b = o.modifiers.new("b", "BEVEL"); b.width = .014; b.segments = 5; b.limit_method = "NONE"

# ---------- velvet under and behind, gold dust ----------
def sheet(nx, ny, fn, m):
    v = [fn(i / (nx - 1), j / (ny - 1)) for j in range(ny) for i in range(nx)]; f = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]; return obj("sheet", mesh("sheet", v, f, m))
def ground(u, w):
    x, y = -9 + 18 * u, -4 + 9 * w; far = max(0, min(1, (math.hypot(x * .62, y + .1) - 1.35) / 1.5)); far = far * far * (3 - 2 * far); return (x, y, far * (.34 * noise.noise(Vector((x * .42 + y * .3, y * .55, 3.1))) + .16 * math.sin(x * .9 + y * 1.6 + 1.2 * noise.noise(Vector((x * .5, y * .5, 9))))) - .002)
sheet(300, 200, ground, velvet)
def curtain(u, w): x, z = -12 + 24 * u, -1 + 9 * w; q = x * .9 + .35 * math.sin(z * .55) + .2 * z; return (x, 5.0 + .42 * math.sin(q * 2.1) + .2 * math.sin(q * 4.7 + 1.3) + .1 * math.sin(q * 9.1 + z * .4), z)
sheet(300, 120, curtain, cloth)
if not LIGHT:
    dust = bpy.data.materials.new("dust"); dust.use_nodes = True; dn = dust.node_tree; dn.nodes.clear(); em = dn.nodes.new("ShaderNodeEmission"); em.inputs[0].default_value = (1, .72, .34, 1); em.inputs[1].default_value = 4.5; ou = dn.nodes.new("ShaderNodeOutputMaterial"); dn.links.new(em.outputs[0], ou.inputs[0])
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1); ico = bpy.context.object; dm = ico.data; dm.materials.append(dust); bpy.data.objects.remove(ico)
    for _ in range(80): q = random.uniform(.0025, .007); obj("d", dm, M((random.gauss(1.2, 3), random.uniform(1.6, 4.2), random.uniform(.2, 3.2)), s=q))

# ---------- light and camera ----------
def area(loc, at, size, power, color, sy=None):
    l = bpy.data.lights.new("a", "AREA"); l.energy = power; l.color = color; l.size = size
    if sy: l.shape = "RECTANGLE"; l.size_y = sy
    o = obj("a", l); o.location = loc; o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
at = (0, 0, .5)
if LIGHT:
    area((-3.6, -3.8, 4.6), at, 3.2, 420, (1.0, .97, .92)); area((3.4, 2.6, 2.6), at, .7, 150, (1.0, .93, .8), 3.2); area((-3.2, 2.6, 2.6), at, .7, 110, (1, 1, .97), 3.2); area((0, 1.4, 6), (0, 4, .5), 5, 420, (1, 1, .97)); area((5, -3, 2.5), (3, 0, 0), 3, 160, (.95, 1, .95))
else:
    area((-3.2, 2.6, 2.3), at, .5, 260, (.66, 1.0, .80), 3.0); area((3.3, 2.5, 2.3), at, .5, 330, (1.0, .84, .58), 3.0)
    area((-2.2, -3.4, 3.4), at, 1.5, 120, (1.0, .9, .74)); area((2.2, -2.8, 1.0), at, .35, 34, (1.0, .8, .5), 2.0); area((0, -.4, 4.6), at, 1.4, 70, (1.0, .95, .85))
    area((-4.6, 3.2, 3.8), (-2.6, 5, 1.2), 1.2, 110, (.45, .95, .66)); area((5.6, 3.2, .6), (4.2, 5, 1.4), 1.4, 90, (.55, .95, .7))
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (.80, .84, .79, 1) if LIGHT else (.004, .010, .007, 1); bg.inputs[1].default_value = .42 if LIGHT else 1
eye, tgt, lens = {"chain": ((-.4, -4.6, 2.3), (0, 0, .1), 50), "rings": ((.2, -5.6, 1.35), (0, 0, .74), 58), "goods": ((-.5, -5.4, 2.1), (0, 0, .56), 56), "bars": ((.7, -4.9, 2.5), (.12, 0, .22), 56), "coins": ((-.3, -5.2, 2.2), (0, 0, .36), 58), "scale": ((.4, -7.2, 1.75), (0, 0, 1.10), 48), "key": ((.2, -4.4, 2.9), (0, 0, .1), 52)}[WHAT]
cam = bpy.data.cameras.new("c"); cam.lens = lens * .70; cam.shift_x = .215; cam.shift_y = .015; cam.dof.use_dof = True; cam.dof.aperture_fstop = 1.6; co = obj("cam", cam); co.location = eye; co.rotation_euler = (Vector(tgt) - Vector(eye)).to_track_quat("-Z", "Y").to_euler(); cam.dof.focus_distance = (Vector(tgt) - Vector(eye)).length - .35; cam.clip_end = 100; sc.camera = co
sc.render.engine = "CYCLES"; pr = bpy.context.preferences.addons["cycles"].preferences
try: pr.compute_device_type = "METAL"; pr.get_devices(); [setattr(d, "use", True) for d in pr.devices]; sc.cycles.device = "GPU"
except Exception as e: print("cpu", e)
sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 12; sc.cycles.sample_clamp_indirect = 6
sc.render.resolution_x, sc.render.resolution_y = W, H; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"; sc.view_settings.exposure = .55 if LIGHT else .1
sc.render.filepath = out; sc.render.image_settings.file_format = "PNG"; bpy.ops.render.render(write_still=True); print("done", out)
