"""Render a six-column storyboard of the exported animation clips.

Usage: BLENDER_USER_RESOURCES=../.tools/blender-user blender -b --python tools/blender/render_animation_storyboard.py -- <out.png>
"""
import bpy, sys, math, subprocess, time
from pathlib import Path
from mathutils import Vector
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
from cycles_setup import configure_cycles
OUT = Path(sys.argv[sys.argv.index('--') + 1]) if '--' in sys.argv else ROOT / 'renders/characters/animation_storyboard.png'
RAW = OUT.parent / '_animation_raw.png'

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
configure_cycles(sc, 24)
sc.cycles.max_bounces = 5; sc.cycles.transparent_max_bounces = 6
sc.render.resolution_x = 1800; sc.render.resolution_y = 1000; sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = 0.0
w = bpy.data.worlds.new('StoryWorld'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.018, 0.028, 0.045, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 0.28


def area(name, loc, energy, size, color, target=(0, 0, 1.0)):
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.size = size; ld.color = color
    ob = bpy.data.objects.new(name, ld); sc.collection.objects.link(ob); ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()


area('Key', (-3.5, -5.2, 4.3), 950, 4.0, (1.0, 0.92, 0.82))
area('Fill', (4.0, -4.6, 2.8), 380, 4.0, (0.72, 0.84, 1.0))
area('RimL', (-4.0, 1.8, 3.2), 520, 2.2, (1.0, 0.90, 0.78))
area('RimR', (4.0, 1.8, 3.2), 520, 2.2, (0.9, 0.95, 1.0))
area('Top', (0, 0, 4.6), 130, 4.5, (1.0, 0.97, 0.93))
# floor
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
fl = bpy.context.object
m = bpy.data.materials.new('Floor'); m.use_nodes = True
b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0.035, 0.055, 0.085, 1); b.inputs['Roughness'].default_value = 0.42; b.inputs['Metallic'].default_value = 0.15
fl.data.materials.append(m)
# wall
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 2.9, 3.2), rotation=(math.radians(90), 0, 0))
bk = bpy.context.object
m2 = bpy.data.materials.new('Back'); m2.use_nodes = True
b = m2.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0.028, 0.048, 0.080, 1); b.inputs['Roughness'].default_value = 0.75
bk.data.materials.append(m2)
# gold accent bars on the backdrop
for i, x in enumerate((-4.3, 4.3)):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(x, 2.84, 1.7)); st = bpy.context.object; st.scale = (0.030, 0.010, 2.8)
    ms = bpy.data.materials.new(f'Gold{i}'); ms.use_nodes = True
    bs = ms.node_tree.nodes['Principled BSDF']; bs.inputs['Base Color'].default_value = (0.50, 0.34, 0.12, 1); bs.inputs['Metallic'].default_value = 0.7; bs.inputs['Roughness'].default_value = 0.3
    st.data.materials.append(ms)

cd = bpy.data.cameras.new('StoryCam'); cam = bpy.data.objects.new('StoryCam', cd); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, -8.4, 1.18); cd.lens = 34
cam.rotation_euler = (Vector((0, 0, 0.82)) - Vector(cam.location)).to_track_quat('-Z', 'Y').to_euler()


def set_clip(rig, clip):
    ad = rig.animation_data
    if not ad: return
    for t in ad.nla_tracks: t.mute = True
    act = next((tr.strips[0].action for tr in ad.nla_tracks if tr.name == clip and tr.strips), None)
    if act is None:
        act = next((a for a in bpy.data.actions if a.name == clip or a.name.startswith(clip + '.')), None)
    if act is not None:
        ad.action = act
        try:
            if ad.action_slot is None and len(act.slots): ad.action_slot = act.slots[0]
        except Exception: pass


shots = [
    ('Idle', 'staff_melissa', -3.55), ('Walk', 'staff_adrian', -2.13), ('SitIdle', 'staff_farah', -0.71),
    ('SitType', 'staff_daniel', 0.71), ('Talk', 'staff_amira', 2.13), ('Serve', 'staff_hakim', 3.55),
]
t0 = time.time()
for clip, cid, x in shots:
    bpy.ops.import_scene.gltf(filepath=str(ROOT / 'assets/gltf/characters' / f'{cid}.glb'))
    available = [o for o in bpy.data.objects if o.type == 'ARMATURE' and not o.get('placed')]
    assert len(available) == 1, f'expected one new armature, got {len(available)}'
    arm = available[0]
    arm['placed'] = 1
    arm.location = (x, 0, 0)
    arm.rotation_mode = 'XYZ'; arm.rotation_euler.z = 0
    set_clip(arm, clip)
sc.frame_set(26)
sc.render.filepath = str(RAW)
sc.render.image_settings.file_format = 'PNG'
bpy.ops.render.render(write_still=True)
print('RAW_RENDER', RAW, 'secs', round(time.time() - t0, 1))

composer = ROOT / 'scripts/compose_animation_storyboard.py'
subprocess.run(['python3', str(composer), str(RAW), str(OUT)], check=True)
print('STORYBOARD_DONE', OUT)
