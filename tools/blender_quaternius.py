# Render Quaternius models to transparent sprite frames.
# usage: python qrender.py preview  |  python qrender.py sprites
import bpy, math, os, sys
from mathutils import Vector

# Paths: set QUATERNIUS_DIR to the folder holding the unzipped packs (see tools/README.md)
Q = os.path.expanduser(os.environ.get('QUATERNIUS_DIR', '~/quaternius'))
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MECH = os.path.join(Q, 'mech', 'Animated Mech Pack - March 2021', 'Blends', '{}.blend')
SCIFI = os.path.join(Q, 'scifi', 'glTF', '{}.gltf')

def load(name):
    if name.startswith('Enemy_'):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=SCIFI.format(name)); add_emissive()
    else:
        bpy.ops.wm.open_mainfile(filepath=MECH.format(name))
    for o in list(bpy.data.objects):
        if o.type in ('CAMERA', 'LIGHT') or o.name.startswith('Icosphere'):
            bpy.data.objects.remove(o, do_unlink=True)
    for o in bpy.data.objects:
        if o.type == 'MESH':
            for p in o.data.polygons: p.use_smooth = p.use_smooth   # keep authoring
    return bpy.context.scene

def set_action(name):
    act = bpy.data.actions.get(name)
    for o in bpy.data.objects:
        if o.type == 'ARMATURE' and act:
            if not o.animation_data: o.animation_data_create()
            o.animation_data.action = act
            try:
                if act.slots: o.animation_data.action_slot = act.slots[0]
            except Exception: pass
    return act

def mesh_bounds(scn, frames=None):
    """bounds of the visible meshes, ignoring the 0.5% most extreme vertices on each axis"""
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for f in (frames or [scn.frame_current]):
        scn.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
        for o in scn.objects:
            if o.type != 'MESH' or o.hide_render: continue
            oe = o.evaluated_get(dg); m = oe.to_mesh()
            pts += [oe.matrix_world @ v.co for v in m.vertices]
            oe.to_mesh_clear()
    lo, hi = Vector(), Vector()
    for i in range(3):
        a = sorted(p[i] for p in pts); k = int(len(a) * 0.005)
        lo[i], hi[i] = a[k], a[-1 - k]
    return lo, hi

def add_emissive():
    """the Sci-Fi kit glTFs don't link their glow textures; hook them up so eyes and lights glow"""
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        nt = m.node_tree; bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        tex = next((n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image and 'BaseColor' in n.image.name), None)
        if not bsdf or not tex: continue
        large = 'Large' in tex.image.name
        img = bpy.data.images.load(f'{Q}/scifi/Textures/T_Enemies{"_Large" if large else ""}_Emissive.png')
        e = nt.nodes.new('ShaderNodeTexImage'); e.image = img
        uv = tex.inputs['Vector'].links[0].from_socket if tex.inputs['Vector'].links else None
        if uv: nt.links.new(uv, e.inputs['Vector'])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1.0
        nt.links.new(e.outputs['Color'], mix.inputs['A']); mix.inputs['B'].default_value = (1.0, 0.12, 0.12, 1)   # enemy red glow
        nt.links.new(mix.outputs['Result'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 4.0

def setup_render(scn, res):
    for l in [l for l in bpy.data.objects if l.type == 'LIGHT']: bpy.data.objects.remove(l, do_unlink=True)
    def area(name, loc, energy, color, size):
        d = bpy.data.lights.new(name, 'AREA'); d.energy = energy; d.color = color; d.size = size
        o = bpy.data.objects.new(name, d); scn.collection.objects.link(o); o.location = loc
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector((0, 0, 1)) - Vector(loc)).to_track_quat('-Z', 'Y')
    area('key', (6, -10, 12), 3500, (1.0, 0.95, 0.88), 6)
    area('rim', (-9, 8, 7), 2600, (0.45, 0.6, 1.0), 5)
    area('fill', (4, -12, 2), 900, (0.75, 0.8, 1.0), 8)
    w = bpy.data.worlds.new('w'); scn.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.06, 0.07, 0.13, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.8
    r = scn.render
    r.engine = 'CYCLES'; scn.cycles.device = 'CPU'; scn.cycles.samples = 40; scn.cycles.use_denoising = True
    r.film_transparent = True; r.resolution_x, r.resolution_y = res
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    scn.view_settings.view_transform = 'AgX'; scn.view_settings.look = 'AgX - Medium High Contrast'

def camera(scn, lo, hi, yaw_deg, pitch=0.18, margin=1.12):
    c = (lo + hi) / 2; size = max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z)
    cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = size * margin
    cam = bpy.data.objects.new('cam', cd); scn.collection.objects.link(cam); scn.camera = cam
    yaw = math.radians(yaw_deg); dist = size * 4
    cam.location = c + Vector((math.sin(yaw) * dist, -math.cos(yaw) * dist, math.tan(pitch) * dist))
    cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = (c - cam.location).to_track_quat('-Z', 'Y')
    return cam

if sys.argv[-1] == 'preview':
    os.makedirs(os.path.join(Q, 'prev'), exist_ok=True)
    only = sys.argv[-2].split(',') if len(sys.argv) > 2 and sys.argv[-2] != 'qrender.py' else None
    for name, act in [('George', 'Walk'), ('Leela', 'Walk'), ('Mike', 'Walk'), ('Stan', 'Walk'), ('Enemy_EyeDrone', 'Idle'), ('Enemy_QuadShell', 'Walk'), ('Enemy_Trilobite', 'Walk')]:
        if only and name not in only: continue
        scn = load(name); set_action(act); scn.frame_set(3)
        lo, hi = mesh_bounds(scn); setup_render(scn, (220, 220))
        for k, yaw in enumerate([0, 90, 180, 270]):
            camera(scn, lo, hi, yaw)
            scn.render.filepath = os.path.join(Q, 'prev', f'{name}_{k}.png')
            bpy.ops.render.render(write_still=True)
    print('done')

# ---------------- game sprites ----------------
# game type: (model, action, height in world px, [first, last] frame range)
SPRITES = {
    'scuttler': ('Enemy_QuadShell', 'Walk', 40, None),
    'runner':   ('Enemy_Trilobite', 'Run', 50, None),
    'drone':    ('Enemy_EyeDrone', 'Idle', 44, None),
    'brute':    ('Mike', 'Walk', 84, None),
    'boss':     ('George', 'Walk', 128, None),
}
N = 8
if sys.argv[-1] == 'sprites':
    from PIL import Image
    out = os.path.join(REPO, 'assets', 'bots3d'); tmp = os.path.join(Q, 'raw_bots')
    os.makedirs(out, exist_ok=True); os.makedirs(tmp, exist_ok=True)
    only = sys.argv[-2].split(',') if sys.argv[-2] != 'qrender.py' else list(SPRITES)
    sizes = {}
    for typ in only:
        model, act_name, H, _ = SPRITES[typ]
        scn = load(model); act = set_action(act_name)
        f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
        frames = [round(f0 + (f1 - f0) * i / N) for i in range(N)]
        lo, hi = mesh_bounds(scn, frames)
        setup_render(scn, (420, 420))
        camera(scn, lo, hi, 300, pitch=0.16, margin=1.18)
        for i, f in enumerate(frames):
            scn.frame_set(f); scn.render.filepath = f'{tmp}/{typ}_{i}.png'
            bpy.ops.render.render(write_still=True)
        ims = [Image.open(f'{tmp}/{typ}_{i}.png') for i in range(N)]
        boxes = [im.getchannel('A').point(lambda a: 255 if a > 12 else 0).getbbox() for im in ims]
        x0 = min(b[0] for b in boxes) - 2; y0 = min(b[1] for b in boxes) - 2; x1 = max(b[2] for b in boxes) + 2; y1 = max(b[3] for b in boxes)
        h2 = H * 2; w2 = round((x1 - x0) * h2 / (y1 - y0))   # textures are 2x the size shown in the world
        for i, im in enumerate(ims):
            im.crop((x0, y0, x1, y1)).resize((w2, h2), Image.LANCZOS).save(f'{out}/{typ}_{i}.png', optimize=True)
        sizes[typ] = (w2 // 2, H)
        print('SPRITE', typ, w2 // 2, H)
    print('SIZES', sizes)
