# Builds the Scuttler robot in Blender and renders its 4-frame walk cycle as transparent PNGs.
# Run: python scuttler.py OUTDIR
import bpy, math, sys, os
from mathutils import Vector

OUT = sys.argv[-1] if len(sys.argv) > 1 else '/tmp/scuttler'
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene

# ---------- materials ----------
def mat(name, color, metal=0.0, rough=0.4, emit=None, strength=0.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if coat: b.inputs['Coat Weight'].default_value = coat
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    return m
GREEN = mat('shell', (0.32, 0.85, 0.14), metal=0.35, rough=0.3, coat=0.7)
DARK = mat('dark', (0.03, 0.035, 0.05), metal=0.8, rough=0.35)
STEEL = mat('steel', (0.45, 0.47, 0.52), metal=1.0, rough=0.3)
VISOR = mat('visor', (0.01, 0.01, 0.02), metal=0.2, rough=0.05, coat=1.0)
EYE = mat('eye', (1, 0.05, 0.08), emit=(1, 0.0, 0.02), strength=3.5)
STRIPE = mat('stripe', (1.0, 0.75, 0.1), metal=0.3, rough=0.35)

def add(obj, m):
    obj.data.materials.append(m)
    for p in obj.data.polygons: p.use_smooth = True
    return obj

def sphere(loc, scale, m, seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc)
    o = bpy.context.object; o.scale = scale; return add(o, m)

def cyl_between(a, b, r, m):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=r, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    return add(o, m)

# ---------- static body (robot faces +X) ----------
body_parts = []
shell = sphere((0, 0, 0.6), (1.1, 0.8, 0.46), GREEN)             # armored dome
belly = sphere((0, 0, 0.5), (1.0, 0.74, 0.2), DARK)              # underside
band = sphere((0, 0, 0.58), (1.12, 0.82, 0.07), STRIPE)          # yellow hazard band
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.38, depth=0.14, location=(-0.15, 0, 1.0))
hatch = bpy.context.object; add(hatch, STEEL)
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.26, depth=0.1, location=(-0.15, 0, 1.08))
add(bpy.context.object, DARK)
bpy.ops.mesh.primitive_cube_add(location=(0.78, 0, 0.72))         # head / visor block
vis = bpy.context.object; vis.scale = (0.36, 0.5, 0.2); add(vis, VISOR)
bpy.ops.object.modifier_add(type='BEVEL'); vis.modifiers['Bevel'].width = 0.09; vis.modifiers['Bevel'].segments = 5
bpy.ops.mesh.primitive_cube_add(location=(1.1, 0, 0.75))          # glowing eye slit
slit = bpy.context.object; slit.scale = (0.06, 0.4, 0.075); add(slit, EYE)
eye = sphere((1.14, -0.08, 0.75), (0.16, 0.16, 0.16), EYE)
ant = cyl_between((-0.5, 0, 0.95), (-0.75, 0, 1.45), 0.025, STEEL)
tip = sphere((-0.75, 0, 1.48), (0.06, 0.06, 0.06), EYE)
for x in (-0.6, -0.2, 0.2):                                       # side vents
    bpy.ops.mesh.primitive_cube_add(location=(x, -0.76, 0.7)); v = bpy.context.object; v.scale = (0.09, 0.05, 0.03); add(v, DARK)
for x in (-0.85, 0.45):                                           # rivets
    sphere((x, -0.72, 0.6), (0.045, 0.045, 0.045), STEEL)

# ---------- legs: 3 per side, re-posed every frame ----------
legs = []
def build_legs(phase):
    for o in legs: bpy.data.objects.remove(o, do_unlink=True)
    legs.clear()
    for side in (-1, 1):
        for i, hx in enumerate((-0.55, 0.0, 0.55)):
            ph = phase + i * 2.1 + (0 if side < 0 else math.pi)
            lift = max(0.0, math.sin(ph)) * 0.25
            splay = (i - 1) * 0.55                                  # front legs reach forward, back legs back
            stride = math.cos(ph) * 0.3
            hip = (hx, side * 0.5, 0.55)
            knee = (hx + splay * 0.8 + stride * 0.5, side * 0.95, 1.05 + lift * 0.5)
            foot = (hx + splay * 1.3 + stride, side * 1.05, 0.04 + lift)
            legs.append(cyl_between(hip, knee, 0.12, DARK))
            legs.append(cyl_between(knee, foot, 0.1, STEEL))
            legs.append(sphere(knee, (0.16, 0.16, 0.16), GREEN, 24))
            legs.append(sphere(foot, (0.13, 0.13, 0.08), DARK, 16))

# ---------- lights ----------
def area(name, loc, energy, color, size):
    d = bpy.data.lights.new(name, 'AREA'); d.energy = energy; d.color = color; d.size = size
    o = bpy.data.objects.new(name, d); scn.collection.objects.link(o); o.location = loc
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector((0, 0, 0.6)) - Vector(loc)).to_track_quat('-Z', 'Y')
area('key', (3, -4, 5), 900, (1.0, 0.95, 0.88), 3)       # warm key from front-top
area('rim', (-4, 3, 3), 700, (0.45, 0.6, 1.0), 2)         # cool rim from behind
area('fill', (2, -5, 0.5), 320, (0.7, 0.75, 1.0), 4)      # soft fill
pl = bpy.data.lights.new('eyeglow', 'POINT'); pl.energy = 15; pl.color = (1, 0.15, 0.2)
po = bpy.data.objects.new('eyeglow', pl); scn.collection.objects.link(po); po.location = (1.25, 0, 0.75)

w = bpy.data.worlds.new('w'); scn.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.05, 0.06, 0.12, 1)
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.6

bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0))
bpy.data.objects.remove(bpy.context.object, do_unlink=True)  # (game draws its own shadow)

# ---------- camera: side view with a slight 3/4 tilt, orthographic ----------
cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = 3.9
cam = bpy.data.objects.new('cam', cd); scn.collection.objects.link(cam); scn.camera = cam
cam.location = (2.2, -9, 3.4)
cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = (Vector((0.0, 0, 0.55)) - cam.location).to_track_quat('-Z', 'Y')

r = scn.render
r.engine = 'CYCLES'; scn.cycles.device = 'CPU'; scn.cycles.samples = 64; scn.cycles.use_denoising = True
r.film_transparent = True
r.resolution_x, r.resolution_y = 300, 250
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
scn.view_settings.view_transform = 'AgX'; scn.view_settings.look = 'AgX - Punchy'

for f in range(4):
    build_legs(f / 4 * math.pi * 2)
    r.filepath = os.path.join(OUT, f'scuttler_{f}.png')
    bpy.ops.render.render(write_still=True)
print('done')
