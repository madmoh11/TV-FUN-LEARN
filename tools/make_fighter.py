#!/usr/bin/env python3
"""Builds the fast jet the flight simulator can fly instead of the airliner: app/src/main/assets/fly/fighter.glb.

A twin-engined, twin-finned jet made here from numbers, 18 m long with a 13.6 m wingspan, in plain grey: it carries no
markings and copies no particular aircraft. It borrows the shape-making helpers and the file writer from make_plane.py.
The whole model sits 1.65 m low, so that its short wheels rest where the simulator expects the airliner's to.

glTF axes: +Z is the nose, +Y is up, +X is the left wing."""
import math, os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make_plane.py')).read()
head, rest = src.split('# ---------------- the fuselage', 1); tail = '# ---------------- write the file' + rest.split('# ---------------- write the file', 1)[1]
exec(head.split('"""', 2)[2])          # the helpers: tri, loft, ring, airfoil, tube, and the materials
MATS.update({"fgrey": ([0.70, 0.72, 0.75, 1], 0.2, 0.5), "fdark": ([0.50, 0.52, 0.56, 1], 0.2, 0.5), "flame": ([1.0, 0.55, 0.15, 1], 0.0, 1.0)})
PIV = {}

# the body: a pointed nose, a hump for the cockpit, wide shoulders over the two intakes, two jet pipes
loft([ring(z, rx, ry, cy, 20) for z, rx, ry, cy in [(9.2, 0.03, 0.03, 0.05), (8.3, 0.28, 0.30, 0.08), (6.8, 0.52, 0.58, 0.16), (5.2, 0.70, 0.80, 0.26), (3.2, 0.95, 0.90, 0.26), (1.2, 1.40, 0.82, 0.16), (-2.0, 1.55, 0.78, 0.12), (-5.2, 1.45, 0.74, 0.12), (-7.2, 1.25, 0.66, 0.14), (-8.3, 1.12, 0.58, 0.16)]][::-1],
     lambda i, j, c: "fdark" if c[2] > 7.6 else "fgrey", cap_start=True)
loft([ring(z, rx, ry, cy, 14) for z, rx, ry, cy in [(6.9, 0.02, 0.02, 0.72), (6.2, 0.34, 0.30, 0.86), (5.1, 0.44, 0.44, 0.98), (4.0, 0.42, 0.40, 0.94), (3.0, 0.26, 0.22, 0.80), (2.3, 0.02, 0.02, 0.66)]][::-1], "glass")
def plate(m, a, b, c, d=None):
    tri(m, a, b, c); tri(m, c, b, a)
    if d: tri(m, a, c, d); tri(m, d, c, a)
for s in (1, -1):
    # the wing, with the long sharp strake that runs forward from its root beside the cockpit
    secs = [airfoil((s * x, y, z), c, t, 7) for x, z, y, c, t in [(1.35, 1.3, 0.22, 5.3, 0.05), (4.2, -0.2, 0.22, 3.4, 0.045), (6.8, -1.6, 0.22, 1.7, 0.04)]]
    loft(secs, "fgrey", flip=s < 0, cap_end=True)
    plate("fgrey", (s * 0.62, 0.30, 5.9), (s * 2.0, 0.26, 1.3), (s * 0.9, 0.30, 1.3))
    tube("fdark", (s * 6.85, 0.22, -1.2), (s * 6.85, 0.22, -3.6), 0.09, 8)                                   # the rail on the wing tip
    for da in (0.0, 0.5): plate("dark", (s * 0.78, -0.42 + da * 0.0, 3.25), (s * 1.38, -0.42, 3.25), (s * 1.38, 0.2, 3.25), (s * 0.78, 0.2, 3.25))          # the intake's mouth
    # the fin: two of them, each leaning outward
    plate("fgrey", (s * 0.95, 0.70, -3.4), (s * 0.95, 0.70, -6.9), (s * 2.05, 3.55, -7.4), (s * 2.05, 3.55, -5.9))
    # the jet pipe, and the flame behind it when the engine is at full power
    ex = s * 0.58
    loft([ring(z, r, r, 0.16, 16, ex) for z, r in [(-8.2, 0.54), (-9.0, 0.44)]][::-1], "dark")
    part = "burn" + ("L" if s > 0 else "R")
    loft([ring(z, r, r, 0.16, 12, ex) for z, r in [(-8.9, 0.40), (-10.5, 0.34), (-12.4, 0.16), (-13.6, 0.02)]][::-1], "flame")
    # the tailplane: the whole of it turns
    part = "elev" + ("L" if s > 0 else "R")
    st = [(1.3, -5.7, 0.12, 3.0, 0.04), (4.3, -7.6, 0.08, 1.2, 0.04)]
    loft([airfoil((s * x, y, z), c, t, 6) for x, z, y, c, t in st], "fgrey", flip=s < 0, cap_end=True)
    PIV[part] = {"p": [s * 1.3, 0.12, -5.7 - 0.45 * 3.0], "a": [-1, 0, 0]}
    part = "airliner"
# the wheels
part = "gear"
tube("steel", (0.0, -0.4, 6.0), (0.0, -1.85, 6.0), 0.08)
for sx in (1.25, -1.25): tube("steel", (sx * 0.8, -0.4, -1.0), (sx, -1.85, -1.0), 0.1)
def wheel(name, xs, y, z, r, half):
    global part; part = name; PIV[name] = {"p": [0, y, z], "a": [1, 0, 0]}
    for x in xs:
        tube("tyre", (x - half, y, z), (x + half, y, z), r, 14)
        for dy, dz in ((r * 0.5, 0), (-r * 0.5, 0)): tube("white", (x - half - 0.01, y + dy, z + dz), (x + half + 0.01, y + dy, z + dz), r * 0.12, 6)
wheel("wheelN", (0.12, -0.12), -1.9, 6.0, 0.30, 0.08); wheel("wheelL", (1.25,), -1.9, -1.0, 0.38, 0.13); wheel("wheelR", (-1.25,), -1.9, -1.0, 0.38, 0.13)
part = "airliner"
# sink the model so its wheels rest 3.9 m under the point the simulator flies
YO = -1.62
for k in soup: soup[k] = ([(x, y + YO, z) for x, y, z in soup[k][0]], soup[k][1])
for n in PIV: PIV[n]["p"][1] = round(PIV[n]["p"][1] + YO, 4)
sys.argv = [sys.argv[0]] + (sys.argv[1:] or ["app/src/main/assets/fly/fighter.glb"])
exec(tail.replace('--preview', '--preview'))
