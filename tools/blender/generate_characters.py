#!/usr/bin/env python3
"""Generate rigged GLB character archetypes and editable .blend sources.

Usage (from repo root):
  BLENDER_USER_RESOURCES=../.tools/blender-user blender -b --python tools/blender/generate_characters.py -- [ids...]
"""
import sys, os, time, json, struct
from pathlib import Path
import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import char_specs
import character_lib as clib
import char_animations

ROOT = clib.ROOT
OUT_BLEND = ROOT / "assets/source/blender/characters"
OUT_GLB = ROOT / "assets/gltf/characters"
OUT_BLEND.mkdir(parents=True, exist_ok=True); OUT_GLB.mkdir(parents=True, exist_ok=True)


def export_character(spec, base, rig, acc, with_animations=True):
    # apply the character's base scale on the rig root for height variation
    # (keep rest pose/animations authored at scale 1; store scale in glTF root by scaling armature object)
    scale = spec.get("scale", 1.0)
    rig.scale = (scale, scale, scale)
    if acc:
        # accessory follows the same armature scale through parenting
        pass
    if with_animations:
        char_animations.add_all_clips(rig, spec)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action="DESELECT")
    for o in bpy.data.objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    blend_path = OUT_BLEND / f"{spec['id']}.blend"
    try: bpy.ops.file.pack_all()
    except Exception as e: print('WARN pack', e)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
    glb_path = OUT_GLB / f"{spec['id']}.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(glb_path), export_format="GLB", use_selection=True, export_apply=True,
        export_animations=with_animations, export_animation_mode="ACTIONS",
        export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=True,
        export_yup=True, export_texcoords=True, export_normals=True, export_tangents=False,
        export_materials="EXPORT", export_skins=True, export_all_influences=False,
        export_extras=True, export_image_format="AUTO", export_cameras=False, export_lights=False,
        export_reset_pose_bones=True, export_anim_single_armature=True,
    )
    # stats
    data = glb_path.read_bytes()
    clen, _ = struct.unpack_from("<I4s", data, 12)
    j = json.loads(data[20:20 + clen])
    tris = 0
    for m in j.get("meshes", []):
        for p in m.get("primitives", []):
            if "indices" in p:
                tris += j["accessors"][p["indices"]]["count"] // 3
    stats = {
        "id": spec["id"], "bytes": len(data), "triangles": tris, "meshes": len(j.get("meshes", [])),
        "materials": [(m.get("name"), m.get("alphaMode", "OPAQUE")) for m in j.get("materials", [])],
        "animations": [a.get("name") for a in j.get("animations", [])],
        "skins": [len(s.get("joints", [])) for s in j.get("skins", [])],
        "images": len(j.get("images", [])), "textures": len(j.get("textures", [])),
    }
    print("EXPORTED", json.dumps(stats))
    return stats


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ids = set(argv)
    all_stats = []
    for spec in char_specs.ARCHETYPES:
        if ids and spec["id"] not in ids: continue
        t0 = time.time()
        print("=== GENERATING", spec["id"], flush=True)
        try:
            base, rig, acc = clib.assemble_character(spec)
            stats = export_character(spec, base, rig, acc, with_animations=not spec.get("no_anim", False))
            stats["seconds"] = round(time.time() - t0, 1)
            all_stats.append(stats)
            print("DONE", spec["id"], stats["seconds"], "s", stats["triangles"], "tri", flush=True)
        except Exception as e:
            import traceback; traceback.print_exc(); print("FAILED", spec["id"], e, flush=True)
    stats_path = ROOT / "docs" / "data" / "character_export_stats.json"
    stats_path.parent.mkdir(parents=True, exist_ok=True)
    existing = []
    if stats_path.exists():
        try: existing = json.loads(stats_path.read_text())
        except Exception: existing = []
    by_id = {s["id"]: s for s in existing}
    for s in all_stats: by_id[s["id"]] = s
    stats_path.write_text(json.dumps(list(by_id.values()), indent=2))

if __name__ == "__main__":
    main()
