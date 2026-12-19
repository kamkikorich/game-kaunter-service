"""Shared Cycles configuration with optional GPU devices for host-level benchmarking.

Set CYCLES_DEVICE=CUDA or OPTIX (or HIP/ONEAPI/METAL) to use a GPU-enabled Blender host.
The build sandbox has no GPU device nodes, so scripts default to CPU.
"""
import os
import bpy


def configure_cycles(scene, samples, denoise=True):
    scene.render.engine = 'CYCLES'
    want = os.environ.get('CYCLES_DEVICE', 'CPU').upper()
    used = 'CPU'
    if want not in ('CPU', 'NONE'):
        try:
            addon = bpy.context.preferences.addons.get('cycles')
            if addon is None:
                print('CYCLES_GPU_WARN cycles addon preferences unavailable; using CPU')
            else:
                pref = addon.preferences
                pref.compute_device_type = want
                pref.get_devices()
                gpu_devices = [d for d in pref.devices if d.type != 'CPU']
                for d in pref.devices:
                    d.use = d.type != 'CPU'
                if gpu_devices:
                    scene.cycles.device = 'GPU'
                    used = want
                print('CYCLES_DEVICES', [(d.name, d.type, d.use) for d in pref.devices])
        except Exception as exc:  # keep CPU as the safe default
            print('CYCLES_GPU_WARN', repr(exc))
    if used == 'CPU':
        scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = denoise
    print('CYCLES_CONFIG device', used, 'samples', samples, 'denoise', denoise)
