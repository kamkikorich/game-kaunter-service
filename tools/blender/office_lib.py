"""Modelling toolkit for the original PERKESO Keningau office environment.

Blender conventions: X = west/east, Y = depth (front/entrance at -Y, rear at +Y), Z = up.
All dimensions are metres. On glTF export Blender's +Y maps to glTF -Z.
"""
from __future__ import annotations
import math, random
from pathlib import Path
import bpy, bmesh
from mathutils import Vector, Matrix, Euler, Quaternion

ROOT = Path(__file__).resolve().parents[2]
TEX = ROOT / "assets/source/textures/environment"
_mats = {}
_imgs = {}

# ---------------------------------------------------------------- colour helpers
def _lin(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def rgb(hexstr):
    h = hexstr.lstrip('#')
    return tuple(_lin(int(h[i:i+2], 16)) for i in (0, 2, 4))

# ---------------------------------------------------------------- collections
def coll(name: str):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
    return c

# ---------------------------------------------------------------- materials
SOLIDS = {
    'wall': ('#EDE6D8', 0.88, 0.0), 'wall_alt': ('#E3DAC9', 0.88, 0.0), 'wall_warm': ('#D8CBB7', 0.9, 0.0),
    'ceiling': ('#F4F1EB', 0.94, 0.0), 'navy': ('#173453', 0.55, 0.0), 'navy_dark': ('#0E2038', 0.5, 0.0),
    'blue': ('#2D5D8C', 0.5, 0.0), 'blue_light': ('#A9C5DC', 0.6, 0.0), 'gold': ('#D9AE62', 0.38, 0.55),
    'brass': ('#B88A45', 0.28, 0.9), 'steel': ('#B8BDC4', 0.3, 0.85), 'chrome': ('#D9DDE2', 0.12, 1.0),
    'dark_metal': ('#2B2F33', 0.4, 0.7), 'black': ('#15171A', 0.5, 0.0), 'white': ('#F6F3EC', 0.55, 0.0),
    'screen_black': ('#070A0E', 0.18, 0.0), 'charcoal': ('#2B3036', 0.7, 0.0), 'grey': ('#7D848C', 0.65, 0.0),
    'light_grey': ('#C9CCD0', 0.55, 0.0), 'mid_grey': ('#9AA0A6', 0.6, 0.0), 'plastic_grey': ('#C9CCD0', 0.45, 0.0),
    'plastic_dark': ('#30343A', 0.45, 0.0), 'wood_dark': ('#3B2A1E', 0.5, 0.0), 'leaf_green': ('#2F6B4F', 0.65, 0.0),
    'leaf_light': ('#4E8B5E', 0.65, 0.0), 'leaf_dark': ('#1F4A3C', 0.65, 0.0), 'leaf_lime': ('#6D9A5A', 0.65, 0.0),
    'pot_white': ('#E8E1D4', 0.35, 0.0), 'pot_terracotta': ('#B96C4D', 0.7, 0.0), 'pot_navy': ('#1F3B5C', 0.4, 0.0),
    'soil': ('#3B2F26', 0.95, 0.0), 'rug_navy': ('#1B3352', 0.95, 0.0), 'paper': ('#F3EFE6', 0.85, 0.0),
    'kraft': ('#B58C5A', 0.85, 0.0), 'leather_dark': ('#2A211B', 0.45, 0.0), 'leather_tan': ('#8A5B3A', 0.45, 0.0),
    'cushion_navy': ('#23466F', 0.85, 0.0), 'cushion_cream': ('#DDD3C1', 0.85, 0.0), 'cushion_teal': ('#2E6570', 0.85, 0.0),
    'binder_red': ('#8F3B36', 0.65, 0.0), 'binder_teal': ('#28606A', 0.65, 0.0), 'binder_navy': ('#1B3355', 0.65, 0.0),
    'binder_cream': ('#DDD2BC', 0.7, 0.0), 'binder_black': ('#24282D', 0.65, 0.0), 'binder_green': ('#3F614B', 0.65, 0.0),
    'binder_gold': ('#B58B4A', 0.7, 0.0), 'box_white': ('#EAE4D8', 0.75, 0.0), 'box_navy': ('#1D3554', 0.7, 0.0),
    'emit_warm': ('#FFE6C2', 0.5, 0.0), 'emit_cool': ('#E8F1FF', 0.5, 0.0), 'emit_soft': ('#FFD9A0', 0.5, 0.0),
    'exit_green': ('#2E8B57', 0.4, 0.0), 'ext_grass': ('#4F734A', 0.95, 0.0), 'ext_soil': ('#5B4A38', 0.95, 0.0),
    'ext_trunk': ('#5A412C', 0.9, 0.0), 'ext_leaf': ('#2C5F3F', 0.8, 0.0), 'ext_leaf_light': ('#4C8052', 0.8, 0.0),
    'ext_leaf_dark': ('#1F4735', 0.8, 0.0), 'ext_hedge': ('#365F3C', 0.9, 0.0),
    'emit_green': ('#4BD27E', 0.4, 0.0),
}
EMISSIVE = {'emit_warm': 5.0, 'emit_cool': 6.0, 'emit_soft': 3.0, 'exit_green': 0.6, 'emit_green': 3.0}
IMAGES = {
    'floor_public': ('floor_terrazzo.jpg', 0.30), 'floor_carpet': ('floor_carpet.jpg', 0.93), 'floor_wood': ('wood_oak.jpg', 0.45),
    'floor_archive': ('floor_terrazzo.jpg', 0.42), 'wood_oak': ('wood_oak.jpg', 0.45), 'wood_walnut': ('wood_walnut.jpg', 0.5),
    'fabric_navy': ('fabric_navy.jpg', 0.9), 'fabric_blue': ('fabric_blue.jpg', 0.9), 'fabric_cream': ('fabric_cream.jpg', 0.9),
    'weave': ('weave_panel.png', 0.8),
}

def _solid(name):
    if name in _mats: return _mats[name]
    col, rough, metal = SOLIDS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*rgb(col), 1.0)
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metal
    m.use_backface_culling = True
    if name in EMISSIVE:
        bs.inputs['Emission Color'].default_value = (*rgb(col), 1.0)
        bs.inputs['Emission Strength'].default_value = EMISSIVE[name]
        m.blend_method = 'OPAQUE'
    _mats[name] = m
    return m

def _image(name):
    if name in _mats: return _mats[name]
    fn, rough = IMAGES[name]
    m = bpy.data.materials.new('env_' + name); m.use_nodes = True
    nt = m.node_tree; bs = nt.nodes.get('Principled BSDF')
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = load_img(fn)
    nt.links.new(tex.outputs['Color'], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = rough
    m.use_backface_culling = True
    _mats[name] = m
    return m

def load_img(fn):
    if fn in _imgs: return _imgs[fn]
    p = TEX / fn
    img = bpy.data.images.load(str(p), check_existing=True)
    _imgs[fn] = img
    return img

def M(name):
    return _solid(name) if name in SOLIDS else _image(name)

def img_mat(fn, emit=0.0, rough=0.5, tint=None, alpha=1.0):
    key = f'img::{fn}::{emit}::{rough}::{tint}::{alpha}'
    if key in _mats: return _mats[key]
    m = bpy.data.materials.new('sig_' + fn.rsplit('.', 1)[0] + (f'_{emit}' if emit else '')); m.use_nodes = True
    nt = m.node_tree; bs = nt.nodes.get('Principled BSDF')
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = load_img(fn); tex.interpolation = 'Linear'
    nt.links.new(tex.outputs['Color'], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = rough
    if emit > 0:
        nt.links.new(tex.outputs['Color'], bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value = emit
    if tint:
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        mix.inputs[6].default_value = (*rgb(tint), 1.0)
        # reconnect texture -> mix A, mix -> base colour
        nt.links.new(tex.outputs['Color'], mix.inputs[7])
        nt.links.new(mix.outputs[2], bs.inputs['Base Color'])
        if emit > 0: nt.links.new(mix.outputs[2], bs.inputs['Emission Color'])
    if alpha < 1.0:
        bs.inputs['Alpha'].default_value = alpha
        try: m.blend_method = 'BLEND'
        except Exception: pass
    _mats[key] = m
    return m

def glass_mat(name='glass_clear', tint='#C9DDEC', alpha=0.13, rough=0.06, frosted=False):
    key = 'glass::' + name
    if key in _mats: return _mats[key]
    m = bpy.data.materials.new(name); m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*rgb(tint), 1.0)
    bs.inputs['Roughness'].default_value = 0.45 if frosted else rough
    bs.inputs['Alpha'].default_value = alpha
    bs.inputs['IOR'].default_value = 1.45
    m.use_backface_culling = True
    try: m.blend_method = 'BLEND'
    except Exception: pass
    try: m.surface_render_method = 'DITHERED'
    except Exception: pass
    _mats[key] = m
    return m

# ---------------------------------------------------------------- mesh helpers
def _uv_box(me, scale=1.0, offset=(0.0, 0.0)):
    uv = me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers[0]
    for poly in me.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                u, w = v.x, v.y
            elif ax >= ay:
                u, w = v.y, v.z
            else:
                u, w = v.x, v.z
            uv.data[li].uv = (u * scale + offset[0], w * scale + offset[1])

def _link(me, name, mat, cl, loc=(0, 0, 0), rot=(0, 0, 0), uv_scale=1.0, uv_off=(0, 0)):
    if isinstance(mat, str): mat = M(mat)
    me.materials.append(mat)
    if not me.uv_layers: _uv_box(me, uv_scale, uv_off)
    ob = bpy.data.objects.new(name, me)
    cl.objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot
    return ob

def box(name, loc, size, mat, cl, rot=(0, 0, 0), bevel=0.0, seg=2, smooth=False, uv_scale=1.0, uv_off=(0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    new_faces = []
    if bevel > 0:
        off = min(bevel, min(size) * 0.45)
        res = bmesh.ops.bevel(bm, geom=list(bm.edges), offset=off, segments=seg, affect='EDGES', profile=0.5, clamp_overlap=True)
        new_faces = res.get('faces', [])
    bm.normal_update()
    for f in bm.faces:
        f.smooth = smooth or (f in new_faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return _link(me, name, mat, cl, loc, rot, uv_scale, uv_off)

def cyl(name, loc, radius, depth, mat, cl, seg=24, rot=(0, 0, 0), r2=None, bevel=0.0, smooth=True, uv_scale=1.0, uv_off=(0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=radius, radius2=(radius if r2 is None else r2), depth=depth)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, radius * 0.4, depth * 0.4), segments=2, affect='EDGES', profile=0.5, clamp_overlap=True)
    bm.normal_update()
    for f in bm.faces:
        f.smooth = smooth and abs(f.normal.z) < 0.9
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return _link(me, name, mat, cl, loc, rot, uv_scale, uv_off)

def cyl_between(name, p1, p2, radius, mat, cl, seg=12, r2=None, uv_scale=1.0):
    p1, p2 = Vector(p1), Vector(p2)
    d = p2 - p1; length = d.length
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=radius, radius2=(radius if r2 is None else r2), depth=length)
    bm.normal_update()
    for f in bm.faces: f.smooth = abs(f.normal.z) < 0.9
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if isinstance(mat, str): mat = M(mat)
    me.materials.append(mat)
    _uv_box(me, uv_scale)
    ob = bpy.data.objects.new(name, me); cl.objects.link(ob)
    ob.location = (p1 + p2) * 0.5
    ob.rotation_mode = 'QUATERNION'; ob.rotation_quaternion = d.to_track_quat('Z', 'Y')
    return ob

def sphere(name, loc, scale, mat, cl, seg=20, rings=12, smooth=True, rot=(0, 0, 0)):
    if isinstance(scale, (int, float)): scale = (scale, scale, scale)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    for f in bm.faces: f.smooth = smooth
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return _link(me, name, mat, cl, loc, rot)

def ico(name, loc, scale, mat, cl, subdiv=2, smooth=True, rot=(0, 0, 0)):
    if isinstance(scale, (int, float)): scale = (scale, scale, scale)
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    for f in bm.faces: f.smooth = smooth
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return _link(me, name, mat, cl, loc, rot)

def plane_quad(name, verts, uvs, mat, cl, loc=(0, 0, 0), rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], [(0, 1, 2, 3)])
    me.update()
    uvl = me.uv_layers.new(name='UVMap')
    for i, li in enumerate(me.loops): uvl.data[i].uv = uvs[me.loops[i].vertex_index]
    return _link(me, name, mat, cl, loc, rot)

def panel(name, filename, width, height, center, cl, facing='-Y', emit=0.0, rough=0.5, tilt=0.0, extra=None, mat=None, double_sided=True):
    """Textured image panel centred at `center`, with texture upright from the viewer side.

    facing: -Y (faces entrance), +Y, +X, -Y, +Z. `tilt` rotates around local X before facing.
    """
    Rx90 = Matrix.Rotation(math.radians(90), 4, 'X')
    Rz180 = Matrix.Rotation(math.radians(180), 4, 'Z')
    Rz90 = Matrix.Rotation(math.radians(90), 4, 'Z'); Rzm90 = Matrix.Rotation(math.radians(-90), 4, 'Z')
    Rxm90 = Matrix.Rotation(math.radians(-90), 4, 'X')
    mat4 = {
        '-Y': Rx90, '+Y': Rz180 @ Rx90, '+X': Rz90 @ Rx90, '-X': Rzm90 @ Rx90,
        '+Z': Matrix.Identity(4), '-Z': Rz180 @ Rxm90,
    }[facing]
    w, h = width, height
    me = bpy.data.meshes.new(name)
    verts = [(-w/2, -h/2, 0), (w/2, -h/2, 0), (w/2, h/2, 0), (-w/2, h/2, 0)]
    me.from_pydata(verts, [], [(0, 1, 2, 3)]); me.update()
    uvl = me.uv_layers.new(name='UVMap')
    for i, uv in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]): uvl.data[i].uv = uv
    m = mat if mat else img_mat(filename, emit=emit, rough=rough)
    if not double_sided:
        m.use_backface_culling = True
    me.materials.append(m)
    ob = bpy.data.objects.new(name, me); cl.objects.link(ob)
    R = mat4
    if tilt:
        R = R @ Matrix.Rotation(tilt, 4, 'X')
    if extra is not None:
        R = extra @ R
    ob.matrix_world = Matrix.Translation(Vector(center)) @ R
    return ob

def sign(name, filename, width, height, center, cl, facing='-Y', emit=0.35, rough=0.5, tilt=0.0, extra=None):
    return panel(name, filename, width, height, center, cl, facing=facing, emit=emit, rough=rough, tilt=tilt, extra=extra)

# ---------------------------------------------------------------- building blocks
def tube_frame(name, p1, p2, mat, cl, radius=0.015, seg=10):
    return cyl_between(name, p1, p2, radius, mat, cl, seg=seg)

def potted_plant(name, base, height, spread, cl, pot='pot_white', style='fig', seed=1, pot_r=0.23, pot_h=0.42):
    rng = random.Random(seed)
    bx, by, bz = base
    # tapered pot with rim and soil
    cyl(name + '_pot', (bx, by, bz + pot_h / 2), pot_r, pot_h, pot, cl, seg=28, r2=pot_r * 0.78, bevel=0.01)
    cyl(name + '_rim', (bx, by, bz + pot_h - 0.025), pot_r * 1.04, 0.05, pot, cl, seg=28, bevel=0.012)
    cyl(name + '_soil', (bx, by, bz + pot_h - 0.005), pot_r * 0.9, 0.02, 'soil', cl, seg=24)
    z0 = bz + pot_h - 0.01
    stem_mat = 'leaf_dark'
    if style == 'palm':
        n = 12 + seed % 3
        tops = []
        for i in range(n):
            az = 2 * math.pi * i / n + rng.uniform(-0.18, 0.18)
            lean = rng.uniform(0.25, 0.65); top_z = z0 + height * rng.uniform(0.62, 0.95)
            mid = (bx + math.cos(az) * spread * lean * 0.35, by + math.sin(az) * spread * lean * 0.35, z0 + (top_z - z0) * 0.55)
            end = (bx + math.cos(az) * spread * lean * 0.8, by + math.sin(az) * spread * lean * 0.8, top_z)
            cyl_between(name + '_stem', (bx, by, z0), mid, 0.018, stem_mat, cl, seg=6, r2=0.013)
            cyl_between(name + '_stem', mid, end, 0.013, stem_mat, cl, seg=6, r2=0.008)
            tops.append((end, az))
            # long arching fronds from each top, several segments
            for k in range(5):
                fa = az + (k - 2) * 0.38 + rng.uniform(-0.1, 0.1)
                fl = height * rng.uniform(0.45, 0.66); fw = 0.115
                _frond(name, end, fa, fl, fw, rng.uniform(0.15, 0.45), rng.choice(['leaf_green', 'leaf_light', 'leaf_dark']), cl)
    elif style == 'desk':
        n = 6
        for i in range(n):
            az = 2 * math.pi * i / n + rng.uniform(-0.25, 0.25)
            ln = spread * rng.uniform(0.85, 1.2); el = rng.uniform(0.55, 1.05)
            end = (bx + math.cos(az) * 0.015, by + math.sin(az) * 0.015, z0 + 0.04)
            _leaf(name + '_leaf', end, az, ln, ln * 0.42, el, rng.choice(['leaf_green', 'leaf_light', 'leaf_dark']), cl)
    else:  # fig / broadleaf tree
        # central trunk
        trunk_h = height * 0.62
        top = Vector((bx + rng.uniform(-0.04, 0.04), by + rng.uniform(-0.04, 0.04), z0 + trunk_h))
        cyl_between(name + '_trunk', (bx, by, z0), top, 0.028, 'wood_dark', cl, seg=8, r2=0.018)
        layers = [(0.42, 7, 0.95), (0.66, 7, 0.85), (0.9, 5, 0.65)]
        for li, (hf, cnt, lf) in enumerate(layers):
            cz = z0 + trunk_h * hf
            for j in range(cnt):
                az = 2 * math.pi * j / cnt + li * 0.6 + rng.uniform(-0.2, 0.2)
                el = rng.uniform(0.15, 0.55) + (0.15 if li == 2 else 0)
                start = (bx + rng.uniform(-0.03, 0.03), by + rng.uniform(-0.03, 0.03), z0 + trunk_h * (hf - 0.1))
                end = (bx + math.cos(az) * spread * (0.35 + 0.25 * li), by + math.sin(az) * spread * (0.35 + 0.25 * li), cz + rng.uniform(-0.03, 0.08))
                cyl_between(name + '_branch', start, end, 0.012, 'wood_dark', cl, seg=6, r2=0.007)
                _leaf(name + '_leaf', end, az, spread * lf, spread * lf * 0.52, el, rng.choice(['leaf_green', 'leaf_light', 'leaf_dark', 'leaf_green']), cl)
    return None

def _leaf(name, base, az, length, width, elev, mat, cl, droop=0.22):
    # two-segment leaf with a raised midrib, pointing along +Y in local space then rotated
    L, W = length, width
    pts = [(0, 0, 0), (-W * 0.5, L * 0.42, 0.06 * L), (0, L * 0.48, 0.13 * L), (W * 0.5, L * 0.42, 0.06 * L), (0, L, -droop * L)]
    R = Matrix.Rotation(az, 4, 'Z') @ Matrix.Rotation(elev, 4, 'X')
    verts = [tuple(Vector((base[0], base[1], base[2])) + (R @ Vector(p))) for p in pts]
    faces = [(0, 1, 2), (0, 2, 3), (1, 4, 2), (2, 4, 3)]
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    if not me.uv_layers: _uv_box(me)
    m = M(mat); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me); cl.objects.link(ob)
    return ob

def _frond(name, base, az, length, width, elev, mat, cl):
    # arching palm frond made of a narrow tapered strip with a central spine
    L, W = length, width
    R = Matrix.Rotation(az, 4, 'Z') @ Matrix.Rotation(elev, 4, 'X')
    segs = 5; verts = []; faces = []
    for i in range(segs + 1):
        t = i / segs
        y = t * L; z = 0.22 * L * math.sin(t * math.pi * 0.85) - 0.25 * L * t * t
        w = W * (0.25 + 0.75 * math.sin(math.pi * min(1.0, t * 1.15))) * (1.0 - 0.65 * t)
        edge_drop = -0.28 * w
        for sx, dz in ((-1, edge_drop), (0, 0.02), (1, edge_drop)):
            verts.append(tuple(Vector(base) + (R @ Vector((sx * w, y, z + dz)))))
    for i in range(segs):
        b = i * 3
        faces += [(b, b + 1, b + 4, b + 3), (b + 1, b + 2, b + 5, b + 4)]
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    uv = me.uv_layers.new(name='UVMap')
    _uv_box(me)
    me.materials.append(M(mat))
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me); cl.objects.link(ob)
    return ob


# ---------------------------------------------------------------- local-space group builder
class LB:
    """Build primitives in a local coordinate frame and transform them into the room.

    Local convention matches furniture authors: +Y is the user's front, +X right, +Z up.
    """
    def __init__(self, origin=(0, 0, 0), rot_z=0.0, cl=None, prefix=''):
        self.cl = cl or coll('COL_Misc')
        self.M = Matrix.Translation(Vector(origin)) @ Matrix.Rotation(rot_z, 4, 'Z')
        self.prefix = prefix
        self.objs = []

    def _take(self, ob):
        ob.matrix_world = self.M @ ob.matrix_basis
        self.objs.append(ob)
        return ob

    def box(self, name, loc, size, mat, **kw):
        ob = box(self.prefix + name, loc, size, mat, self.cl, **kw)
        return self._take(ob)

    def cyl(self, name, loc, radius, depth, mat, **kw):
        ob = cyl(self.prefix + name, loc, radius, depth, mat, self.cl, **kw)
        return self._take(ob)

    def cyl_between(self, name, p1, p2, radius, mat, **kw):
        ob = cyl_between(self.prefix + name, p1, p2, radius, mat, self.cl, **kw)
        return self._take(ob)

    def sphere(self, name, loc, scale, mat, **kw):
        ob = sphere(self.prefix + name, loc, scale, mat, self.cl, **kw)
        return self._take(ob)

    def ico(self, name, loc, scale, mat, **kw):
        ob = ico(self.prefix + name, loc, scale, mat, self.cl, **kw)
        return self._take(ob)

    def panel(self, name, filename, width, height, center, facing='+Y', **kw):
        ob = panel(self.prefix + name, filename, width, height, center, self.cl, facing=facing, **kw)
        m0 = ob.matrix_world.copy()
        ob.matrix_world = self.M @ m0
        self.objs.append(ob)
        return ob

    def leaf(self, name, base, az, length, width, elev, mat, droop=0.22):
        # leaves are authored into the active collection directly in local coordinates
        ob = _leaf(self.prefix + name, base, az, length, width, elev, mat, self.cl, droop=droop)
        return self._take(ob)


def facing_rot(dx, dy):
    return math.atan2(dx, dy)
