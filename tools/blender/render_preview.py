import bpy, sys, math
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2]
argv=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
cam_name=argv[0] if argv else 'entrance'
out=argv[1] if len(argv)>1 else str(ROOT.parent/'.tools/cache/renders'/f'office_{cam_name}.png')
samples=int(argv[2]) if len(argv)>2 else 24
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/source/blender/environment/perkeso_keningau_office.blend'))
sc=bpy.context.scene
cams={
 'entrance': dict(loc=(2.55,-8.55,1.78), tgt=(-1.0,0.2,1.25), lens=17.5, hide_ceiling=False),
 'entrance_center': dict(loc=(0.15,-8.35,1.65), tgt=(-0.25,0.8,1.28), lens=17.5, hide_ceiling=False),
 'entrance_left': dict(loc=(1.7,-8.5,1.74), tgt=(-3.7,-2.2,1.18), lens=18.5, hide_ceiling=False),
 'top': dict(loc=(0.0,-0.5,23.0), tgt=(0.0,0.0,0.0), lens=30, hide_ceiling=True, ortho=25.5),
 'counters': dict(loc=(0.2,-4.9,1.6), tgt=(0.0,-1.4,1.25), lens=24, hide_ceiling=False),
 'staff': dict(loc=(0.4,-0.9,1.75), tgt=(0.0,2.8,1.1), lens=22, hide_ceiling=False),
 'manager': dict(loc=(-7.2,5.4,1.62), tgt=(-9.2,7.2,1.15), lens=21, hide_ceiling=False),
 'archive': dict(loc=(6.8,5.35,1.62), tgt=(9.2,7.5,1.15), lens=21, hide_ceiling=False),
 'consult': dict(loc=(-5.7,-6.9,1.62), tgt=(-8.6,-4.2,1.15), lens=24, hide_ceiling=False),
 'pantry': dict(loc=(-0.5,5.6,1.65), tgt=(0.0,8.2,1.15), lens=22, hide_ceiling=False),
 'facade': dict(loc=(5.0,-16.0,2.2), tgt=(0.0,-9.0,1.6), lens=35, hide_ceiling=False),
}
c=cams[cam_name]
for o in list(bpy.data.objects):
    if o.type=='CAMERA': bpy.data.objects.remove(o, do_unlink=True)
cd=bpy.data.cameras.new('PreviewCam'); cam=bpy.data.objects.new('PreviewCam',cd); sc.collection.objects.link(cam); sc.camera=cam
cam.location=c['loc']; cam.rotation_euler=(Vector(c['tgt'])-Vector(c['loc'])).to_track_quat('-Z','Y').to_euler(); cd.lens=c['lens']
if c.get('ortho'):
    cd.type='ORTHO'; cd.ortho_scale=c['ortho']
# ceiling visibility for cutaway
ceil_col=bpy.data.collections.get('COL_Arch_Ceiling')
if ceil_col: ceil_col.hide_render=bool(c['hide_ceiling'])
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=samples; sc.cycles.use_denoising=True
sc.cycles.max_bounces=6; sc.cycles.diffuse_bounces=3; sc.cycles.glossy_bounces=3; sc.cycles.transmission_bounces=4; sc.cycles.transparent_max_bounces=8
sc.render.resolution_x=960; sc.render.resolution_y=540; sc.render.resolution_percentage=100
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=0.0
sc.render.image_settings.file_format='PNG'
sc.render.filepath=str(out)
bpy.ops.render.render(write_still=True)
print('RENDERED',out)
