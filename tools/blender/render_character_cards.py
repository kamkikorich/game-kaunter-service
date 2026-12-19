"""Render one consistent studio portrait card per character GLB.

Usage: BLENDER_USER_RESOURCES=../.tools/blender-user blender -b --python tools/blender/render_character_cards.py -- <outdir> [samples]
"""
import bpy, sys, math, time, json
from pathlib import Path
from mathutils import Vector
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import char_specs
from cycles_setup import configure_cycles

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUTDIR = Path(argv[0]) if argv else ROOT / 'renders/characters/cards'
SAMPLES = int(argv[1]) if len(argv) > 1 else 20
OUTDIR.mkdir(parents=True, exist_ok=True)
RES = (420, 600)


def setup_stage(sc):
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    configure_cycles(sc, SAMPLES)
    sc.cycles.max_bounces = 5; sc.cycles.transparent_max_bounces = 6
    sc.render.resolution_x = RES[0]; sc.render.resolution_y = RES[1]; sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = -0.05
    w = bpy.data.worlds.new('CardWorld'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.025, 0.035, 0.055, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.3

    def light(name, loc, energy, size, color, target=(0, 0, 1.0)):
        ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.size = size; ld.color = color
        ob = bpy.data.objects.new(name, ld); sc.collection.objects.link(ob); ob.location = loc
        ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

    light('Key', (-1.7, -2.6, 2.8), 360, 2.0, (1.0, 0.90, 0.80))
    light('Fill', (2.2, -2.4, 2.0), 95, 2.5, (0.74, 0.86, 1.0))
    light('Rim', (0.9, 1.8, 2.7), 400, 1.3, (1.0, 0.94, 0.86))
    light('Top', (0, 0.0, 3.3), 70, 2.2, (1.0, 0.98, 0.95))
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
    fl = bpy.context.object; m = bpy.data.materials.new('CardFloor'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0.045, 0.062, 0.09, 1); b.inputs['Roughness'].default_value = 0.6; fl.data.materials.append(m)
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 2.6, 2.4), rotation=(math.radians(90), 0, 0))
    bk = bpy.context.object; m2 = bpy.data.materials.new('CardBack'); m2.use_nodes = True
    b = m2.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0.035, 0.055, 0.09, 1); b.inputs['Roughness'].default_value = 0.8; bk.data.materials.append(m2)
    # subtle vertical studio accent bars
    for i, x in enumerate((-0.72, 0.72)):
        bpy.ops.mesh.primitive_plane_add(size=1, location=(x, 2.52, 1.4)); strip = bpy.context.object; strip.scale = (0.035, 0.012, 2.2)
        ms = bpy.data.materials.new(f'Accent{i}'); ms.use_nodes = True
        bs = ms.node_tree.nodes['Principled BSDF']; bs.inputs['Base Color'].default_value = (0.42, 0.29, 0.11, 1); bs.inputs['Metallic'].default_value = 0.5; bs.inputs['Roughness'].default_value = 0.35
        strip.data.materials.append(ms)
    cd = bpy.data.cameras.new('CardCam'); cam = bpy.data.objects.new('CardCam', cd); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = (0.0, -3.65, 0.98); cd.lens = 80
    cam.rotation_euler = (Vector((0, 0, 0.9)) - Vector(cam.location)).to_track_quat('-Z', 'Y').to_euler()


def set_clip(rig, clip):
    ad = rig.animation_data
    if not ad: return
    for t in ad.nla_tracks: t.mute = True
    act = None
    for tr in ad.nla_tracks:
        if tr.name == clip and tr.strips:
            act = tr.strips[0].action; break
    if act is None:
        act = next((a for a in bpy.data.actions if a.name == clip or a.name.startswith(clip + '.')), None)
    if act is not None:
        ad.action = act
        try:
            if ad.action_slot is None and len(act.slots): ad.action_slot = act.slots[0]
        except Exception: pass


results = []
for i, spec in enumerate(char_specs.ARCHETYPES):
    cid = spec['id']
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    setup_stage(sc)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / 'assets/gltf/characters' / f'{cid}.glb'))
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    arm.location = (0, 0, 0)
    set_clip(arm, 'Idle')
    sc.frame_set(26 + (i * 3) % 30)
    sc.render.filepath = str(OUTDIR / f'{cid}.png')
    bpy.ops.render.render(write_still=True)
    secs = round(time.time() - t0, 1)
    results.append({'id': cid, 'seconds': secs})
    print('CARD', cid, secs, flush=True)

(OUTDIR / 'timings.json').write_text(json.dumps(results, indent=2))
print('CARDS_DONE', len(results))
