# Builds every defense (6 types x 3 tiers) from Quaternius Cyberpunk Game Kit + Sci-Fi Essentials Kit parts,
# renders base / swiveling head layers as transparent sprites, and writes towers3d.json with the layout the game needs.
# usage: python defenses.py [type,type...]
import bpy, math, os, sys, json
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
from PIL import Image

# Paths: set QUATERNIUS_DIR to the folder holding the unzipped packs (see tools/README.md)
Q = os.path.expanduser(os.environ.get('QUATERNIUS_DIR', '~/quaternius'))
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CP = os.path.join(Q, 'Cyberpunk Game Kit - Quaternius') + '/'
SF = os.path.join(Q, 'scifi', 'glTF') + '/'
OUT = os.path.join(REPO, 'assets', 'towers3d')
RAW = os.path.join(Q, 'raw_defenses')
os.makedirs(OUT, exist_ok=True); os.makedirs(RAW, exist_ok=True)
RX = RY = 440

# ---------------------------------------------------------------- helpers
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def imp(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in list(new):
        if o.type in ('CAMERA', 'LIGHT') or o.name.startswith('Icosphere'):
            bpy.data.objects.remove(o, do_unlink=True); new.remove(o)
    return new

def group(objs, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    """parent a set of imported objects to an empty so they move together"""
    e = bpy.data.objects.new('grp', None); bpy.context.scene.collection.objects.link(e)
    for o in objs:
        if o.parent is None: o.parent = e
    e.location = loc; e.rotation_euler = rot; e.scale = (scale,) * 3
    bpy.context.view_layer.update()
    return e

def meshes(objs):
    out = []
    for o in objs:
        if o.type == 'MESH': out.append(o)
        out += [c for c in o.children_recursive if c.type == 'MESH']
    return list(dict.fromkeys(out))

def mat(name, color, metal=0.0, rough=0.4, emit=None, strength=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    return m

def recolor(objs, mapping):
    """mapping: material-name substring -> (color, metal, rough, emit, strength). Copies materials so nothing else changes."""
    for o in meshes(objs):
        for i, slot in enumerate(o.material_slots):
            m = slot.material
            if not m: continue
            for key, spec in mapping.items():
                if key.lower() in m.name.lower():
                    m2 = m.copy(); o.material_slots[i].material = m2
                    b = next((n for n in m2.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
                    if not b: break
                    col, metal, rough = spec[0], spec[1], spec[2]
                    for l in list(b.inputs['Base Color'].links): m2.node_tree.links.remove(l)
                    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
                    if len(spec) > 3 and spec[3]:
                        b.inputs['Emission Color'].default_value = (*spec[3], 1); b.inputs['Emission Strength'].default_value = spec[4]
                    break

def prim(kind, loc, scale, m, rot=(0, 0, 0), **kw):
    getattr(bpy.ops.mesh, 'primitive_' + kind + '_add')(location=loc, rotation=rot, **kw)
    o = bpy.context.object; o.scale = scale; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o

def cyl(a, b, r, m, verts=24):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o

def bounds(objs):
    dg = bpy.context.evaluated_depsgraph_get(); pts = []
    for o in meshes(objs):
        oe = o.evaluated_get(dg); m = oe.to_mesh(); pts += [oe.matrix_world @ v.co for v in m.vertices]; oe.to_mesh_clear()
    lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
    return lo, hi

COPPER = lambda: mat('copper', (0.85, 0.45, 0.18), 1.0, 0.28)
STEEL = lambda: mat('steel', (0.55, 0.58, 0.64), 1.0, 0.3)
DARK = lambda: mat('dark', (0.04, 0.045, 0.06), 0.7, 0.35)

# ---------------------------------------------------------------- scene: lights, camera, render
def lights_and_render():
    scn = bpy.context.scene
    def area(name, loc, energy, color, size):
        d = bpy.data.lights.new(name, 'AREA'); d.energy = energy; d.color = color; d.size = size
        o = bpy.data.objects.new(name, d); scn.collection.objects.link(o); o.location = loc
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector((0, 0, 0.5)) - Vector(loc)).to_track_quat('-Z', 'Y')
    area('key', (-4, -6, 7), 1400, (1.0, 0.95, 0.88), 4)
    area('rim', (5, 5, 4), 1000, (0.45, 0.6, 1.0), 3)
    area('fill', (-5, -3, 0.5), 350, (0.75, 0.8, 1.0), 5)
    w = bpy.data.worlds.new('w'); scn.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.06, 0.07, 0.13, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.8
    r = scn.render
    r.engine = 'CYCLES'; scn.cycles.device = 'CPU'; scn.cycles.samples = 48; scn.cycles.use_denoising = True
    r.film_transparent = True; r.resolution_x, r.resolution_y = RX, RY
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    scn.view_settings.view_transform = 'AgX'; scn.view_settings.look = 'AgX - Medium High Contrast'

def camera(lo, hi, yaw_deg=300, pitch=0.16):
    scn = bpy.context.scene
    c = (lo + hi) / 2; size = max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z)
    cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = size * 1.35
    cam = bpy.data.objects.new('cam', cd); scn.collection.objects.link(cam); scn.camera = cam
    yaw = math.radians(yaw_deg); dist = size * 6
    cam.location = c + Vector((math.sin(yaw) * dist, -math.cos(yaw) * dist, math.tan(pitch) * dist))
    cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = (c - cam.location).to_track_quat('-Z', 'Y')
    bpy.context.view_layer.update()
    return cam

def proj(cam, p):
    v = world_to_camera_view(bpy.context.scene, cam, Vector(p))
    return (v.x * RX, (1 - v.y) * RY)

def render_layer(show, all_objs, path):
    keep = set(meshes(show))
    for o in meshes(all_objs): o.hide_render = o not in keep
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for o in meshes(all_objs): o.hide_render = False

# ---------------------------------------------------------------- building blocks
def turret(kind, ceiling=False, head_colors=None, base_colors=None):
    """Cyberpunk kit turret: returns (base_objs, head_objs, pivot). Barrel points -Y (screen right in our camera)."""
    objs = imp(CP + f'Enemies/Turret_{kind}.gltf')
    base = [o for o in objs if o.name.endswith('_Base')]; head = [o for o in objs if o.name.endswith('_Top')]
    if head_colors: recolor(head, head_colors)
    if base_colors: recolor(base, base_colors)
    lo, hi = bounds(head); pivot = Vector(((lo.x + hi.x) / 2, 0.0, (lo.z + hi.z) / 2))
    if ceiling:   # hang it upside down: rotate 180 degrees around the barrel axis
        R = Matrix.Rotation(math.pi, 4, 'Y')
        for o in objs: o.matrix_world = R @ o.matrix_world
        pivot = R @ pivot
        bpy.context.view_layer.update()
    return base, head, pivot

def ceiling_plate():
    return [prim('cylinder', (0, 0, -0.02), (0.36, 0.36, 0.04), mat('plate', (0.22, 0.24, 0.3), 0.9, 0.4), vertices=40)]

def gun(name, at, scale=1.0):
    objs = imp(SF + name + '.gltf')
    g = group(objs, loc=at, rot=(0, 0, math.pi / 2), scale=scale)   # barrel (-X) now points -Y = forward
    lo, hi = bounds(objs)
    muzzle = Vector(((lo.x + hi.x) / 2, lo.y, (lo.z + hi.z) / 2 + (hi.z - lo.z) * 0.12))
    return objs, muzzle

# ---------------------------------------------------------------- the 18 designs
def build(type_, tier):
    """returns dict: base (objs), head (objs or []), pivot (Vector|None), anchor (Vector contact point), muzzle, orbs, frames (callables)"""
    D = {'head': [], 'pivot': None, 'muzzle': None, 'orbs': [], 'frames': None}
    if type_ == 'guard':
        objs = imp(CP + 'Character/Character.gltf')
        for o in list(objs):
            if o.name == 'Sword': objs.remove(o); bpy.data.objects.remove(o, do_unlink=True)
        arm = next(o for o in objs if o.type == 'ARMATURE')
        recolor(objs, [
            {'Main': ((0.1, 0.28, 0.75), 0.2, 0.45), 'Accent_Dark': ((0.05, 0.08, 0.2), 0.3, 0.5), 'Accent': ((1.0, 0.78, 0.12), 0.3, 0.4)},
            {'Main': ((0.07, 0.075, 0.09), 0.5, 0.4), 'Accent_Dark': ((0.02, 0.02, 0.03), 0.5, 0.4), 'Accent': ((0.15, 0.35, 0.85), 0.4, 0.35)},
            {'Main': ((1.0, 0.72, 0.2), 1.0, 0.25), 'Accent_Dark': ((0.15, 0.17, 0.22), 0.9, 0.3), 'Accent': ((0.25, 0.85, 1.0), 0.2, 0.3, (0.2, 0.8, 1.0), 3.0)},
        ][tier - 1])
        if tier == 3: arm.scale = (1.12,) * 3
        gname = ['Gun_Pistol', 'Gun_Rifle', 'Gun_Sniper'][tier - 1]
        holder = {}
        def pose(action, frame):
            act = bpy.data.actions[action]
            if not arm.animation_data: arm.animation_data_create()
            arm.animation_data.action = act
            try:
                if act.slots: arm.animation_data.action_slot = act.slots[0]
            except Exception: pass
            bpy.context.scene.frame_set(frame); bpy.context.view_layer.update()
            hand = arm.matrix_world @ arm.pose.bones['Weapon'].head
            if 'gun' in holder:
                for o in holder['gun']: bpy.data.objects.remove(o, do_unlink=True)
                bpy.data.objects.remove(holder['grp'], do_unlink=True)
            g, muzzle = gun(gname, hand, 0.9 if tier < 3 else 0.75)
            holder['gun'] = g; holder['grp'] = g[0].parent; holder['muzzle'] = muzzle
            return objs + g + [holder['grp']]
        D['frames'] = [lambda: pose('Idle_Gun_Pointing', 10), lambda: pose('Idle_Gun_Shoot', 3)]
        D['base'] = pose('Idle_Gun_Pointing', 10)
        D['anchor'] = Vector((0, 0, 0)); D['muzzle'] = holder['muzzle']
        D['muzzle_fn'] = lambda: holder['muzzle']
        # guards stand on a small sandbag/plate platform
        D['base'] += [prim('cylinder', (0, 0, -0.03), (0.42, 0.42, 0.03), DARK(), vertices=40)]
        D['anchor'] = Vector((0, 0, -0.06))
    elif type_ == 'tesla':
        tele = imp(CP + 'Enemies/Turret_Teleporter.gltf')
        recolor(tele, {'Orange': ((0.55, 0.3, 0.95), 0.4, 0.35, (0.5, 0.25, 1.0), 2.0)})
        parts = list(tele); cu = COPPER(); st = STEEL()
        coils = [[(0, 0)], [(0.24, 0), (-0.24, 0)], [(0, 0)]][tier - 1]
        H = [0.95, 0.85, 1.35][tier - 1]
        for (cx, cy) in coils:
            n = 9 if tier < 3 else 7
            for k in range(n):
                z = 0.25 + k * (H - 0.45) / n
                parts.append(prim('torus', (cx, cy, z), (1, 1, 1), cu, major_radius=0.16 if tier != 3 else 0.2, minor_radius=0.045))
            parts.append(cyl((cx, cy, 0.18), (cx, cy, H), 0.045, st))
            if tier < 3: parts.append(prim('torus', (cx, cy, H - 0.06), (1, 1, 1), st, major_radius=0.12, minor_radius=0.03))
            D['orbs'].append(Vector((cx, cy, H + 0.06)))
        if tier == 2: parts.append(cyl((0.24, 0, H - 0.2), (-0.24, 0, H - 0.2), 0.03, st))
        if tier == 3:
            for k, (z, r) in enumerate([(0.55, 0.42), (0.95, 0.34), (1.25, 0.26)]):
                parts.append(prim('torus', (0, 0, z), (1, 1, 1), mat('ring', (0.95, 0.75, 0.3), 1.0, 0.2), major_radius=r, minor_radius=0.05))
            D['orbs'][0] = Vector((0, 0, H + 0.12))
        D['base'] = parts; D['anchor'] = Vector((0, 0, 0))
    elif type_ == 'sprinkler':
        parts = ceiling_plate(); st = STEEL()
        if tier == 1:
            parts.append(cyl((0, 0, 0), (0, 0, -0.35), 0.05, st))
            parts.append(prim('cylinder', (0, 0, -0.38), (0.26, 0.26, 0.05), mat('chrome', (0.85, 0.87, 0.92), 1.0, 0.12), vertices=32))
            for a in range(8):
                ang = a / 8 * math.tau
                parts.append(cyl((0, 0, -0.4), (math.cos(ang) * 0.24, math.sin(ang) * 0.24, -0.47), 0.018, st))
            parts.append(prim('uv_sphere', (0, 0, -0.43), (0.06, 0.06, 0.05), mat('glass', (0.3, 0.8, 1.0), 0.0, 0.1, (0.2, 0.7, 1.0), 1.5)))
        else:
            tank = imp(CP + ('Pickups and Objects/Tank.gltf' if tier == 2 else 'Pickups and Objects/Pickup_Tank.gltf'))
            if tier == 2: recolor(tank, {'Orange': ((0.95, 0.95, 0.97), 0.2, 0.3), 'Brown': ((0.95, 0.8, 0.15), 0.3, 0.35)})
            else: recolor(tank, {'Green': ((0.4, 0.9, 1.0), 0.0, 0.1, (0.2, 0.85, 1.0), 3.0), 'Brown': ((0.25, 0.55, 0.85), 0.6, 0.3), 'Orange': ((0.25, 0.55, 0.85), 0.6, 0.3)})
            lo, hi = bounds(tank); s = 0.75 / max(hi.z - lo.z, 0.01)
            g = group(tank, loc=(-(lo.x + hi.x) / 2 * s, -(lo.y + hi.y) / 2 * s, -0.06 - hi.z * s), scale=s); parts += tank + [g]
            parts.append(cyl((0, 0, -0.85), (0, 0, -1.0), 0.08, st))
            parts.append(prim('cone', (0, 0, -1.04), (0.16, 0.16, 0.08), mat('nozzle', (0.75, 0.78, 0.85), 1.0, 0.2), vertices=24))
            if tier == 3:
                for a in range(10):
                    ang = a / 10 * math.tau
                    parts.append(prim('cone', (math.cos(ang) * 0.3, math.sin(ang) * 0.3, -0.82), (0.05, 0.05, 0.12), mat('ice', (0.85, 0.97, 1.0), 0.0, 0.05, (0.6, 0.9, 1.0), 0.6), rot=(math.pi, 0, 0)))
        D['base'] = parts; D['anchor'] = Vector((0, 0, 0))
    elif type_ in ('laser', 'railgun'):
        if type_ == 'laser':
            kind = ['Gun', 'GunDouble', 'Cannon'][tier - 1]
            hc = [{'LightGrey': ((0.55, 0.03, 0.06), 0.6, 0.3)}, {'LightGrey': ((0.55, 0.03, 0.06), 0.6, 0.3), 'Grey': ((0.18, 0.03, 0.05), 0.7, 0.3)},
                  {'LightGrey': ((0.3, 0.08, 0.65), 0.7, 0.25, (0.45, 0.15, 1.0), 0.6), 'Grey': ((0.1, 0.04, 0.22), 0.7, 0.3)}][tier - 1]
            base, head, pivot = turret(kind, ceiling=True, head_colors=hc, base_colors={'Orange': ((0.9, 0.25, 0.3), 0.3, 0.4, (1, 0.2, 0.3), 1.5)})
            lo, hi = bounds(head); D['muzzle'] = Vector(((lo.x + hi.x) / 2, lo.y, (lo.z + hi.z) / 2))
        else:
            base, head0, pivot = turret('Gun', ceiling=True, base_colors={'Orange': ((0.3, 0.6, 1.0), 0.3, 0.4, (0.3, 0.6, 1.0), 2.0)})
            for o in head0: bpy.data.objects.remove(o, do_unlink=True)
            g, muz = gun('Gun_Sniper', (0, 0.25, -0.32), [1.0, 1.1, 1.2][tier - 1])
            ring = mat('coil', (0.05, 0.2, 0.6), 0.7, 0.25, (0.1, 0.45, 1.0), [0.8, 1.2, 1.6][tier - 1]) if tier < 3 else mat('coil', (0.75, 0.5, 0.1), 1.0, 0.2, (1.0, 0.75, 0.3), 1.2)
            lo, hi = bounds(g)
            coils = []
            for k in range([3, 5, 7][tier - 1]):
                y = hi.y - 0.25 - k * 0.17
                if y < lo.y + 0.15: break
                coils.append(prim('torus', (0, y, (lo.z + hi.z) / 2 + 0.02), (1, 1, 1), ring, rot=(math.pi / 2, 0, 0), major_radius=0.07, minor_radius=0.02))
            if tier == 3: recolor(g, {'': ((0.7, 0.48, 0.12), 1.0, 0.3)})
            head = g + [g[0].parent] + coils
            mount = cyl((0, 0, -0.05), (0, 0, -0.3), 0.07, STEEL())
            base = base + [mount]
            pivot = Vector((0, 0.1, -0.32)); D['muzzle'] = muz
        D['base'] = base + ceiling_plate(); D['head'] = head; D['pivot'] = pivot; D['anchor'] = Vector((0, 0, 0))
    elif type_ == 'rocket':
        kind = ['Cannon', 'Cannon', 'GunDouble'][tier - 1]
        hc = {'LightGrey': ((0.3, 0.75, 0.35), 0.3, 0.35), 'Grey': ((0.12, 0.3, 0.14), 0.5, 0.35)} if tier < 3 else {'LightGrey': ((0.12, 0.13, 0.16), 0.7, 0.3), 'Grey': ((0.95, 0.75, 0.15), 0.6, 0.3)}
        base, head, pivot = turret(kind, head_colors=hc, base_colors={'Orange': ((1.0, 0.5, 0.15), 0.3, 0.4)})
        if tier >= 2:   # missile racks on both sides of the launcher
            lo, hi = bounds(head); body = mat('rack', (0.06, 0.2, 0.08) if tier == 2 else (0.05, 0.05, 0.06), 0.6, 0.35)
            tipm = mat('tip', (0.7, 0.05, 0.03), 0.3, 0.3, (1, 0.15, 0.05), 0.6); tube = mat('tube', (0.02, 0.02, 0.025), 0.5, 0.4)
            rows = 1 if tier == 2 else 2
            for side in (-1, 1):
                cx = side * ((hi.x - lo.x) / 2 + 0.1); cz = (lo.z + hi.z) / 2; ry = (lo.y + hi.y) / 2
                head.append(prim('cube', (cx, ry, cz), (0.1, (hi.y - lo.y) * 0.4, 0.07 * rows + 0.03), body))
                for r in range(rows):
                    for k in range(2):
                        z = cz + (r - (rows - 1) / 2) * 0.12; x = cx + (k - 0.5) * 0.09
                        head.append(cyl((x, ry - (hi.y - lo.y) * 0.4 - 0.005, z), (x, ry - (hi.y - lo.y) * 0.4 + 0.05, z), 0.04, tube))
                        head.append(prim('cone', (x, ry - (hi.y - lo.y) * 0.4 - 0.02, z), (0.032, 0.032, 0.05), tipm, rot=(math.pi / 2, 0, 0)))
        lo, hi = bounds(head); D['muzzle'] = Vector(((lo.x + hi.x) / 2, lo.y, (lo.z + hi.z) / 2))
        D['base'] = base; D['head'] = head; D['pivot'] = pivot; D['anchor'] = Vector((0, 0, 0))
    return D

# target height (world px) of the whole defense, per type and tier
HEIGHT = {'guard': [70, 72, 82], 'tesla': [70, 66, 92], 'sprinkler': [34, 40, 44], 'laser': [36, 38, 44], 'railgun': [34, 36, 40], 'rocket': [44, 46, 48]}
CEIL = {'sprinkler', 'laser', 'railgun'}

def run(types):
    meta_path = os.path.join(OUT, 'towers3d.json')
    meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
    for t in types:
        for tier in (1, 2, 3):
            reset(); lights_and_render()
            D = build(t, tier)
            every = D['base'] + D['head']
            lo, hi = bounds(every); cam = camera(lo, hi)
            key = f'{t}_{tier - 1}'
            frames = D['frames'] or [None]
            raws = []
            for fi, fn in enumerate(frames):
                if fn:
                    D['base'] = fn(); every = D['base'] + D['head']
                render_layer(D['base'], every, f'{RAW}/{key}_base{fi}.png'); raws.append(f'{RAW}/{key}_base{fi}.png')
            if D['head']: render_layer(D['head'], every, f'{RAW}/{key}_head.png')
            anchor = proj(cam, D['anchor'])
            # crop the base: union over frames, keep the anchor inside
            ims = [Image.open(p) for p in raws]
            boxes = [im.getchannel('A').point(lambda a: 255 if a > 12 else 0).getbbox() for im in ims]
            x0 = min(b[0] for b in boxes) - 2; y0 = min(b[1] for b in boxes) - 2; x1 = max(b[2] for b in boxes) + 2; y1 = max(b[3] for b in boxes) + 2
            if t in CEIL: y0 = min(y0, int(anchor[1]))
            else: y1 = max(y1, int(anchor[1]) + 1)
            hbox = None
            if D['head']:
                hi_im = Image.open(f'{RAW}/{key}_head.png'); hbox = hi_im.getchannel('A').point(lambda a: 255 if a > 12 else 0).getbbox()
                hbox = (hbox[0] - 2, hbox[1] - 2, hbox[2] + 2, hbox[3] + 2)
            tot_top = min(y0, hbox[1]) if hbox else y0; tot_bot = max(y1, hbox[3]) if hbox else y1
            s = (2 * HEIGHT[t][tier - 1]) / (tot_bot - tot_top)   # texture px per raw px (textures are 2x world px)
            def save(im, box, name):
                c = im.crop(box); w, h = max(1, round(c.width * s)), max(1, round(c.height * s))
                c.resize((w, h), Image.LANCZOS).save(f'{OUT}/{name}.png', optimize=True); return w, h
            m = {}
            for fi, im in enumerate(ims):
                w, h = save(im, (x0, y0, x1, y1), f'{key}_base{fi}')
            m['base'] = {'w': w, 'h': h, 'ax': (anchor[0] - x0) / (x1 - x0), 'ay': (anchor[1] - y0) / (y1 - y0), 'frames': len(ims)}
            W = lambda p: [round((p[0] - anchor[0]) * s / 2, 2), round((p[1] - anchor[1]) * s / 2, 2)]   # world px offset from the anchor
            if D['head']:
                pv = proj(cam, D['pivot']); w, h = save(hi_im, hbox, f'{key}_head')
                m['head'] = {'w': w, 'h': h, 'px': (pv[0] - hbox[0]) / (hbox[2] - hbox[0]), 'py': (pv[1] - hbox[1]) / (hbox[3] - hbox[1]), 'at': W(pv)}
            mz = D.get('muzzle_fn', lambda: D['muzzle'])()
            if mz is not None: m['muzzle'] = W(proj(cam, mz))
            if D['orbs']: m['orbs'] = [W(proj(cam, o)) for o in D['orbs']]
            meta[key] = m
            print('TOWER', key, m)
            json.dump(meta, open(meta_path, 'w'), indent=1)

if __name__ == '__main__':
    arg = sys.argv[-1]
    run(arg.split(',') if not arg.endswith('.py') else ['guard', 'sprinkler', 'tesla', 'laser', 'rocket', 'railgun'])
