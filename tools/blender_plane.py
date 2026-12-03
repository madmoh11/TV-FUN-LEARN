# Draws a twin-engine airliner in Blender, renders a picture of it and saves the model.
#
# In Blender: open the "Scripting" tab, press "Open", choose this file, then press the Run button (the triangle).
# Or from a command line:   blender --background --python blender_plane.py
#
# What it leaves in the folder named by OUT (your home folder unless changed below):
#   lamma_plane.png    the picture
#   lamma_plane.blend  the scene, to open and change
#   lamma_plane.glb    the model alone, for other programs
#
# The aircraft is a generic shape and carries no airline's name or emblem.
import bpy, bmesh, math, os
from mathutils import Vector

OUT = os.path.expanduser('~')          # where the files are written
RENDER = True                          # False: build the scene only
SAMPLES = 64                           # Cycles samples; more is cleaner and slower
GEAR_DOWN = False                      # True: wheels out, as on the approach
ENGINE = 'CYCLES'                      # 'CYCLES' works everywhere; 'EEVEE' is faster on a machine with a graphics card

# ---------------------------------------------------------------- a clean scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
coll = scene.collection


def material(name, rgb, metal=0.0, rough=0.45, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (rgb[0], rgb[1], rgb[2], 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        for key in ('Emission Color', 'Emission'):
            if key in b.inputs:
                b.inputs[key].default_value = (rgb[0], rgb[1], rgb[2], 1)
                break
        b.inputs['Emission Strength'].default_value = emit
    return m


WHITE = material('body white', (0.92, 0.93, 0.95), 0.0, 0.32)
GREY = material('wing grey', (0.62, 0.65, 0.69), 0.35, 0.38)
NAVY = material('tail navy', (0.03, 0.07, 0.20), 0.0, 0.35)
GOLD = material('stripe gold', (0.85, 0.62, 0.16), 0.3, 0.35)
METAL = material('engine metal', (0.75, 0.77, 0.80), 0.9, 0.25)
DARK = material('dark', (0.02, 0.02, 0.025), 0.2, 0.3)
GLASS = material('glass', (0.03, 0.05, 0.08), 0.6, 0.08)
TYRE = material('tyre', (0.015, 0.015, 0.015), 0.0, 0.85)
RED = material('light red', (1.0, 0.05, 0.03), 0, 0.3, 6.0)
GREEN = material('light green', (0.05, 1.0, 0.15), 0, 0.3, 6.0)

parts = []


def loft(name, rings, mat, caps=True, smooth=True):
    """A skin stretched over a row of rings; every ring has the same number of points."""
    bm = bmesh.new()
    rows = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rows[0])
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if len(rows) == 1:
        bm.faces.new(rows[0])          # a single flat piece
    elif caps:
        bm.faces.new(list(reversed(rows[0])))
        bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    if smooth:
        for p in me.polygons:
            p.use_smooth = len(p.vertices) == 4
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    parts.append(ob)
    return ob


def circle(y, cz, rx, rz, n=32, cx=0.0):
    return [Vector((cx + rx * math.sin(2 * math.pi * i / n), y, cz + rz * math.cos(2 * math.pi * i / n))) for i in range(n)]


def airfoil(chord, thick, n=9):
    """A wing section: x back along the chord from the leading edge, z up. Goes round once."""
    top, bot = [], []
    for i in range(n + 1):
        t = i / n
        x = (1 - math.cos(t * math.pi)) / 2          # points gather at the nose and the tail of the section
        half = thick * 5 * (0.2969 * math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4)
        camber = 0.02 * math.sin(x * math.pi)
        top.append((x * chord, (camber + half) * chord))
        bot.append((x * chord, (camber - half) * chord))
    return top + list(reversed(bot[1:-1]))


def surface(name, stations, mat, thick=0.11, upright=False):
    """A wing, tailplane or fin from stations of (span, leading edge back, height, chord, twist in degrees)."""
    rings = []
    for span, back, up, chord, twist in stations:
        ring = []
        for x, z in airfoil(chord, thick):
            c, s = math.cos(math.radians(twist)), math.sin(math.radians(twist))
            xr, zr = x * c + z * s, -x * s + z * c
            ring.append(Vector((zr, back + xr, span)) if upright else Vector((span, back + xr, up + zr)))
        rings.append(ring)
    return loft(name, rings, mat)


def mirror(ob):
    m = ob.modifiers.new('mirror', 'MIRROR')
    m.use_axis = (True, False, False)
    return ob


# ---------------------------------------------------------------- the fuselage
# The nose is at y = 0 and the tail at y = L; x is to the right and z is up.
L, R = 37.6, 1.98


def body(t):
    """Radius and centre height of the fuselage at a fraction t of its length."""
    if t < 0.13:
        k = t / 0.13
        return R * (1 - (1 - k) ** 2.2) ** 0.62, -0.42 * R * (1 - k) ** 1.6          # a rounded nose that droops a little
    if t > 0.70:
        k = (t - 0.70) / 0.30
        return R * (1 - k ** 1.7 * 0.90), 0.72 * R * k ** 1.5          # the tail narrows and sweeps up
    return R, 0.0


rings = []
for i in range(73):
    t = i / 72
    r, cz = body(t)
    rings.append(circle(t * L, cz, max(r, 0.02), max(r, 0.02), 40))
fus = loft('fuselage', rings, WHITE)

# the navy belly and the gold line along it, and the windscreen: by where each face lies
fus.data.materials.append(NAVY)
fus.data.materials.append(GOLD)
fus.data.materials.append(GLASS)
for p in fus.data.polygons:
    c = p.center
    r, cz = body(c.y / L)
    h = (c.z - cz) / max(r, 0.01)
    if h < -0.42:
        p.material_index = 1
    elif h < -0.34:
        p.material_index = 2
    if 1.15 < c.y < 2.75 and 0.18 < h < 0.62 and abs(c.x) > 0.1 and c.y / L < 0.13:
        p.material_index = 3

# cabin windows down each side
for i in range(46):
    y = 5.4 + i * 0.52
    if 17.0 < y < 18.4:
        continue          # the gap over the wing
    for side in (-1, 1):
        w = loft('window', [[Vector((side * (R + 0.012), y + a, 0.38 + b)) for a, b in ((0, 0), (0.24, 0), (0.24, 0.34), (0, 0.34))],
                            [Vector((side * (R - 0.03), y + a, 0.38 + b)) for a, b in ((0, 0), (0.24, 0), (0.24, 0.34), (0, 0.34))]], GLASS, True, False)

# ---------------------------------------------------------------- wings and tail
WY, WZ = 14.6, -0.95          # where the wing's leading edge meets the body
wing = mirror(surface('wing', [
    (0.0, WY - 0.6, WZ, 7.4, 2.5),
    (1.9, WY, WZ, 6.9, 2.5),
    (6.2, WY + 3.0, WZ + 0.46, 4.2, 1.5),
    (16.4, WY + 9.4, WZ + 1.55, 1.75, -1.0),
    (17.0, WY + 9.95, WZ + 1.72, 1.45, -1.0),
    (17.45, WY + 10.75, WZ + 2.6, 0.95, 0.0),          # the tip turns up into a winglet
    (17.6, WY + 11.6, WZ + 3.9, 0.45, 0.0)], GREY, 0.115))
tailplane = mirror(surface('tailplane', [
    (0.0, L - 6.6, 0.95, 3.9, -1.0), (0.9, L - 6.3, 1.0, 3.6, -1.0), (6.3, L - 2.5, 1.5, 1.35, -1.0)], GREY, 0.09))
fin = surface('fin', [
    (0.6, L - 9.6, 0, 6.3, 0), (1.9, L - 8.2, 0, 5.3, 0), (8.0, L - 2.9, 0, 2.0, 0)], NAVY, 0.10, True)
# a gold band across the fin
band = surface('fin band', [(4.3, L - 6.14, 0, 3.90, 0), (5.2, L - 5.36, 0, 3.40, 0)], GOLD, 0.108, True)

# ---------------------------------------------------------------- engines
EX, EY, EZ = 5.9, 12.6, -2.25          # an engine's centre line, and its intake


def engine(side):
    shape = [(0.0, 0.92), (0.25, 1.06), (1.0, 1.14), (2.3, 1.10), (3.3, 0.86), (3.9, 0.66)]
    loft('nacelle', [circle(EY + y, EZ, r, r, 28, side * EX) for y, r in shape], METAL, False)
    loft('intake lip', [circle(EY + 0.0, EZ, 0.92, 0.92, 28, side * EX), circle(EY + 0.12, EZ, 0.84, 0.84, 28, side * EX), circle(EY + 0.6, EZ, 0.82, 0.82, 28, side * EX)], DARK, False)
    loft('fan', [circle(EY + 0.6, EZ, 0.82, 0.82, 28, side * EX), circle(EY + 0.62, EZ, 0.25, 0.25, 28, side * EX)], DARK, False)
    loft('spinner', [circle(EY + 0.62, EZ, 0.25, 0.25, 16, side * EX), circle(EY + 0.42, EZ, 0.17, 0.17, 16, side * EX), circle(EY + 0.3, EZ, 0.02, 0.02, 16, side * EX)], WHITE)
    loft('exhaust', [circle(EY + 3.9, EZ, 0.66, 0.66, 20, side * EX), circle(EY + 4.5, EZ, 0.42, 0.42, 20, side * EX), circle(EY + 5.0, EZ, 0.1, 0.1, 20, side * EX)], DARK)
    # fan blades
    for k in range(18):
        a = k * 2 * math.pi / 18
        tip = Vector((side * EX + 0.8 * math.sin(a), EY + 0.5, EZ + 0.8 * math.cos(a)))
        hub = Vector((side * EX + 0.24 * math.sin(a), EY + 0.5, EZ + 0.24 * math.cos(a)))
        t = Vector((math.cos(a), 0, -math.sin(a)))
        loft('blade', [[hub - t * 0.05, hub + t * 0.05 + Vector((0, 0.07, 0)), tip + t * 0.11 + Vector((0, 0.1, 0)), tip - t * 0.09]], METAL, True, False)
    # the pylon that holds it under the wing
    loft('pylon', [[Vector((side * EX + dx, EY + y, z)) for dx in (-0.16, 0.16) for z in ((zt, zb) if dx < 0 else (zb, zt))]
                   for y, zb, zt in ((1.0, EZ + 1.0, EZ + 1.25), (2.6, EZ + 1.0, EZ + 1.75), (4.6, EZ + 0.6, EZ + 1.6))], GREY, True, False)


engine(-1)
engine(1)

# ---------------------------------------------------------------- wheels
def wheel(x, y, z, r=0.56, w=0.34):
    loft('tyre', [[Vector((x + dx, y + rr * math.sin(2 * math.pi * i / 20), z + rr * math.cos(2 * math.pi * i / 20))) for i in range(20)]
                  for dx, rr in ((-w / 2, r * 0.82), (-w / 3, r), (w / 3, r), (w / 2, r * 0.82))], TYRE)


def strut(x, y, top, bottom, r=0.11):
    loft('strut', [circle(y, 0, r, r, 10, x), circle(y, 0, r, r, 10, x)], METAL)
    ob = parts[-1]
    for v, z in zip(ob.data.vertices, [0] * 10 + [1] * 10):
        a = v.co
        ang = math.atan2(a.x - x, a.z)
        v.co = Vector((x + r * math.sin(ang), y + r * math.cos(ang) * 0.999, bottom + (top - bottom) * z))


if GEAR_DOWN:
    GZ = -4.35
    strut(0, 4.2, -1.6, GZ + 0.4)
    wheel(-0.24, 4.2, GZ + 0.4, 0.4, 0.24)
    wheel(0.24, 4.2, GZ + 0.4, 0.4, 0.24)
    for side in (-1, 1):
        strut(side * 3.8, 18.4, -1.3, GZ + 0.56, 0.15)
        for dy in (-0.62, 0.62):
            for dx in (-0.3, 0.3):
                wheel(side * 3.8 + dx, 18.4 + dy, GZ + 0.56)

# ---------------------------------------------------------------- the lights on the wing tips
for side, mat in ((-1, RED), (1, GREEN)):
    loft('tip light', [circle(WY + 10.05, WZ + 1.74, 0.06, 0.06, 8, side * 17.05), circle(WY + 10.2, WZ + 1.74, 0.09, 0.09, 8, side * 17.08), circle(WY + 10.4, WZ + 1.74, 0.03, 0.03, 8, side * 17.05)], mat)

# sharp where the shape turns sharply, smooth elsewhere
for ob in parts:
    if any(p.use_smooth for p in ob.data.polygons):
        m = ob.modifiers.new('edges', 'EDGE_SPLIT')
        m.split_angle = math.radians(38)

# everything hangs from one handle, so the whole aircraft can be moved and turned together
plane = bpy.data.objects.new('aircraft', None)
coll.objects.link(plane)
for ob in parts:
    ob.parent = plane
plane.location = (0, -L / 2, 0)
plane.rotation_euler = (math.radians(4), math.radians(-9), 0)          # a little nose-up, in a gentle left bank

# ---------------------------------------------------------------- sky, sun and camera
world = bpy.data.worlds.new('sky')
scene.world = world
world.use_nodes = True
nt = world.node_tree
bg = nt.nodes.get('Background')
ramp = nt.nodes.new('ShaderNodeValToRGB')
coord = nt.nodes.new('ShaderNodeTexCoord')
split = nt.nodes.new('ShaderNodeSeparateXYZ')          # how far up the sky each direction looks
ramp.color_ramp.elements[0].position = 0.0
ramp.color_ramp.elements[0].color = (0.62, 0.76, 0.92, 1)          # pale at the horizon
ramp.color_ramp.elements[1].position = 0.55
ramp.color_ramp.elements[1].color = (0.08, 0.25, 0.62, 1)          # deep blue overhead
nt.links.new(coord.outputs['Generated'], split.inputs['Vector'])
nt.links.new(split.outputs['Z'], ramp.inputs['Fac'])
nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
bg.inputs['Strength'].default_value = 0.9

sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
sun.data.energy = 2.6
sun.data.angle = math.radians(1.5)
sun.rotation_euler = (math.radians(52), math.radians(8), math.radians(-38))
coll.objects.link(sun)

aim = bpy.data.objects.new('aim', None)
aim.location = (0, 0.5, 0.8)
coll.objects.link(aim)
cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
cam.data.lens = 58
cam.data.clip_end = 2000
cam.location = (-52, -60, 11)          # ahead of the aircraft and to its left, a little above
track = cam.constraints.new('TRACK_TO')
track.target = aim
track.track_axis = 'TRACK_NEGATIVE_Z'
track.up_axis = 'UP_Y'
coll.objects.link(cam)
scene.camera = cam

# ---------------------------------------------------------------- the picture
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
scene.render.filepath = os.path.join(OUT, 'lamma_plane.png')
scene.render.image_settings.file_format = 'PNG'
if ENGINE == 'EEVEE':
    for name in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
        try:
            scene.render.engine = name
            break
        except TypeError:
            pass
else:
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = SAMPLES
    try:
        scene.cycles.use_denoising = True
    except Exception:
        pass
try:
    scene.view_settings.view_transform = 'Standard'          # colours as they were chosen
except TypeError:
    pass

try:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'lamma_plane.blend'))
except Exception as e:
    print('could not save the scene:', e)
try:
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'lamma_plane.glb'), export_apply=True)
except Exception as e:
    print('could not save the model:', e)
if RENDER:
    try:
        bpy.ops.render.render(write_still=True)
        print('picture saved:', scene.render.filepath)
    except Exception as e:
        print('could not draw the picture:', e)
print('done. Files are in', OUT)
