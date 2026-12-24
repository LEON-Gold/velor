# the picture behind the pages: a jeweller's velvet bust with a gold chain and the new mark as its pendant. All geometry is made here.
#   python stage.py <out.png> <width> <height> <samples> [light|dark]     (needs the bpy package, Blender 5.3; css/stage*.webp are 1920 × 1200)
#   … --sway <folder> <frames>   the 480 × 480 square around the pendant while it turns a little on its chain, one full swing (css/sway*.webm)
#   … --mark                      the pendant alone in that same square, on nothing (css/mark-gold.webp, the opening screen); prints where the drawing of js/logo.js lies on it
import bpy, sys, math, json, random, re, os
import numpy as np
from mathutils import Vector, Matrix
MARK = "--mark" in sys.argv; SWAY = sys.argv[sys.argv.index("--sway") + 1:][:2] if "--sway" in sys.argv else None; args = sys.argv[1:sys.argv.index("--sway")] if SWAY else sys.argv[1:]; out, W, H, SPP = args[0], int(args[1]), int(args[2]), int(args[3]); MODE = args[4] if len(args) > 4 else "dark"
here = os.path.dirname(os.path.abspath(__file__)); random.seed(7)
LIGHT = MODE == "light"
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection
def obj(name, data, loc=(0, 0, 0)): o = bpy.data.objects.new(name, data); o.location = loc; col.objects.link(o); return o
def mat(name, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    for k, v in kw.items(): b.inputs[k.replace("_", " ")].default_value = v
    return m, b
gold, gb = mat("gold", Base_Color=(0.96, 0.57, 0.17, 1), Metallic=1.0, Roughness=0.15)
velvet, vb = mat("velvet", Base_Color=(0.66, 0.57, 0.43, 1) if LIGHT else (0.006, 0.021, 0.013, 1), Roughness=0.95)
cloth, cb = mat("cloth", Base_Color=(0.50, 0.62, 0.51, 1) if LIGHT else (0.005, 0.018, 0.011, 1), Roughness=0.95)
for k, v in (("Sheen Weight", .6), ("Sheen Roughness", 0.4), ("Sheen Tint", (1, 1, .96, 1) if LIGHT else (0.24, 0.48, 0.34, 1)), ("Specular IOR Level", 0.05)): cb.inputs[k].default_value = v
for k, v in (("Sheen Weight", 1.0), ("Sheen Roughness", 0.32), ("Sheen Tint", (1, .97, .9, 1) if LIGHT else (0.30, 0.56, 0.40, 1)), ("Specular IOR Level", 0.1)): vb.inputs[k].default_value = v
nt = velvet.node_tree; tc = nt.nodes.new("ShaderNodeTexCoord"); no = nt.nodes.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value = 260; no.inputs["Detail"].default_value = 3; bu = nt.nodes.new("ShaderNodeBump"); bu.inputs["Strength"].default_value = .22; bu.inputs["Distance"].default_value = .01
nt.links.new(tc.outputs["Object"], no.inputs["Vector"]); nt.links.new(no.outputs["Fac"], bu.inputs["Height"]); nt.links.new(bu.outputs["Normal"], vb.inputs["Normal"])

# ---------- the bust: rings of ellipses, joined smoothly ----------
Z = np.array([2.02, 1.98, 1.80, 1.50, 1.20, 0.95, 0.72, 0.50, 0.26, 0.0, -0.4, -0.9, -1.5, -2.3]); AX = np.array([0.40, 0.505, 0.53, 0.525, 0.545, 0.63, 0.84, 1.08, 1.46, 1.72, 1.92, 1.98, 1.94, 1.9]); BY = np.array([0.42, 0.54, 0.57, 0.565, 0.575, 0.60, 0.63, 0.66, 0.71, 0.77, 0.86, 0.92, 0.88, 0.8]); CY = np.array([0.02, 0.02, 0.02, 0.03, 0.05, 0.07, 0.09, 0.10, 0.09, 0.06, 0.02, 0.0, 0.03, 0.08])
order = np.argsort(Z); zs = Z[order]
def spline(v):
    v = v[order]; n = len(zs); m = np.zeros(n); d = np.diff(v) / np.diff(zs); m[1:-1] = np.where(d[1:] * d[:-1] > 0, 2 * d[1:] * d[:-1] / (d[1:] + d[:-1] + 1e-9), 0); m[0], m[-1] = d[0], d[-1]
    def f(z):
        i = int(np.clip(np.searchsorted(zs, z) - 1, 0, n - 2)); h = zs[i + 1] - zs[i]; t = (z - zs[i]) / h
        return (2*t**3-3*t**2+1)*v[i] + (t**3-2*t**2+t)*h*m[i] + (-2*t**3+3*t**2)*v[i+1] + (t**3-t**2)*h*m[i+1]
    return f
fa, fb, fc = spline(AX), spline(BY), spline(CY)
def surf(z, p): # p=0 is the front
    e = 2.25 if z < .6 else 2.0; s, c = math.sin(p), math.cos(p); k = lambda u: math.copysign(abs(u) ** (2 / e), u)
    return Vector((fa(z) * k(s), fc(z) - fb(z) * k(c), z))
def normal(z, p): d = 1e-3; n = (surf(z, p + d) - surf(z, p - d)).cross(surf(z + d, p) - surf(z - d, p)); return n.normalized()
NU, NV = 160, 150; verts, faces = [], []
for j in range(NV):
    z = 2.02 - (j / (NV - 1)) * 4.3
    for i in range(NU): verts.append(surf(z, 2 * math.pi * i / NU))
for j in range(NV - 1):
    for i in range(NU): a, b = j * NU + i, j * NU + (i + 1) % NU; faces.append((a, a + NU, b + NU, b))
faces.append(tuple(range(NU))); me = bpy.data.meshes.new("bust"); me.from_pydata(verts, [], faces); me.materials.append(velvet); [setattr(p, "use_smooth", True) for p in me.polygons]; obj("bust", me)

# ---------- chains: links laid on the bust ----------
def torus(name, R, r, sx):
    v, f = [], []; A, B = 28, 12
    for i in range(A):
        t = 2 * math.pi * i / A
        for j in range(B): q = 2 * math.pi * j / B; v.append(((R + r * math.cos(q)) * math.cos(t) * sx, (R + r * math.cos(q)) * math.sin(t), r * math.sin(q)))
    for i in range(A):
        for j in range(B): f.append((i * B + j, ((i + 1) % A) * B + j, ((i + 1) % A) * B + (j + 1) % B, i * B + (j + 1) % B))
    m = bpy.data.meshes.new(name); m.from_pydata(v, [], f); m.materials.append(gold); [setattr(p, "use_smooth", True) for p in m.polygons]; return m
def chain(front, back, power, R, r, sx, pitch, lift, skip=0.0):
    path = []
    for i in range(3001):
        s = -1 + 2 * i / 3000; p = s * math.pi * .98; z = front + (back - front) * (1 - math.cos(abs(s) ** power * math.pi)) / 2; path.append((surf(z, p) + normal(z, p) * lift, normal(z, p)))
    link = torus("link", R, r, sx); acc = 0; last = path[0][0]; n = 0; mid = min(range(len(path)), key=lambda i: path[i][0].z)
    for i in range(1, len(path) - 1):
        acc += (path[i][0] - last).length; last = path[i][0]
        if acc < pitch: continue
        acc = 0; t = (path[i + 1][0] - path[i - 1][0]).normalized(); nn = path[i][1]; b = nn.cross(t).normalized(); nn = t.cross(b)
        if (path[i][0] - path[mid][0]).length < skip: continue
        ang = math.radians(28 if n % 2 else 118); y = b * math.cos(ang) + nn * math.sin(ang); zz = t.cross(y); M = Matrix((t, y, zz)).transposed().to_4x4(); M.translation = path[i][0]; o = obj("l", link); o.matrix_world = M; n += 1
    return path[mid]
low, nrm = chain(0.0, 1.24, .74, .034, .0105, 1.45, .0585, .032)
chain(0.70, 1.38, .9, .017, .0052, 1.35, .029, .016)

# ---------- the pendant: the mark, extruded ----------
def arcs(d): # M/A/a/z only
    t = re.findall(r"[MAaz]|-?\d+(?:\.\d+)?", d); i = 0; cur = None; loops = []; pts = []
    def arc(p, r, large, sweep, q):
        dx, dy = q[0] - p[0], q[1] - p[1]; L = math.hypot(dx, dy); h = math.sqrt(max(0, r * r - L * L / 4)); s = 1 if (large != sweep) else -1; cx, cy = (p[0] + q[0]) / 2 - s * h * dy / L, (p[1] + q[1]) / 2 + s * h * dx / L
        a0, a1 = math.atan2(p[1] - cy, p[0] - cx), math.atan2(q[1] - cy, q[0] - cx)
        if sweep and a1 < a0: a1 += 2 * math.pi
        if not sweep and a1 > a0: a1 -= 2 * math.pi
        n = max(6, int(abs(a1 - a0) * 40)); return [(cx + r * math.cos(a0 + (a1 - a0) * k / n), cy + r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(1, n + 1)]
    while i < len(t):
        c = t[i]
        if c == "M": cur = (float(t[i+1]), float(t[i+2])); pts = [cur]; i += 3
        elif c in "Aa": v = list(map(float, t[i+1:i+8])); q = (v[5], v[6]) if c == "A" else (cur[0] + v[5], cur[1] + v[6]); pts += arc(cur, v[0], int(v[3]), int(v[4]), q); cur = q; i += 8
        else: loops.append(pts[:-1]); i += 1
    return loops
mk = json.load(open(os.path.join(here, "mark.json"))); SIZE = .365 / 130
# a height field over the distance to the outline: round edges, a slightly domed face, clean points
polys = [np.array(L) for name in ("vav", "fold") for L in arcs(mk[name])]; G = 1000; ax = np.linspace(-134, 134, G); X, Y = np.meshgrid(ax, ax); D2 = np.full(X.shape, 1e9, np.float32); IN = np.zeros(X.shape, bool)
for P in polys:
    Q = np.roll(P, -1, axis=0)
    for (x0, y0), (x1, y1) in zip(P, Q):
        dx, dy = x1 - x0, y1 - y0; L2 = dx * dx + dy * dy
        if L2 < 1e-9: continue
        t = np.clip(((X - x0) * dx + (Y - y0) * dy) / L2, 0, 1); np.minimum(D2, (X - x0 - t * dx) ** 2 + (Y - y0 - t * dy) ** 2, out=D2)
        if y0 != y1: IN ^= ((y0 > Y) != (y1 > Y)) & (X < dx * (Y - y0) / dy + x0)
D = np.sqrt(D2) * np.where(IN, 1, -1); u = np.clip(D / 5.5, 0, 1); q = np.clip(D / 34, 0, 1); HZ = 9 + 5.5 * np.sqrt(1 - (1 - u) ** 2) + 1.5 * (1 - (1 - q) ** 2); HZ[D <= 0] = -8
near = D > -.6; idx = -np.ones(X.shape, int); idx[near] = np.arange(near.sum()); vv = np.stack([X[near], -Y[near], HZ[near]], 1); a, b, c4, d4 = idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]; ok = (a >= 0) & (b >= 0) & (c4 >= 0) & (d4 >= 0); ff = np.stack([a[ok], d4[ok], c4[ok], b[ok]], 1)
pm = bpy.data.meshes.new("pendant"); pm.from_pydata(vv.tolist(), [], ff.tolist()); pm.materials.append(gold); pm.polygons.foreach_set("use_smooth", [True] * len(pm.polygons)); o = pend = obj("pendant", pm)
up = Vector((0, 0, 1)); nn = Vector((0, nrm.y, nrm.z)).normalized(); zf = nn; xf = up.cross(zf).normalized(); yf = zf.cross(xf); M = Matrix((xf, yf, zf)).transposed().to_4x4() @ Matrix.Scale(SIZE, 4); c = low + nn * .035 - yf * (.365 + .075); M.translation = c; o.matrix_world = M
bail = torus("bail", .042, .0125, 1.0); o = bailo = obj("bail", bail); o.matrix_world = Matrix.Translation(low + nn * .02 - yf * .052) @ Matrix((zf, yf, xf)).transposed().to_4x4()
focus = c

# ---------- cloth behind, gold dust ----------
v, f = [], []; N = 240
for j in range(N):
    for i in range(N):
        x, z = -9 + 18 * i / (N - 1), -5 + 11 * j / (N - 1); u = x * .9 + .35 * math.sin(z * .55) + .2 * z; v.append((x, 4.6 + .42 * math.sin(u * 2.1) + .2 * math.sin(u * 4.7 + 1.3) + .1 * math.sin(u * 9.1 + z * .4), z))
for j in range(N - 1):
    for i in range(N - 1): a = j * N + i; f.append((a, a + 1, a + N + 1, a + N))
cm = bpy.data.meshes.new("cloth"); cm.from_pydata(v, [], f); cm.materials.append(cloth); [setattr(p, "use_smooth", True) for p in cm.polygons]; obj("cloth", cm)
dust = bpy.data.materials.new("dust"); dust.use_nodes = True; dn = dust.node_tree; dn.nodes.clear(); em = dn.nodes.new("ShaderNodeEmission"); em.inputs[0].default_value = (1, .72, .34, 1); em.inputs[1].default_value = 4.5; ou = dn.nodes.new("ShaderNodeOutputMaterial"); dn.links.new(em.outputs[0], ou.inputs[0])
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1); ico = bpy.context.object; ico.data.materials.append(dust); dm = ico.data; bpy.data.objects.remove(ico)
for _ in range(0 if LIGHT else 105):
    far = random.random() < .8; x = random.gauss(0, 2.2); z = random.gauss(.1, 1.0); y = random.uniform(1.0, 3.6) if far else random.uniform(-3.4, -1.4)
    if not far and abs(x) < .75: continue
    o = obj("d", dm, (x, y, z)); q = random.uniform(.0016, .0058) * (1 if far else .6); o.scale = (q, q, q)

# ---------- light ----------
def area(loc, at, size, power, color, sy=None):
    l = bpy.data.lights.new("a", "AREA"); l.energy = power; l.color = color; l.size = size
    if sy: l.shape = "RECTANGLE"; l.size_y = sy
    o = obj("a", l, loc); o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); return o
eye = Vector((0.0, -7.4, .25))
if LIGHT:
    area((-3.4, 2.5, 2.6), (0, 0, .7), .6, 120, (1, 1, .97), 3.4); area((3.5, 2.4, 2.3), (0, 0, .6), .6, 150, (1.0, .93, .8), 3.4)
    area((-3.2, -4.6, 4.4), (0, 0, .1), 3.4, 420, (1.0, .97, .92)); area((0, 1.2, 5), (0, 4.6, .5), 5, 420, (1, 1, .97)); area((4.5, -3, 1), (0, 0, 0), 2.5, 60, (.9, 1, .94))
else:
    area((-3.6, 2.5, 2.4), (0, 0, .5), .5, 330, (.66, 1.0, .80), 3.4)   # rims: the green light along both sides
    area((3.7, 2.4, 2.1), (0, 0, .4), .5, 430, (1.0, .84, .58), 3.4)
    area((-1.7, -3.6, 2.9), (0, -.5, .0), 1.4, 70, (1.0, .9, .74))       # a soft window for the gold
    area((1.7, -3.2, -.7), (0, -.6, -.2), .35, 18, (1.0, .8, .5), 1.8)
    area((0, -1.2, 4.2), (0, 0, .4), 1.0, 60, (.9, 1.0, .92))
    area((-4.6, 2.9, 3.6), (-2.6, 4.6, .8), 1.2, 120, (.45, .95, .66)); area((4.4, 3.0, -1.6), (3.1, 4.6, .6), 1.2, 80, (.55, .95, .7))
# what the pendant's face mirrors: a tall window with a dark bar across it
d = (Vector(focus) - eye).normalized(); rf = d - 2 * d.dot(nn) * nn; side = rf.cross(Vector((0, 0, 1))).normalized(); upv = side.cross(rf).normalized(); m0 = Vector(focus) + rf * 5
for off, wd2, pw in ((-.62, .75, 13), (.55, .14, 4)):
    area(m0 + side * off + upv * off * .5, focus, wd2, pw * (1.5 if LIGHT else 1), (1.0, .84, .58), 2.0)
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; bgn = w.node_tree.nodes["Background"]; bgn.inputs[0].default_value = (.80, .84, .79, 1) if LIGHT else (.004, .010, .007, 1); bgn.inputs[1].default_value = .42 if LIGHT else 1

cam = bpy.data.cameras.new("c"); cam.lens = 56; cam.dof.use_dof = True; cam.dof.aperture_fstop = 1.1; co = obj("cam", cam, eye); tgt = Vector((0, 0, focus.z - .16)); co.rotation_euler = (tgt - co.location).to_track_quat("-Z", "Y").to_euler(); cam.dof.focus_distance = (Vector(focus) - co.location).length; sc.camera = co
sc.render.engine = "CYCLES"; pr = bpy.context.preferences.addons["cycles"].preferences
try: pr.compute_device_type = "METAL"; pr.get_devices(); [setattr(d, "use", True) for d in pr.devices]; sc.cycles.device = "GPU"
except Exception as e: print("cpu", e)
sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 8; sc.cycles.sample_clamp_indirect = 6
sc.render.resolution_x, sc.render.resolution_y = W, H; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"; sc.view_settings.exposure = .55 if LIGHT else .1
sc.render.image_settings.file_format = "PNG"
if not SWAY and not MARK: sc.render.filepath = out; bpy.ops.render.render(write_still=True); print("done", out); sys.exit()
sc.render.use_border = sc.render.use_crop_to_border = True; b = sc.render; X0, Y0, Q = 720, 333, 480 # the square, in the 1920 × 1200 picture
b.border_min_x, b.border_max_x, b.border_min_y, b.border_max_y = X0 / 1920, (X0 + Q) / 1920, 1 - (Y0 + Q) / 1200, 1 - Y0 / 1200
if MARK: # the others still shine on it, but the camera sees only the mark
    from bpy_extras.object_utils import world_to_camera_view as wc
    for x in col.objects: x.visible_camera = x is pend
    sc.render.film_transparent = True; sc.render.image_settings.color_mode = "RGBA"; sc.render.filepath = out; bpy.context.view_layer.update(); bpy.ops.render.render(write_still=True)
    at = lambda x, y: (lambda v: ((v.x * 1920 - X0) / Q, ((1 - v.y) * 1200 - Y0) / Q))(wc(sc, co, pend.matrix_world @ Vector((x, -y, 9)))); print("lies at", {k: [round(n, 5) for n in at(*k)] for k in ((0, 0), (130, 0), (-130, 0), (0, 130), (0, -130))}); sys.exit()
sc.render.use_persistent_data = True; P0, B0 = pend.matrix_world.copy(), bailo.matrix_world.copy(); N = int(SWAY[1])
for k in range(N):
    a = 2 * math.pi * k / N; turn = Matrix.Rotation(math.radians(7.5) * math.sin(a), 4, yf) @ Matrix.Rotation(math.radians(1.1) * math.sin(a + 1.1), 4, zf)
    T = Matrix.Translation(low) @ turn @ Matrix.Translation(-low); pend.matrix_world = T @ P0; bailo.matrix_world = T @ B0
    sc.render.filepath = os.path.join(SWAY[0], f"{k:03d}.png"); bpy.ops.render.render(write_still=True)
print("done", N)
