"""Join build collections into clean, reusable GLB nodes and export the office environment."""
from __future__ import annotations
import json, struct, time
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'assets/gltf/environment'
OUT.mkdir(parents=True, exist_ok=True)

# Collections exported as nodes. COL_Lights and COL_Misc are intentionally excluded.
NODE_COLLECTIONS = [
    'COL_Arch_Floor', 'COL_Arch_Walls', 'COL_Arch_Glass', 'COL_Arch_Ceiling', 'COL_Arch_Doors',
    'COL_Ext_Surround', 'COL_Public_Counters', 'COL_Public_Glass', 'COL_Public_Waiting', 'COL_Public_Kiosks',
    'COL_Public_Consult', 'COL_Public_Decor', 'COL_Public_Signage', 'COL_Staff_Pods', 'COL_Staff_Support',
    'COL_Staff_Pantry', 'COL_Staff_Signage', 'COL_Manager_Office', 'COL_Archive',
]


def join_collection(coll, node_name):
    objs = [o for o in coll.objects if o.type == 'MESH']
    if not objs:
        return None
    # apply any modifiers by converting in place (none expected, but keeps the pipeline safe)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.hide_set(False); o.hide_viewport = False; o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    try:
        bpy.ops.object.convert(target='MESH')
    except Exception as e:
        print('WARN convert', node_name, e)
    # join; Blender transforms all geometry into the active object's space automatically
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = node_name
    ob.data.name = node_name
    # clear parent relations if any (none expected)
    ob.parent = None
    return ob


def export_glb():
    t0 = time.time()
    scene = bpy.context.scene
    exported = []
    # temporarily hide non-export collections
    for c in list(bpy.data.collections):
        if c.name not in NODE_COLLECTIONS:
            c.hide_viewport = True
    for cname in NODE_COLLECTIONS:
        c = bpy.data.collections.get(cname)
        if c is None:
            print('WARN missing collection', cname); continue
        c.hide_viewport = False
        node_name = cname.replace('COL_', 'OFC_')
        ob = join_collection(c, node_name)
        if ob is not None:
            exported.append(ob)
    # export only the joined nodes
    bpy.ops.object.select_all(action='DESELECT')
    for ob in exported:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = exported[0]
    out = OUT / 'perkeso_keningau_office.glb'
    bpy.ops.export_scene.gltf(
        filepath=str(out), export_format='GLB', use_selection=True, export_apply=True,
        export_animations=False, export_yup=True, export_texcoords=True, export_normals=True,
        export_tangents=False, export_materials='EXPORT', export_image_format='AUTO',
        export_cameras=False, export_lights=False, export_extras=False, export_skins=False,
    )
    data = out.read_bytes(); clen, _ = struct.unpack_from('<I4s', data, 12); j = json.loads(data[20:20 + clen])
    tris = 0
    for m in j.get('meshes', []):
        for p in m.get('primitives', []):
            if 'indices' in p: tris += j['accessors'][p['indices']]['count'] // 3
    stats = dict(file='perkeso_keningau_office.glb', bytes=len(data), triangles=tris, meshes=len(j.get('meshes', [])),
                 nodes=len(j.get('nodes', [])), materials=len(j.get('materials', [])), images=len(j.get('images', [])),
                 node_names=[n.get('name') for n in j.get('nodes', [])], seconds=round(time.time() - t0, 1))
    (ROOT / 'docs/data').mkdir(parents=True, exist_ok=True)
    (ROOT / 'docs/data/environment_export_stats.json').write_text(json.dumps(stats, indent=2))
    print('ENV_EXPORT', json.dumps({k: v for k, v in stats.items() if k != 'node_names'}))
    return stats
