#!/usr/bin/env python3
"""Build the original PERKESO Keningau office environment prototype.

Run from the repo root:
  BLENDER_USER_RESOURCES=../.tools/blender-user blender -b --python tools/blender/build_office.py
Outputs: assets/source/blender/environment/perkeso_keningau_office.blend, assets/gltf/environment/*.glb
"""
import sys, json, time, os
from pathlib import Path
import bpy
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import office_lib as L
import office_spec as S
import office_architecture as A
import office_public, office_staff, office_rear, office_export

ROOT = L.ROOT
BLEND_OUT = ROOT / 'assets/source/blender/environment/perkeso_keningau_office.blend'
BLEND_OUT.parent.mkdir(parents=True, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'; sc.unit_settings.scale_length = 1.0
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
    sc.render.fps = 24
    sc.render.engine = 'CYCLES'
    sc.world = bpy.data.worlds.new('World_Office')


def build_all():
    reset_scene()
    A.build_architecture()
    office_public.build_public()
    office_staff.build_staff()
    office_rear.build_rear()
    # metadata
    sc = bpy.context.scene
    sc['project'] = 'PERKESO Keningau Office Simulator - Phase 0'
    sc['disclaimer'] = 'Fictional training prototype. Synthetic environment and records only.'
    # export canonical layout data (Blender coordinates) for app + docs
    data_dir = ROOT / 'docs/data'; data_dir.mkdir(parents=True, exist_ok=True)
    (data_dir / 'office_layout.json').write_text(json.dumps(S.as_json(), indent=2))


def main():
    t0 = time.time()
    build_all()
    print('BUILD_OK objects', len(bpy.data.objects), 'collections', len(bpy.data.collections), 'sec', round(time.time() - t0, 1))
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
    print('SAVED_BLEND', BLEND_OUT)
    if '--no-export' not in sys.argv:
        stats = office_export.export_glb()
        print('EXPORT_DONE', json.dumps(stats)[:800])

if __name__ == '__main__':
    main()
