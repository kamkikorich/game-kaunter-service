"""Final review renders of the office (optionally populated with the exported GLB characters).

Usage:
  BLENDER_USER_RESOURCES=../.tools/blender-user blender -b --python tools/blender/render_final_environment.py -- <view> <out.png> [samples] [populated]
"""
import bpy, sys, math, time, json
from pathlib import Path
from mathutils import Vector
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import office_spec as S
from cycles_setup import configure_cycles

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
view = argv[0] if argv else 'entrance'
out = argv[1] if len(argv) > 1 else str(ROOT.parent / '.tools/cache/renders/final.png')
samples = int(argv[2]) if len(argv) > 2 else 48
populated = (argv[3] if len(argv) > 3 else '0') == '1'
RES = (1600, 900)

VIEWS = {
    'entrance': dict(loc=(2.55, -8.55, 1.78), tgt=(-1.0, 0.2, 1.25), lens=17.5, ceiling=True),
    'public_left': dict(loc=(1.7, -8.5, 1.74), tgt=(-3.7, -2.2, 1.18), lens=18.5, ceiling=True),
    'staff': dict(loc=(0.4, -0.9, 1.75), tgt=(0.0, 2.8, 1.1), lens=22, ceiling=True),
    'manager': dict(loc=(-7.2, 5.4, 1.62), tgt=(-9.2, 7.2, 1.15), lens=21, ceiling=True),
    'archive': dict(loc=(6.8, 5.35, 1.62), tgt=(9.2, 7.5, 1.15), lens=21, ceiling=True),
    'pantry': dict(loc=(-0.5, 5.6, 1.65), tgt=(0.0, 8.2, 1.15), lens=22, ceiling=True),
    'consult': dict(loc=(-5.7, -6.9, 1.62), tgt=(-8.6, -4.2, 1.15), lens=24, ceiling=True),
    'exterior': dict(loc=(5.0, -16.0, 2.2), tgt=(0.0, -9.0, 1.6), lens=35, ceiling=True),
    'counters': dict(loc=(0.75, -7.05, 1.72), tgt=(0.45, -1.75, 1.16), lens=21.5, ceiling=True),
    'top': dict(loc=(0.0, -0.5, 23.0), tgt=(0.0, 0.0, 0.0), lens=30, ceiling=False, ortho=33.5),
}

bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'assets/source/blender/environment/perkeso_keningau_office.blend'))
sc = bpy.context.scene
v = VIEWS[view]
ceil_col = bpy.data.collections.get('COL_Arch_Ceiling')
if ceil_col:
    ceil_col.hide_render = not v['ceiling']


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


def import_actor(cid, x, y, rotz, clip, frame=30, z=0.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / 'assets/gltf/characters' / f'{cid}.glb'))
    new = [o for o in bpy.data.objects if o not in before]
    arm = next((o for o in new if o.type == 'ARMATURE'), None)
    if arm is None:
        print('WARN no armature', cid); return None
    arm.location.x = x; arm.location.y = y; arm.location.z = z
    arm.rotation_mode = 'XYZ'  # glTF import may leave the armature in quaternion mode
    arm.rotation_euler.z = rotz
    set_clip(arm, clip)
    return arm


def populate():
    # In Blender space a GLB-imported character faces -Y at rotation 0. People facing the counters
    # (north, +Y) therefore use rotation pi, matching the web app's yaw convention after the
    # Blender -> glTF axis conversion.
    # Staff (17): counter pair, manager, and all pod desks except the two staffed counter desks.
    import_actor('staff_daniel', -2.42 + 0.28, -0.70, 0.0, 'Serve', z=0.13)
    import_actor('staff_farah', 2.42 + 0.28, -0.70, 0.0, 'Serve', z=0.13)
    import_actor('staff_diana', -9.0, 7.62, 0.0, 'SitType', z=0.05)
    for i, d in enumerate(S.DESKS):
        if d['staff_id'] in ('staff_daniel', 'staff_farah'):
            continue
        rot = math.pi if d['face_plus_y'] else 0.0
        import_actor(d['staff_id'], d['chair_x'], d['chair_y'], rot, 'SitIdle' if i % 5 == 0 else 'SitType', z=0.08)
    # Synthetic guests matching the web demo's initial "busy" warm-start state.
    guests = [
        ('customer_man_a', -2.42, -2.72, math.pi, 'Talk'),      # at Counter 1, facing the counter (+Y)
        ('customer_woman_b', 2.42, -2.72, math.pi, 'Talk'),     # at Counter 2
        ('customer_woman_a', 0.0, -4.05, math.pi, 'Idle'),      # waiting in the lane, facing the counters
        ('customer_man_b', -4.5, -4.75, math.pi, 'SitIdle'),    # seated, facing the counters
        ('customer_woman_b', -3.9, -4.75, math.pi, 'SitIdle'),
        ('customer_man_a', -3.3, -4.75, math.pi, 'SitIdle'),
        ('customer_woman_a', -4.5, -6.65, math.pi, 'SitIdle'),
        ('customer_man_b', -3.9, -6.65, math.pi, 'SitIdle'),
    ]
    for cid, x, y, rot, clip in guests:
        import_actor(cid, x, y, rot, clip)
    sc.frame_set(30)


if populated:
    t0 = time.time(); populate(); print('POPULATED sec', round(time.time() - t0, 1), 'objects', len(bpy.data.objects))

for o in list(bpy.data.objects):
    if o.type == 'CAMERA': bpy.data.objects.remove(o, do_unlink=True)
cd = bpy.data.cameras.new('FinalCam'); cam = bpy.data.objects.new('FinalCam', cd); sc.collection.objects.link(cam); sc.camera = cam
cam.location = v['loc']; cd.lens = v['lens']
cam.rotation_euler = (Vector(v['tgt']) - Vector(v['loc'])).to_track_quat('-Z', 'Y').to_euler()
if v.get('ortho'):
    cd.type = 'ORTHO'; cd.ortho_scale = v['ortho']
configure_cycles(sc, samples)
sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 3; sc.cycles.glossy_bounces = 3; sc.cycles.transmission_bounces = 4; sc.cycles.transparent_max_bounces = 8
sc.render.resolution_x = RES[0]; sc.render.resolution_y = RES[1]; sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = 0.0
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = out
t0 = time.time(); bpy.ops.render.render(write_still=True); secs = round(time.time() - t0, 1)
print('FINAL_RENDER', view, 'populated' if populated else 'empty', 'samples', samples, 'secs', secs, '->', out)
