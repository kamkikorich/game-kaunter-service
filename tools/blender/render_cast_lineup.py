"""Render the 14 character archetypes as a studio cast lineup from the exported GLBs."""
import bpy, sys, math
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2]
argv=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
out=argv[0] if argv else str(ROOT.parent/'.tools/cache/renders/cast_lineup.png')
samples=int(argv[1]) if len(argv)>1 else 28
RES=(1800,940)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
GLB=ROOT/'assets/gltf/characters'
front=['staff_manager_diana','staff_officer_daniel','staff_clerk_farah','staff_officer_melissa','staff_officer_adrian','staff_clerk_rizal','staff_senior_marina']
back=['staff_assistant_rahman','staff_officer_natasha','staff_clerk_azlan','customer_woman_a','customer_man_a','customer_woman_b','customer_man_b']

def set_clip(rig, clip):
    ad=rig.animation_data
    if not ad: return
    for t in ad.nla_tracks: t.mute=True
    act=None
    for tr in ad.nla_tracks:
        if tr.name==clip and tr.strips:
            act=tr.strips[0].action; break
    if act is None:
        act=next((a for a in bpy.data.actions if a.name==clip or a.name.startswith(clip+'.')), None)
    if act is not None:
        ad.action=act
        try:
            if ad.action_slot is None and len(act.slots): ad.action_slot=act.slots[0]
        except Exception: pass

def place(cid, x, y, rotz=0.0, clip='Idle'):
    before=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(GLB/(cid+'.glb')))
    new=[o for o in bpy.data.objects if o not in before]
    arm=next(o for o in new if o.type=='ARMATURE')
    arm.location.x=x; arm.location.y=y; arm.rotation_euler.z=rotz
    set_clip(arm, clip)
    return arm

for i,cid in enumerate(front):
    arm=place(cid, (i-3)*0.82, 0.20, 0.0, 'Idle')
    arm.rotation_euler.z = 0.0
for i,cid in enumerate(back):
    arm=place(cid, (i-3)*0.82, 1.45, 0.0, 'Talk' if cid.startswith('customer') else 'Idle')
    arm.rotation_euler.z = 0.0
sc.frame_set(30)
for arm in [o for o in bpy.data.objects if o.type=='ARMATURE']:
    # imported armatures scale height variation; raise back row slightly via y only
    pass
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=samples; sc.cycles.use_denoising=True; sc.cycles.max_bounces=5
sc.render.resolution_x=RES[0]; sc.render.resolution_y=RES[1]; sc.render.resolution_percentage=100
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=-0.05
w=bpy.data.worlds.get('W') or bpy.data.worlds.new('W'); sc.world=w; w.use_nodes=True
w.node_tree.nodes['Background'].inputs[0].default_value=(0.028,0.038,0.055,1); w.node_tree.nodes['Background'].inputs[1].default_value=0.28
def light(name,loc,e,size,col,target=(0,0.6,1.0)):
    ld=bpy.data.lights.new(name,'AREA'); ld.energy=e; ld.size=size; ld.color=col; ob=bpy.data.objects.new(name,ld); sc.collection.objects.link(ob); ob.location=loc; ob.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
light('Key',(-3.8,-4.0,3.5),900,3.8,(1,0.90,0.80)); light('Fill',(4.4,-3.4,2.6),260,4.0,(0.75,0.87,1)); light('Rim',(0.5,4.0,3.4),850,2.6,(1,0.95,0.88)); light('Top',(0,0.4,4.2),180,3.5,(1,0.98,0.95))
# studio floor and backdrop
bpy.ops.mesh.primitive_plane_add(size=60, location=(0,0.5,0)); fl=bpy.context.object; m=bpy.data.materials.new('Floor'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0.055,0.07,0.095,1); b.inputs['Roughness'].default_value=0.62; fl.data.materials.append(m)
bpy.ops.mesh.primitive_plane_add(size=40, location=(0,3.6,2.6), rotation=(math.radians(90),0,0)); bk=bpy.context.object; m2=bpy.data.materials.new('Back'); m2.use_nodes=True; b=m2.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0.035,0.05,0.075,1); b.inputs['Roughness'].default_value=0.85; bk.data.materials.append(m2)
# faint blue accent panel on backdrop
bpy.ops.mesh.primitive_plane_add(size=1, location=(0,3.55,1.9)); ac=bpy.context.object; ac.scale=(6.8,1,1.0); m3=bpy.data.materials.new('Accent'); m3.use_nodes=True; b=m3.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0.055,0.10,0.16,1); b.inputs['Roughness'].default_value=0.6; ac.data.materials.append(m3)
for i in range(3):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0,3.50,0.25+i*1.15)); strip=bpy.context.object; strip.scale=(6.78,1,0.012); m4=bpy.data.materials.new(f'Gold{i}'); m4.use_nodes=True; b=m4.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0.55,0.38,0.15,1); b.inputs['Metallic'].default_value=0.6; b.inputs['Roughness'].default_value=0.35; strip.data.materials.append(m4)
cd=bpy.data.cameras.new('Cam'); cam=bpy.data.objects.new('Cam',cd); sc.collection.objects.link(cam); sc.camera=cam
cam.location=(0.0,-6.65,1.42); tgt=Vector((0,0.55,0.98)); cam.rotation_euler=(tgt-Vector(cam.location)).to_track_quat('-Z','Y').to_euler(); cd.lens=60
sc.render.image_settings.file_format='PNG'; sc.render.filepath=str(out)
bpy.ops.render.render(write_still=True)
print('RENDERED',out)
