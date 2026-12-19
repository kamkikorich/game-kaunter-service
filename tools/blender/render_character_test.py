import bpy, sys, math
from pathlib import Path
from mathutils import Vector
HERE=Path(__file__).resolve().parent; ROOT=HERE.parents[1]; sys.path.insert(0,str(HERE))
import pose_helpers as ph
argv=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
cid=argv[0] if argv else 'staff_clerk_farah'
out=argv[1] if len(argv)>1 else str(ROOT.parent/'.tools/cache/renders'/f'{cid}_test.png')
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/source/blender/characters'/f'{cid}.blend'))
sc=bpy.context.scene
rig=bpy.data.objects.get('Armature')
if rig:
    ph.base_pose(rig, arms=0.55, elbow_in=0.32, legs_in=0.08, head_yaw=-0.08, head_nod=0.015)
    bpy.context.view_layer.update()
# remove any existing cameras/lights
for o in list(bpy.data.objects):
    if o.type in ('CAMERA','LIGHT'): bpy.data.objects.remove(o, do_unlink=True)
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=48; sc.cycles.use_denoising=True
sc.cycles.max_bounces=6
sc.render.resolution_x=720; sc.render.resolution_y=960; sc.render.resolution_percentage=100
sc.render.film_transparent=False
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=-0.25
w=bpy.data.worlds.new('StudioWorld'); sc.world=w; w.use_nodes=True
w.node_tree.nodes['Background'].inputs[0].default_value=(0.035,0.045,0.06,1); w.node_tree.nodes['Background'].inputs[1].default_value=0.3
def light(name,loc,energy,size,color,target=(0,0,1.05)):
    ld=bpy.data.lights.new(name,'AREA'); ld.energy=energy; ld.size=size; ld.color=color
    ob=bpy.data.objects.new(name,ld); sc.collection.objects.link(ob); ob.location=loc
    ob.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return ob
light('Key',(-1.8,-2.6,2.7),330,2.0,(1.0,0.90,0.80))
light('Fill',(2.2,-2.4,1.9),90,2.4,(0.74,0.86,1.0))
light('Rim',(0.8,2.0,2.6),380,1.3,(1.0,0.94,0.86))
light('Top',(0,-0.3,3.2),70,2.0,(1.0,0.98,0.95))
# backdrop: curved-ish studio floor and back wall
bpy.ops.mesh.primitive_plane_add(size=60, location=(0,0,0))
fl=bpy.context.object; fm=bpy.data.materials.new('Backdrop'); fm.use_nodes=True; b=fm.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0.085,0.10,0.125,1); b.inputs['Roughness'].default_value=0.72; fl.data.materials.append(fm)
bpy.ops.mesh.primitive_plane_add(size=20, location=(0,2.4,2.2), rotation=(math.radians(90),0,0))
bk=bpy.context.object; bm=bpy.data.materials.new('BackWall'); bm.use_nodes=True; b=bm.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0.045,0.06,0.085,1); b.inputs['Roughness'].default_value=0.85; bk.data.materials.append(bm)
cd=bpy.data.cameras.new('Cam'); cam=bpy.data.objects.new('Cam',cd); sc.collection.objects.link(cam); sc.camera=cam
cam.location=(0.30,-3.65,1.00); target=Vector((0,0,0.90)); cam.rotation_euler=(target-Vector(cam.location)).to_track_quat('-Z','Y').to_euler(); cd.lens=66
sc.render.filepath=out
bpy.ops.render.render(write_still=True)
print('RENDERED',out)
