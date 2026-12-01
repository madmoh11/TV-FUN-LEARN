#!/usr/bin/env python3
"""Builds the airliner the flight simulator flies: app/src/main/assets/fly/plane.glb.

The shape is made here from numbers, so it belongs to this project. It is the size of a narrow-body twin jet: 37.6 m long
with a 35.8 m wingspan. The paint is a dark charcoal body with a gold and a red line along it, in the colours Jordan's
national airline flies; it carries no airline's name or emblem.

glTF axes: +Z is the nose, +Y is up, +X is the left wing. Run with --preview FILE.png to also draw three views of it."""
import json, math, struct, sys

MATS = {  # name: (colour, metallic, roughness)
    "body": ([0.17, 0.18, 0.21, 1], 0.0, 0.6), "belly": ([0.60, 0.62, 0.65, 1], 0.05, 0.6), "gold": ([0.80, 0.60, 0.18, 1], 0.25, 0.5),
    "red": ([0.72, 0.06, 0.09, 1], 0.0, 0.6), "wing": ([0.66, 0.68, 0.71, 1], 0.1, 0.55), "steel": ([0.78, 0.80, 0.83, 1], 0.5, 0.35),
    "dark": ([0.03, 0.04, 0.06, 1], 0.3, 0.2), "glass": ([0.05, 0.09, 0.14, 1], 0.6, 0.1), "tyre": ([0.05, 0.05, 0.06, 1], 0.0, 0.9),
    "white": ([0.92, 0.93, 0.95, 1], 0.1, 0.5), "panel": ([0.56, 0.58, 0.62, 1], 0.1, 0.55), "blade": ([0.50, 0.52, 0.56, 1], 0.4, 0.4), "navred": ([1.0, 0.1, 0.1, 1], 0.0, 0.6), "navgreen": ([0.1, 0.9, 0.25, 1], 0.0, 0.6)}
soup = {}          # (part, material) -> (positions, normals), three vertices to a triangle
part = "airliner"  # the part being built: the wheels are their own part so the simulator can fold them away

def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def add(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def mul(a, k): return (a[0] * k, a[1] * k, a[2] * k)
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def unit(a):
    l = math.sqrt(a[0] ** 2 + a[1] ** 2 + a[2] ** 2) or 1.0
    return (a[0] / l, a[1] / l, a[2] / l)
def lerp(a, b, t): return tuple(a[i] + (b[i] - a[i]) * t for i in range(len(a)))

def tri(m, a, b, c, na=None, nb=None, nc=None):
    n = unit(cross(sub(b, a), sub(c, a)))
    pos, nor = soup.setdefault((part, m), ([], []))
    pos.extend([a, b, c]); nor.extend([na or n, nb or n, nc or n])

def loft(sections, mat, closed=True, flip=False, cap_start=False, cap_end=False):
    """A skin over rows of points (each row the same length), with rounded shading. mat is a name, or a function of
    (row, column, centre of the square) that gives one. closed: each row is a loop."""
    rows, cols = len(sections), len(sections[0]); span = cols if closed else cols - 1
    nor = [[[0.0, 0.0, 0.0] for _ in range(cols)] for _ in range(rows)]
    quads = []
    for i in range(rows - 1):
        for j in range(span):
            k = (j + 1) % cols
            a, b, c, d = sections[i][j], sections[i][k], sections[i + 1][k], sections[i + 1][j]
            n = cross(sub(c, a), sub(d, b))
            if flip: n = mul(n, -1)
            for (r, q) in ((i, j), (i, k), (i + 1, k), (i + 1, j)):
                for t in range(3): nor[r][q][t] += n[t]
            quads.append((i, j, k))
    for i, j, k in quads:
        a, b, c, d = sections[i][j], sections[i][k], sections[i + 1][k], sections[i + 1][j]
        na, nb, nc, nd = unit(nor[i][j]), unit(nor[i][k]), unit(nor[i + 1][k]), unit(nor[i + 1][j])
        m = mat(i, j, mul(add(add(a, b), add(c, d)), 0.25)) if callable(mat) else mat
        if flip: tri(m, a, c, b, na, nc, nb); tri(m, a, d, c, na, nd, nc)
        else: tri(m, a, b, c, na, nb, nc); tri(m, a, c, d, na, nc, nd)
    for row, on, rev in ((sections[0], cap_start, True), (sections[-1], cap_end, False)):
        if not on: continue
        mid = mul(tuple(sum(p[t] for p in row) for t in range(3)), 1.0 / cols); m = mat(0, 0, mid) if callable(mat) else mat
        for j in range(span):
            k = (j + 1) % cols
            if rev != flip: tri(m, mid, row[k], row[j])
            else: tri(m, mid, row[j], row[k])

def ring(z, rx, ry, cy, seg=36, x0=0.0):
    """One cross-section of a body: an ellipse, starting at the bottom and going round by the left side."""
    return [(x0 + rx * math.sin(2 * math.pi * i / seg), cy - ry * math.cos(2 * math.pi * i / seg), z) for i in range(seg)]

def airfoil(lead, chord, thick, n=9, twist=0.0):
    """A wing section as a loop: over the top from the leading edge to the trailing edge and back underneath. The chord runs toward -Z."""
    xs = [0.5 * (1 - math.cos(math.pi * i / n)) for i in range(n + 1)]
    def t(x): return 5 * thick * (0.2969 * math.sqrt(x) - 0.1260 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1036 * x ** 4)
    pts = [(x, t(x) + 0.02 * math.sin(math.pi * x)) for x in xs] + [(x, -t(x) * 0.75 + 0.02 * math.sin(math.pi * x)) for x in xs[-2:0:-1]]
    c, s = math.cos(twist), math.sin(twist)
    return [(lead[0], lead[1] + (y * c - x * s) * chord, lead[2] - (x * c + y * s) * chord) for x, y in pts]

def tube(m, p0, p1, r, seg=12):
    """A closed cylinder from p0 to p1."""
    ax = unit(sub(p1, p0)); side = unit(cross(ax, (0, 1, 0) if abs(ax[1]) < 0.9 else (1, 0, 0))); up = cross(ax, side)
    a = [add(p0, add(mul(side, r * math.cos(2 * math.pi * k / seg)), mul(up, r * math.sin(2 * math.pi * k / seg)))) for k in range(seg)]
    b = [add(p, sub(p1, p0)) for p in a]
    loft([a, b], m, cap_start=True, cap_end=True)

# ---------------- the fuselage: a drooped nose, a long tube, and a tail that sweeps up ----------------
R = 1.975
FUS = [  # z, half-width, half-height, height of the centre
    (18.80, 0.02, 0.02, -0.42), (18.62, 0.30, 0.28, -0.40), (18.25, 0.62, 0.58, -0.36), (17.70, 0.95, 0.90, -0.30), (17.00, 1.26, 1.22, -0.22),
    (16.10, 1.55, 1.52, -0.13), (15.00, 1.78, 1.77, -0.06), (13.80, 1.92, 1.92, -0.02), (12.50, R, R, 0.0), (6.0, R, R, 0.0), (0.0, R, R, 0.0), (-6.0, R, R, 0.0),
    (-8.50, 1.93, 1.90, 0.06), (-11.0, 1.74, 1.66, 0.24), (-13.5, 1.42, 1.30, 0.52), (-15.8, 1.02, 0.90, 0.86), (-17.6, 0.62, 0.52, 1.14), (-18.6, 0.30, 0.25, 1.30), (-18.80, 0.04, 0.04, 1.34)]
def paint(i, j, c):
    """Charcoal above, light grey under the floor line."""
    z, rx, ry, cy = FUS[min(i, len(FUS) - 1)]
    return "belly" if c[1] - cy < -0.62 * ry else "body"
loft([ring(*s) for s in FUS][::-1], paint)

def side_x(z, y):
    """How far out the fuselage skin is at this height and station."""
    for a, b in zip(FUS, FUS[1:]):
        if b[0] <= z <= a[0]:
            t = (z - a[0]) / (b[0] - a[0]); rx = a[1] + (b[1] - a[1]) * t; ry = a[2] + (b[2] - a[2]) * t; cy = a[3] + (b[3] - a[3]) * t
            u = (y - cy) / ry
            return rx * math.sqrt(max(0.0, 1 - u * u))
    return 0.0
# the gold line and the red line beneath it, lying just proud of the skin and sweeping up with the tail
def lined(y, h, m):
    pts = [(15.9, 0.0), (-7.0, 0.0), (-10.0, 0.20), (-13.0, 0.52), (-15.6, 0.92)]
    for (za, la), (zb, lb) in zip(pts, pts[1:]):
        n = max(1, int(round((za - zb) / 0.5)))
        for s in (1, -1):
            for k in range(n):
                z0, z1 = za + (zb - za) * k / n, za + (zb - za) * (k + 1) / n; l0, l1 = la + (lb - la) * k / n, la + (lb - la) * (k + 1) / n
                p = [(s * side_x(z0, y + l0 + h) * 1.012, y + l0 + h, z0), (s * side_x(z0, y + l0) * 1.012, y + l0, z0), (s * side_x(z1, y + l1) * 1.012, y + l1, z1), (s * side_x(z1, y + l1 + h) * 1.012, y + l1 + h, z1)]
                if s > 0: tri(m, p[0], p[1], p[2]); tri(m, p[0], p[2], p[3])
                else: tri(m, p[0], p[2], p[1]); tri(m, p[0], p[3], p[2])
lined(-0.62, 0.17, "gold"); lined(-0.86, 0.17, "red")

# cabin windows down each side, the doors' outlines, and the cockpit glass
for s in (1, -1):
    z = 13.4
    while z > -11.6:
        if not (-0.3 < z < 0.4 or 11.2 < z < 11.9):
            y0, y1 = 0.42, 0.78; lift = 0.0 if z > -7 else (-7 - z) * 0.07
            p = [(s * side_x(z, y1 + lift) * 1.014, y1 + lift, z), (s * side_x(z, y0 + lift) * 1.014, y0 + lift, z), (s * side_x(z - 0.3, y0 + lift) * 1.014, y0 + lift, z - 0.3), (s * side_x(z - 0.3, y1 + lift) * 1.014, y1 + lift, z - 0.3)]
            if s > 0: tri("glass", p[0], p[1], p[2]); tri("glass", p[0], p[2], p[3])
            else: tri("glass", p[0], p[2], p[1]); tri("glass", p[0], p[3], p[2])
        z -= 0.53
    for dz in (14.6, -12.4):          # a door fore and aft: a thin pale frame
        for (ya, yb, za, zb) in ((-0.55, 1.25, dz, dz - 0.05), (-0.55, 1.25, dz - 0.85, dz - 0.9), (1.2, 1.25, dz, dz - 0.9)):
            p = [(s * side_x(za, yb) * 1.015, yb, za), (s * side_x(za, ya) * 1.015, ya, za), (s * side_x(zb, ya) * 1.015, ya, zb), (s * side_x(zb, yb) * 1.015, yb, zb)]
            if s > 0: tri("belly", p[0], p[1], p[2]); tri("belly", p[0], p[2], p[3])
            else: tri("belly", p[0], p[2], p[1]); tri("belly", p[0], p[3], p[2])
def nose_pt(z, ang, out=1.012):
    for a, b in zip(FUS, FUS[1:]):
        if b[0] <= z <= a[0]:
            t = (z - a[0]) / (b[0] - a[0]); rx = a[1] + (b[1] - a[1]) * t; ry = a[2] + (b[2] - a[2]) * t; cy = a[3] + (b[3] - a[3]) * t
            return (rx * out * math.sin(ang), cy + ry * out * math.cos(ang), z)
for k in range(-3, 3):          # six panes wrapped round the nose
    a0, a1 = math.radians(k * 24 + 2), math.radians((k + 1) * 24 - 2); zt, zb = 16.55, 17.55
    top = 0.52 if k in (-1, 0) else 0.60 if k in (-2, 1) else 0.78
    p = [nose_pt(zt, a0 * 1.0), nose_pt(zb, a0 * 1.25), nose_pt(zb, a1 * 1.25), nose_pt(zt, a1 * 1.0)]
    p = [(q[0], q[1] - top * 0.55, q[2]) if i in (0, 3) else (q[0], q[1] - 0.72, q[2]) for i, q in enumerate(p)]
    p = [nose_pt(q[2], math.atan2(q[0], max(0.05, q[1] + 0.15))) for q in p]
    tri("glass", p[0], p[1], p[2]); tri("glass", p[0], p[2], p[3])

# ---------------- wings, tail and engines ----------------
def wing(side):
    s = side
    stations = [  # distance out, leading edge z, height, chord, thickness, twist
        (1.2, 4.6, -1.05, 7.4, 0.13, 0.03), (2.0, 4.2, -1.0, 6.9, 0.13, 0.03), (6.3, 1.9, -0.62, 3.95, 0.115, 0.01), (11.5, -0.95, -0.15, 2.7, 0.105, -0.01), (16.6, -3.75, 0.32, 1.55, 0.10, -0.03)]
    secs = [airfoil((s * x, y, z), c, t, 9, tw) for x, z, y, c, t, tw in stations]
    loft(secs, "wing", flip=s < 0, cap_start=True)
    # the up-swept wing tip, in the body's colour
    x, z, y, c, t, tw = stations[-1]
    tip = [secs[-1], airfoil((s * (x + 0.45), y + 0.35, z - 0.35), c * 0.82, t, 9, tw), airfoil((s * (x + 0.72), y + 1.05, z - 0.95), c * 0.62, t * 0.9, 9), airfoil((s * (x + 0.86), y + 2.45, z - 2.05), c * 0.36, t * 0.8, 9)]
    loft(tip, "body", flip=s < 0, cap_end=True)
    lathe_light = "navred" if s > 0 else "navgreen"
    tube(lathe_light, (s * (x + 0.05), y + 0.05, z - 0.25), (s * (x + 0.05), y + 0.05, z - 0.6), 0.09, 8)
    # three slim fairings under the wing that carry the flaps
    for fx in (4.2, 8.4, 12.6):
        f = (fx - 2.0) / (16.6 - 2.0); lz = 4.2 + (-3.75 - 4.2) * f; ch = 6.9 + (1.55 - 6.9) * f; yy = -1.0 + (0.32 + 1.0) * f
        zc = lz - ch * 0.78
        loft([ring(zc + 1.5, 0.02, 0.02, yy - 0.10, 10, s * fx), ring(zc + 0.9, 0.17, 0.2, yy - 0.26, 10, s * fx), ring(zc - 0.2, 0.2, 0.24, yy - 0.3, 10, s * fx), ring(zc - 1.3, 0.12, 0.14, yy - 0.2, 10, s * fx), ring(zc - 1.9, 0.02, 0.02, yy - 0.08, 10, s * fx)][::-1], "wing")
    # the tailplane
    hs = [(0.5, -13.9, 1.05, 3.9, 0.10), (3.2, -15.6, 1.3, 2.5, 0.09), (6.2, -17.5, 1.58, 1.25, 0.09)]
    loft([airfoil((s * x, y, z), c, t, 7) for x, z, y, c, t in hs], "body", flip=s < 0, cap_end=True)
    # the engine: a pod with a bright lip, the fan seen through the intake, and the pylon that holds it
    ex, ey = s * 5.75, -2.35
    pod = [(5.9, 0.98, ey), (5.82, 1.07, ey), (5.55, 1.13, ey), (4.6, 1.19, ey + 0.02), (3.2, 1.17, ey + 0.03), (2.0, 1.02, ey + 0.04), (1.35, 0.86, ey + 0.05)]
    loft([ring(z, r, r, cy, 24, ex) for z, r, cy in pod][::-1], lambda i, j, c: "steel" if c[2] > 5.5 else "body")
    loft([ring(z, r, r, cy, 24, ex) for z, r, cy in [(5.9, 0.98, ey), (5.6, 0.93, ey), (5.2, 0.92, ey)]], "steel")                      # inside the lip
    loft([ring(5.2, 0.92, 0.92, ey, 24, ex), ring(5.18, 0.30, 0.30, ey, 24, ex)], "dark")                                              # the fan
    loft([ring(5.18, 0.30, 0.30, ey, 24, ex), ring(5.5, 0.16, 0.16, ey, 24, ex), ring(5.72, 0.02, 0.02, ey, 24, ex)], "white")        # the spinner
    loft([ring(z, r, r, cy, 20, ex) for z, r, cy in [(1.5, 0.80, ey + 0.05), (0.6, 0.62, ey + 0.06), (0.1, 0.46, ey + 0.07)]][::-1], "steel")   # the hot nozzle
    loft([ring(0.1, 0.46, 0.46, ey + 0.07, 20, ex), ring(-0.5, 0.2, 0.2, ey + 0.08, 20, ex), ring(-0.9, 0.02, 0.02, ey + 0.08, 20, ex)][::-1], "dark")
    loft([ring(1.36, 0.86, 0.86, ey + 0.05, 24, ex), ring(1.4, 0.80, 0.80, ey + 0.05, 24, ex)][::-1], "dark")
    py = [[(ex - 0.16, ey + 1.05, 5.1), (ex + 0.16, ey + 1.05, 5.1), (ex + 0.16, -0.62, 3.1), (ex - 0.16, -0.62, 3.1)], [(ex - 0.16, ey + 0.95, 1.2), (ex + 0.16, ey + 0.95, 1.2), (ex + 0.12, -0.55, -0.6), (ex - 0.12, -0.55, -0.6)]]
    loft(py, "body", cap_start=True, cap_end=True)
wing(1); wing(-1)

# where the wing meets the body: a long shallow fairing under the centre
loft([ring(z, rx, ry, cy, 24) for z, rx, ry, cy in [(7.2, 0.3, 0.2, -1.55), (6.0, 1.75, 0.75, -1.5), (3.0, 2.25, 1.0, -1.42), (-1.5, 2.3, 1.02, -1.4), (-4.6, 1.9, 0.85, -1.42), (-6.6, 0.3, 0.2, -1.5)]][::-1], "belly")

# the fin, in the body's charcoal, with a gold band and a red band across it
def fin_sec(h, lead_z, chord, thick=0.1, n=7):
    """A section of the fin: an aerofoil lying flat, its thickness left and right."""
    xs = [0.5 * (1 - math.cos(math.pi * i / n)) for i in range(n + 1)]
    def t(x): return 5 * thick * (0.2969 * math.sqrt(x) - 0.1260 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1036 * x ** 4)
    return [(t(x) * chord, h, lead_z - x * chord) for x in xs] + [(-t(x) * chord, h, lead_z - x * chord) for x in xs[-2:0:-1]]
FIN = [(1.15, -10.4, 6.9), (2.6, -12.0, 5.9), (4.4, -13.9, 4.75), (5.15, -14.7, 4.3), (5.6, -15.2, 4.0), (6.05, -15.7, 3.7), (7.4, -17.1, 2.85), (7.75, -17.5, 2.3)]
def fin_paint(i, j, c): return "gold" if 5.15 <= c[1] < 5.6 else "red" if 5.6 <= c[1] < 6.05 else "body"
loft([fin_sec(h, z, c) for h, z, c in FIN], fin_paint, cap_end=True)

# ---------------- the wheels: a nose leg and two main legs, their tyres resting 3.9 m under the middle of the body ----------------
part = "gear"
tube("steel", (0.0, -1.6, 13.4), (0.0, -3.45, 13.4), 0.12)
tube("steel", (-0.32, -3.45, 13.4), (0.32, -3.45, 13.4), 0.08, 8)
for sx in (2.9, -2.9):
    tube("steel", (sx * 0.9, -1.2, -1.5), (sx, -3.28, -1.6), 0.18)
    tube("steel", (sx - 0.5, -3.28, -1.6), (sx + 0.5, -3.28, -1.6), 0.1, 8)

# ---------------- the parts that move. Each is its own node with a hinge: a point p and an axis a to turn about, and for some a slide s.
# Hinges along the wings and tailplane all point toward -X, so a positive turn drops the trailing edge on both sides. ----------------
PIV = {}
def wheel(name, xs, y, z, r, half):
    global part; part = name; PIV[name] = {"p": [0, y, z], "a": [1, 0, 0]}
    for x in xs:
        tube("tyre", (x - half, y, z), (x + half, y, z), r, 18)
        for dy, dz in ((r * 0.5, 0), (-r * 0.5, 0), (0, r * 0.5), (0, -r * 0.5)):          # four pale bolts on each side, so the turning shows
            tube("white", (x - half - 0.015, y + dy, z + dz), (x + half + 0.015, y + dy, z + dz), r * 0.11, 6)
wheel("wheelN", (0.3, -0.3), -3.45, 13.4, 0.45, 0.12)
wheel("wheelL", (2.9 + 0.36, 2.9 - 0.36), -3.28, -1.6, 0.62, 0.17)
wheel("wheelR", (-2.9 + 0.36, -2.9 - 0.36), -3.28, -1.6, 0.62, 0.17)

WST = [(1.2, 4.6, -1.05, 7.4, 0.13, 0.03), (2.0, 4.2, -1.0, 6.9, 0.13, 0.03), (6.3, 1.9, -0.62, 3.95, 0.115, 0.01), (11.5, -0.95, -0.15, 2.7, 0.105, -0.01), (16.6, -3.75, 0.32, 1.55, 0.10, -0.03)]
HST = [(0.5, -13.9, 1.05, 3.9, 0.10, 0.0), (3.2, -15.6, 1.3, 2.5, 0.09, 0.0), (6.2, -17.5, 1.58, 1.25, 0.09, 0.0)]
def at(st, x):
    for a, b in zip(st, st[1:]):
        if x <= b[0] or b is st[-1]:
            t = (x - a[0]) / (b[0] - a[0]); return [a[i] + (b[i] - a[i]) * t for i in range(1, 6)]
def half_thick(f, thick): return 5 * thick * (0.2969 * math.sqrt(f) - 0.1260 * f - 0.3516 * f ** 2 + 0.2843 * f ** 3 - 0.1036 * f ** 4)
def panel(name, st, s, x0, x1, f0, f1, mat="panel", plate=False, slide=None):
    """A control surface: the wing's own shape from chord fraction f0 to f1 between two distances out, a finger proud of the skin."""
    global part; part = name; ends = []
    for x in (x0, x1):
        lz, y, c, th, tw = at(st, x); e = 0.022 / c; ct, sn = math.cos(tw), math.sin(tw)
        def pt(f, v): return (s * x, y + (v * ct - f * sn) * c, lz - (f * ct + v * sn) * c)          # a point of the section, as the wing itself places it
        def top(f): return half_thick(min(f, 0.995), th) + 0.02 * math.sin(math.pi * f)
        def bot(f): return -half_thick(min(f, 0.995), th) * 0.75 + 0.02 * math.sin(math.pi * f)
        if plate: ends.append([pt(f0, top(f0) + e), pt(f0, top(f0) + e - 0.035 / c), pt(f1, top(f1) + e - 0.035 / c), pt(f1, top(f1) + e)])
        else: ends.append([pt(f0, top(f0) + e), pt(f0, bot(f0) - e), pt(f1 + 0.03 / c, -0.012 / c), pt(f1 + 0.03 / c, 0.012 / c)])
    loft(ends, mat, flip=s < 0, cap_start=True, cap_end=True)
    h0 = ((ends[0][0][i] + ends[0][1][i]) / 2 for i in range(3)); h0 = tuple(h0); h1 = tuple((ends[1][0][i] + ends[1][1][i]) / 2 for i in range(3))
    ax = unit(sub(h1, h0)); ax = mul(ax, -1) if ax[0] > 0 else ax
    PIV[name] = {"p": [round(v, 4) for v in h0], "a": [round(v, 5) for v in ax]}
    if slide: PIV[name]["s"] = slide
for s_, tag in ((1, "L"), (-1, "R")):
    panel("flap" + tag + "i", WST, s_, 2.25, 6.15, 0.74, 1.0, slide=[0, -0.28, -1.15])
    panel("flap" + tag + "o", WST, s_, 6.45, 11.3, 0.74, 1.0, slide=[0, -0.2, -0.75])
    panel("ail" + tag, WST, s_, 11.7, 16.3, 0.74, 1.0)
    panel("sp" + tag, WST, s_, 6.7, 11.0, 0.56, 0.72, plate=True)
    panel("elev" + tag, HST, s_, 0.75, 6.0, 0.66, 1.0, mat="body")
# the rudder: the back third of the fin
part = "rud"; rsec = []
for h, lz, c in [(1.5, -10.79, 6.66), (4.4, -13.9, 4.75), (7.3, -17.0, 2.92)]:
    zh, zt = lz - 0.68 * c, lz - 1.0 * c - 0.03; w = half_thick(0.68, 0.1) * c + 0.022
    rsec.append([(w, h, zh), (-w, h, zh), (-0.012, h, zt), (0.012, h, zt)])
loft(rsec, lambda i, j, c: "gold" if 5.15 <= c[1] < 5.6 else "red" if 5.6 <= c[1] < 6.05 else "body", cap_start=True, cap_end=True)
r0 = (0, 1.5, -10.79 - 0.68 * 6.66); r1 = (0, 7.3, -17.0 - 0.68 * 2.92)
PIV["rud"] = {"p": [round(v, 4) for v in r0], "a": [round(v, 5) for v in unit(sub(r1, r0))]}
# the fans, and the sleeve of each engine's cowl that slides back to throw the thrust forward after landing
for s_, tag in ((1, "L"), (-1, "R")):
    ex, ey = s_ * 5.75, -2.35
    part = "fan" + tag; PIV[part] = {"p": [ex, ey, 5.21], "a": [0, 0, 1]}
    for k in range(18):
        a0 = 2 * math.pi * k / 18; pts = []
        for r, da, dz in ((0.30, -0.10, 0.02), (0.30, 0.10, -0.02), (0.90, 0.115, -0.05), (0.90, -0.02, 0.05)):
            pts.append((ex + r * math.cos(a0 + da), ey + r * math.sin(a0 + da), 5.215 + dz))
        tri("blade", pts[0], pts[1], pts[2]); tri("blade", pts[0], pts[2], pts[3])
    part = "airliner"
    loft([ring(z, r, r, ey + 0.03, 24, ex) for z, r in [(3.22, 1.183), (2.55, 1.102)]][::-1], "dark")          # what the open sleeve uncovers
    part = "rev" + tag; PIV[part] = {"p": [0, 0, 0], "a": [1, 0, 0], "s": [0, 0, -0.62]}
    loft([ring(z, r, r, ey + 0.04, 24, ex) for z, r in [(3.26, 1.205), (2.0, 1.052), (1.36, 0.892)]][::-1], "body")
part = "airliner"

# ---------------- write the file ----------------
args = [a for a in sys.argv[1:] if not a.startswith("--")]; out = args[0] if args else "app/src/main/assets/fly/plane.glb"
buf = bytearray(); views = []; accs = []; materials = []; mat_id = {}; parts = {}
for (pt, name), (pos, nor) in soup.items():
    if name not in mat_id:
        col, metal, rough = MATS[name]; mat_id[name] = len(materials)
        materials.append({"name": name, "doubleSided": True, "pbrMetallicRoughness": {"baseColorFactor": col, "metallicFactor": metal, "roughnessFactor": rough}})
    ids = []
    for data in (pos, nor):
        raw = b"".join(struct.pack("<3f", *v) for v in data)
        views.append({"buffer": 0, "byteOffset": len(buf), "byteLength": len(raw), "target": 34962}); buf += raw
        acc = {"bufferView": len(views) - 1, "componentType": 5126, "count": len(data), "type": "VEC3"}
        if data is pos: acc["min"] = [min(v[i] for v in data) for i in range(3)]; acc["max"] = [max(v[i] for v in data) for i in range(3)]
        accs.append(acc); ids.append(len(accs) - 1)
    parts.setdefault(pt, []).append({"attributes": {"POSITION": ids[0], "NORMAL": ids[1]}, "material": mat_id[name]})
names = list(parts)
gltf = {"asset": {"version": "2.0", "generator": "Lamma tools/make_plane.py"}, "scene": 0, "scenes": [{"nodes": list(range(len(names)))}], "nodes": [dict({"mesh": i, "name": n}, **({"extras": PIV[n]} if n in PIV else {})) for i, n in enumerate(names)],
        "meshes": [{"name": n, "primitives": parts[n]} for n in names], "materials": materials, "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(buf)}]}
js = json.dumps(gltf, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4); buf += b"\0" * (-len(buf) % 4)
with open(out, "wb") as f:
    f.write(struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(js) + 8 + len(buf))); f.write(struct.pack("<I4s", len(js), b"JSON")); f.write(js); f.write(struct.pack("<I4s", len(buf), b"BIN\0")); f.write(buf)
print(out, sum(len(p) for p, _ in soup.values()) // 3, "triangles", 12 + 16 + len(js) + len(buf), "bytes")

if "--preview" in sys.argv:          # three plain views, to look the shape over without the simulator
    from PIL import Image, ImageDraw
    W, H = 1500, 1500; im = Image.new("RGB", (W, H), (150, 185, 215)); dr = ImageDraw.Draw(im); sun = unit((0.35, 0.8, 0.45))
    views3 = [((0.80, 0, -0.60), (0, 1, 0), (750, 330), 30), ((0, 1, 0.001), (0, 0, 1), (400, 1050), 19), ((1, 0.0, 0.0), (0, 1, 0), (1090, 1050), 19)]
    for look, up, (cx, cy), sc in views3:
        f = unit(look); r = unit(cross(up, f)); u = cross(f, r); tris = []
        for (pt, name), (pos, nor) in soup.items():
            col = MATS[name][0]
            for i in range(0, len(pos), 3):
                a, b, c = pos[i], pos[i + 1], pos[i + 2]; n = unit(cross(sub(b, a), sub(c, a)))
                if n[0] * f[0] + n[1] * f[1] + n[2] * f[2] > 0: n = mul(n, -1)
                l = 0.45 + 0.55 * max(0.0, n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2])
                d = sum((a[t] + b[t] + c[t]) * f[t] for t in range(3))
                tris.append((d, [(cx + sum(p[t] * r[t] for t in range(3)) * sc, cy - sum(p[t] * u[t] for t in range(3)) * sc) for p in (a, b, c)], tuple(int(255 * min(1, x * l) ** 0.5) for x in col[:3])))
        for d, p, colr in sorted(tris, key=lambda t: -t[0]): dr.polygon(p, fill=colr)
    im.save(sys.argv[sys.argv.index("--preview") + 1])
