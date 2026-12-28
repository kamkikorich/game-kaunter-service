"""MPFB character assembly, texture substitution, visibility cleanup and accessories.

Run inside Blender with the MPFB extension enabled and its CC0 system asset pack installed.
The helper deliberately avoids depending on absolute extension module names.
"""
from __future__ import annotations
import importlib, math, sys
from pathlib import Path
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
TEX = ROOT / "assets/source/textures/characters"
BADGES = TEX / "badges"

REQUIRED_BONES = ["Root", "pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "head",
                  "clavicle_l", "upperarm_l", "lowerarm_l", "hand_l",
                  "clavicle_r", "upperarm_r", "lowerarm_r", "hand_r",
                  "thigh_l", "calf_l", "foot_l", "ball_l", "thigh_r", "calf_r", "foot_r", "ball_r"]


def dyn(pkg: str, key: str):
    for amod in list(sys.modules):
        if amod.endswith(pkg):
            m = importlib.import_module(amod)
            if hasattr(m, key):
                return getattr(m, key)
    raise RuntimeError(f"MPFB module not found: {pkg}.{key}")


def ensure_addon():
    names = [k for k in bpy.context.preferences.addons.keys() if k.endswith(".mpfb")]
    if names:
        return names[0]
    for candidate in ["bl_ext.user_default.mpfb", "mpfb"]:
        try:
            bpy.ops.preferences.addon_enable(module=candidate)
            return candidate
        except Exception:
            pass
    raise RuntimeError("MPFB extension is not enabled in this Blender profile")


def find_child(basemesh, stem: str):
    stem = stem.lower().replace(".mhclo", "")
    for o in bpy.data.objects:
        if o.type == "MESH" and o is not basemesh and stem in o.name.lower():
            return o
    return None


def replace_diffuse(mat, tex_path: Path, opaque: bool, keep_normal=False):
    """Swap diffuse/alpha image nodes for a prepared texture and normalise alpha mode."""
    nt = mat.node_tree
    img = bpy.data.images.load(str(tex_path), check_existing=True)
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    for n in list(nt.nodes):
        if n.type == "TEX_IMAGE":
            low = n.name.lower()
            if "diffuse" in low or "alpha" in low:
                n.image = img
            elif "normal" in low and not keep_normal:
                for lk in list(nt.links):
                    if lk.from_node == n: nt.links.remove(lk)
                nt.nodes.remove(n)
    if opaque and not keep_normal:
        for n in list(nt.nodes):
            if n.type == 'NORMAL_MAP' or ('normal' in n.name.lower() and n.type != 'TEX_IMAGE'):
                nt.nodes.remove(n)
    if bsdf:
        low_name = mat.name.lower()
        if any(k in low_name for k in ("bob", "short", "ponytail", "long01", "braid", "hair")):
            try:
                bsdf.inputs["Roughness"].default_value = 0.88
                for key in ("Specular IOR Level", "Specular"):
                    if key in bsdf.inputs: bsdf.inputs[key].default_value = 0.18
            except Exception: pass
        if opaque:
            for l in list(nt.links):
                if l.to_node == bsdf and l.to_socket.name == "Alpha":
                    nt.links.remove(l)
            bsdf.inputs["Alpha"].default_value = 1.0
        # roughness tweaks by material kind
    if opaque:
        try: mat.blend_method = "OPAQUE"
        except Exception: pass
        try: mat.surface_render_method = "DITHERED"
        except Exception: pass
    else:
        try: mat.blend_method = "HASHED"
        except Exception: pass
        try: mat.surface_render_method = "DITHERED"
        except Exception: pass


def smooth_meshes():
    for o in bpy.data.objects:
        if o.type == "MESH":
            for p in o.data.polygons:
                p.use_smooth = True


def get_weights(base):
    names = {g.index: g.name for g in base.vertex_groups}
    out = []
    for v in base.data.vertices:
        out.append({names[g.group]: g.weight for g in v.groups if g.group in names})
    return out


def build_visibility_mask(base, rig, mode: str):
    """Hide body faces under clothing while keeping realistically exposed skin.

    Modes: suit, long_sleeve, skirt, short_sleeve, short_sleeve_skirt.
    Uses the actual rest-pose vertex groups, so it adapts to every generated body shape.
    """
    # Keep MPFB's own asset masks (especially the hair/scalp delete mask) and add a
    # geometry-aware mask of our own for garments that fit loosely on some body shapes.
    w = get_weights(base)
    keep_idx = []
    neck_base = rig.data.bones["neck_01"].head_local.z
    for v in base.data.vertices:
        d = w[v.index]
        p = base.matrix_world @ v.co
        g = lambda n: d.get(n, 0.0)
        head_keep = g("head") > 0.22 or g("neck_01") > 0.22
        hand_keep = (g("hand_l") + g("hand_r")) > 0.22
        forearm_keep = (g("lowerarm_l") + g("lowerarm_r")) > 0.16
        keep = head_keep or hand_keep
        if mode.startswith("short_sleeve"):
            keep = keep or forearm_keep
        if mode in ("skirt", "short_sleeve_skirt"):
            keep = keep or p.z < 0.62
        # The front of the collar needs a continuous skin surface on short and tall rigs.
        below_neck = neck_base - p.z
        neckline = max(0.045, 0.088 - max(0, below_neck) * 0.25)
        if below_neck < 0.16 and p.y < -0.025 and abs(p.x) < neckline:
            keep = True
        if keep:
            keep_idx.append(v.index)
    vg = base.vertex_groups.get("Visibility_Keep") or base.vertex_groups.new(name="Visibility_Keep")
    vg.add(keep_idx, 1.0, "REPLACE")
    mod = base.modifiers.new("CustomVisibility", "MASK")
    mod.vertex_group = vg.name
    mod.use_smooth = False
    # keep body skin visible under transparent/loose geometry? mask runs before subdiv/armature harmless
    return base


def make_material(name, color, roughness=0.6, metallic=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (*color, 1.0)
    bs.inputs["Roughness"].default_value = roughness
    bs.inputs["Metallic"].default_value = metallic
    m.blend_method = "OPAQUE"
    return m


def make_image_material(name, img_path, roughness=0.45):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; bs = nt.nodes.get("Principled BSDF")
    tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = bpy.data.images.load(str(img_path), check_existing=True)
    nt.links.new(tex.outputs["Color"], bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value = roughness
    m.blend_method = "OPAQUE"
    return m


def add_mesh_obj(name, verts, faces, mats, coll=None, uvs=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    layer = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for li in poly.loop_indices:
            layer.data[li].uv = uvs[me.loops[li].vertex_index] if uvs is not None else (0.0, 0.0)
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    (coll or bpy.context.scene.collection).objects.link(ob)
    return ob


def join_objects(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    return ob


def box_verts_faces(center, size):
    cx, cy, cz = center; sx, sy, sz = (s / 2 for s in size)
    v = [(cx - sx, cy - sy, cz - sz), (cx + sx, cy - sy, cz - sz), (cx + sx, cy + sy, cz - sz), (cx - sx, cy + sy, cz - sz),
         (cx - sx, cy - sy, cz + sz), (cx + sx, cy - sy, cz + sz), (cx + sx, cy + sy, cz + sz), (cx - sx, cy + sy, cz + sz)]
    f = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    return v, f


def strap_verts_faces(points, width=0.012, thick=0.003):
    points = [Vector(p) for p in points]
    front = Vector((0, -1, 0)) * (thick / 2)
    verts = []
    faces = [(0, 2, 3, 1)]
    for i, p in enumerate(points):
        direction = points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]
        side = Vector((-direction.z, 0, direction.x)).normalized() * (width / 2)
        for s in (-1, 1):
            for fsign in (-1, 1):
                verts.append(tuple(p + side * s + front * fsign))
        if i:
            b = (i - 1) * 4
            faces.extend(tuple(b + k for k in face)
                         for face in ((0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)))
    b = len(verts) - 4
    faces.append((b, b + 1, b + 3, b + 2))
    return verts, faces


def fit_chest_accessories(base, outfit, rig):
    """Use rig-local garment depth and neck height for the strap and badge."""
    bpy.context.view_layer.update()
    to_rig = rig.matrix_world.inverted()

    def surface(obj):
        if obj is None:
            return None
        transform = to_rig @ obj.matrix_world
        return BVHTree.FromPolygons([transform @ v.co for v in obj.data.vertices],
                                   [tuple(p.vertices) for p in obj.data.polygons])

    shirt = surface(outfit)
    skin = surface(base)

    def depth_at(tree, x, z):
        hit = tree.ray_cast(Vector((x, -2, z)), Vector((0, 1, 0)))[0] if tree else None
        return hit.y if hit is not None and hit.y < 0 else None

    def depth(x, z):
        garment = depth_at(shirt, x, z)
        if garment is not None:
            return garment
        body = depth_at(skin, x, z)
        return body if body is not None else -0.10

    collar_x = 0.065
    collar_z = rig.data.bones["neck_01"].head_local.z - 0.018
    if shirt:
        for _ in range(8):
            if all(depth_at(shirt, sx * collar_x, collar_z) is not None for sx in (-1, 1)):
                break
            collar_z -= 0.008

    clip_z = collar_z - 0.142
    straps = []
    for sx in (-1, 1):
        points = []
        for i in range(9):
            t = i / 8
            x = sx * (collar_x * (1 - t) + 0.003 * t)
            z = collar_z + (clip_z + 0.008 - collar_z) * t
            clearance = min(0.010, t * 0.062) - 0.002
            points.append((x, depth(x, z) - clearance, z))
        straps.append(strap_verts_faces(points))

    w, h = 0.068, 0.091
    top = clip_z - 0.011
    bottom = top - h
    center = (top + bottom) / 2
    def depth_across_badge(z):
        return min(depth(x, z) for x in (-w / 2, 0, w / 2))

    top_y, bottom_y = depth_across_badge(top), depth_across_badge(bottom)
    middle_clearance = min(0, depth_across_badge(center) - (top_y + bottom_y) / 2) - 0.009

    def plate_depth(z):
        t = (z - bottom) / h
        return bottom_y + (top_y - bottom_y) * t + middle_clearance

    return straps, clip_z, depth(0, clip_z) - 0.009, w, h, center, plate_depth


def make_frames(base, rig, spec):
    """Fit lightweight open eyewear rims to the character's fitted eyes."""
    eyes = find_child(base, 'low-poly.mhclo')
    if eyes is None:
        return None
    to_rig = rig.matrix_world.inverted() @ eyes.matrix_world
    points = [to_rig @ v.co for v in eyes.data.vertices]
    right = [v for v in points if v.x > 0]
    if not right:
        return None
    cx = (max(v.x for v in right) + min(v.x for v in right)) * 0.5
    z = (max(v.z for v in right) + min(v.z for v in right)) * 0.5 - 0.001
    y = min(v.y for v in points) - 0.010
    round_frames = spec['frames'] == 'round'
    power = 1.0 if round_frames else 0.54
    rx, rz = min(0.025, cx - 0.006), 0.018 if round_frames else 0.015
    verts, faces = [], []
    steps = 20
    for sign in (-1, 1):
        start = len(verts)
        for i in range(steps):
            angle = i * math.tau / steps
            c, s = math.cos(angle), math.sin(angle)
            u = math.copysign(abs(c) ** power, c)
            v = math.copysign(abs(s) ** power, s)
            for inset, d in ((0, 0), (0.002, 0), (0.002, 0.003), (0, 0.003)):
                verts.append((sign * cx + (rx - inset) * u, y + d + sign * u * 0.004, z + (rz - inset) * v))
        for i in range(steps):
            a, b = start + i * 4, start + ((i + 1) % steps) * 4
            for k in range(4):
                j = (k + 1) % 4
                faces.append((a + k, b + k, b + j, a + j))
        v, f = box_verts_faces((sign * (cx + rx), y + 0.028, z + 0.005), (0.0035, 0.052, 0.0035))
        faces.extend(tuple(len(verts) + j for j in face) for face in f)
        verts.extend(v)
    v, f = box_verts_faces((0, y + 0.002, z + 0.004), (2 * (cx - rx) + 0.007, 0.004, 0.0027))
    faces.extend(tuple(len(verts) + j for j in face) for face in f)
    verts.extend(v)
    color = (0.25, 0.14, 0.07) if round_frames else (0.025, 0.039, 0.052)
    material = make_material('round_bronze_frames' if round_frames else 'square_navy_frames', color, roughness=0.44)
    return add_mesh_obj('Frames', verts, faces, [material])


def add_accessories(base, spec, rig, outfit=None):
    """Add a fitted ID badge, eyewear and optional songkok."""
    objs = []
    spine = "spine_03"; head = "head"
    lany_col = (0.035, 0.085, 0.16) if spec.get("kind") == "staff" else (0.2, 0.2, 0.2)
    lany_mat = make_material(f"{spec['id']}_lanyard", lany_col, roughness=0.55)
    backing_mat = make_material(f"{spec['id']}_badge_back", (0.06, 0.08, 0.11), roughness=0.5)
    if spec.get("lanyard") or spec.get("badge"):
        straps, clip_z, clip_y, w, h, z_b, plate_depth = fit_chest_accessories(base, outfit, rig)
        if spec.get("lanyard"):
            for verts, faces in straps:
                objs.append(add_mesh_obj(f"{spec['id']}_strap", verts, faces, [lany_mat]))
            verts, faces = box_verts_faces((0, clip_y, clip_z), (0.018, 0.007, 0.024))
            clip_mat = make_material(f"{spec['id']}_clipmat", (0.62, 0.64, 0.66), 0.3, 0.8)
            objs.append(add_mesh_obj(f"{spec['id']}_clip", verts, faces, [clip_mat]))
        if spec.get("badge"):
            verts, faces = box_verts_faces((0, 0, z_b), (w, 0.004, h))
            objs.append(add_mesh_obj(f"{spec['id']}_badgeback",
                                     [(x, y + plate_depth(z), z) for x, y, z in verts], faces, [backing_mat]))
            x = (w - 0.005) / 2
            z0, z1 = z_b - (h - 0.006) / 2, z_b + (h - 0.006) / 2
            y0, y1 = plate_depth(z0) - 0.0026, plate_depth(z1) - 0.0026
            verts = [(-x, y0, z0), (x, y0, z0), (x, y1, z1), (-x, y1, z1)]
            badge_mat = make_image_material(f"{spec['id']}_badge", BADGES / spec["badge"])
            objs.append(add_mesh_obj(f"{spec['id']}_badgeface", verts, [(0, 1, 2, 3)], [badge_mat],
                                     uvs=[(0, 0), (1, 0), (1, 1), (0, 1)]))
    if spec.get("frames"):
        frames = make_frames(base, rig, spec)
        if frames:
            group = frames.vertex_groups.new(name='HeadAccessory')
            group.add(list(range(len(frames.data.vertices))), 1.0, 'REPLACE')
            objs.append(frames)
    if spec.get("songkok"):
        # Fit the songkok to the crown of the head. Use the head bone tail for the crown height
        # (MPFB helper geometry can extend above the visible skull) and head-weighted skin vertices
        # for the horizontal centre.
        hvg = base.vertex_groups.get("head")
        head_pts = []
        if hvg is not None:
            head_pts = [base.matrix_world @ v.co for v in base.data.vertices
                        if any(g.group == hvg.index and g.weight > 0.4 for g in v.groups)]
        head_bone = rig.data.bones.get("head")
        if head_pts and head_bone is not None:
            crown = (rig.matrix_world @ head_bone.tail_local).z
            cap_pts = [p for p in head_pts if p.z > crown - 0.10]
            cx = sum(p.x for p in cap_pts) / max(1, len(cap_pts))
            cy = sum(p.y for p in cap_pts) / max(1, len(cap_pts))
            seg = 40; rx, ry = 0.099, 0.111; zb, zt = crown + 0.004, crown + 0.080
            verts = []; faces = []
            for k, (rr, zz) in enumerate(((1.03, zb), (1.0, zb + (zt - zb) * 0.55), (0.97, zt), (0.0, zt + 0.006))):
                for i in range(seg):
                    a = 2 * math.pi * i / seg
                    verts.append((cx + rx * rr * math.cos(a), cy + ry * rr * math.sin(a), zz))
            top_center = len(verts)
            for k in range(2):
                for i in range(seg):
                    a0 = k * seg + i; a1 = k * seg + (i + 1) % seg
                    faces.append((a0, a1, a1 + seg, a0 + seg))
            for i in range(seg):
                faces.append((2 * seg + i, 2 * seg + (i + 1) % seg, top_center))
            cap_mat = make_material(f"{spec['id']}_songkok", (0.025, 0.028, 0.035), 0.92)
            band_mat = make_material(f"{spec['id']}_songkok_band", (0.12, 0.085, 0.045), 0.65)
            cap = add_mesh_obj(f"{spec['id']}_songkok", verts, faces, [cap_mat, band_mat])
            for p in cap.data.polygons:
                p.material_index = 0
            # Mark the cap vertices so every one is weighted rigidly to the head bone after joining.
            sg = cap.vertex_groups.new(name="HeadAccessory")
            sg.add(list(range(len(cap.data.vertices))), 1.0, "REPLACE")
            objs.append(cap)
        # hair hidden under cap? keep short hair; songkok covers crown.
    if not objs:
        return None
    acc = join_objects(objs, "Accessory")
    # The ID follows the torso, while eyewear and headwear follow head motion.
    for p in acc.data.polygons: p.use_smooth = False
    acc.parent = rig; acc.parent_type = "OBJECT"
    mod = acc.modifiers.new("Armature", "ARMATURE"); mod.object = rig
    # vertex groups: all chest items -> spine_03, cap (z > head height - 0.11) -> head
    g_chest = acc.vertex_groups.new(name=spine); g_head = acc.vertex_groups.new(name=head)
    head_threshold = 1.55
    head_pts = [(base.matrix_world @ v.co).z for v in base.data.vertices if (base.matrix_world @ v.co).z > 1.5]
    if head_pts:
        top = max(head_pts)
        head_threshold = top - 0.12
    sg_group = acc.vertex_groups.get("HeadAccessory")
    for v in acc.data.vertices:
        follows_head = False
        if sg_group is not None:
            follows_head = any(g.group == sg_group.index and g.weight > 0.5 for g in v.groups)
        if follows_head or (spec.get("songkok") and v.co.z > head_threshold):
            g_head.add([v.index], 1.0, "REPLACE")
        else:
            g_chest.add([v.index], 1.0, "REPLACE")
    if sg_group is not None:
        acc.vertex_groups.remove(sg_group)
    return acc



def simple_shoe_material(kind="staff"):
    name = "shoe_sneaker" if kind == "customer" else "shoe_formal"
    m = bpy.data.materials.get(name)
    if m is not None:
        return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    if kind == "customer":
        bs.inputs["Base Color"].default_value = (0.82, 0.80, 0.76, 1.0)
        bs.inputs["Roughness"].default_value = 0.72
    else:
        bs.inputs["Base Color"].default_value = (0.035, 0.036, 0.040, 1.0)
        bs.inputs["Roughness"].default_value = 0.42
    m.use_backface_culling = True
    return m

def assemble_character(spec):
    ensure_addon()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    HS = dyn("mpfb.services.humanservice", "HumanService")
    AS = dyn("mpfb.services.assetservice", "AssetService")
    TS = dyn("mpfb.services.targetservice", "TargetService")
    HOP = dyn("mpfb.entities.objectproperties", "HumanObjectProperties")
    base = HS.create_human()
    for k, v in [("gender", 1.0 if spec["gender"] == "female" else 0.0), ("asian", 1.0), ("caucasian", 0.0), ("african", 0.0),
                 ("age", spec.get("age", 0.5)), ("height", spec.get("height", 0.5)), ("weight", spec.get("weight", 0.5)),
                 ("muscle", spec.get("muscle", 0.45)), ("proportions", spec.get("proportions", 0.5))]:
        try: HOP.set_value(k, float(v), entity_reference=base)
        except Exception as e: print("WARN macro", k, e)
    TS.reapply_macro_details(base)
    for target, weight in spec.get('face_targets', ()):
        path = TS.target_full_path(target)
        if not path:
            raise RuntimeError(f'Missing MPFB face target {target}')
        TS.load_target(base, path, weight=weight)
    TS.bake_targets(base)
    # skin
    p = AS.find_asset_absolute_path(spec["skin_mhmat"], asset_subdir="skins")
    if not p: raise RuntimeError("Missing skin " + spec["skin_mhmat"])
    HS.set_character_skin(p, base, skin_type="GAMEENGINE")
    # custom skin tone
    skin_tex = TEX / spec["skin_tex"]
    for m in base.data.materials:
        if m and m.use_nodes:
            replace_diffuse(m, skin_tex, opaque=True)
    rig = HS.add_builtin_rig(base, "game_engine")
    if not all(b in rig.data.bones for b in REQUIRED_BONES):
        print("WARN bones missing", [b for b in REQUIRED_BONES if b not in rig.data.bones])
    # base extras (teeth/tongue are omitted: the prototype faces keep a closed mouth and
    # those textures were the largest unnecessary payload in every GLB)
    for sub, fn, at, opaque in [("eyes", "low-poly.mhclo", "Eyes", True), ("eyebrows", "eyebrow001.mhclo", "Eyebrows", False),
                                ("eyelashes", "eyelashes01.mhclo", "Eyelashes", False)]:
        asset = AS.find_asset_absolute_path(fn, asset_subdir=sub)
        if asset:
            try: HS.add_mhclo_asset(asset, base, asset_type=at, material_type="GAMEENGINE")
            except Exception as e: print("WARN add", fn, e)
        else: print("WARN missing base asset", fn)
    eye_ob = find_child(base, "low-poly.mhclo")
    if eye_ob and (TEX / "eye_brown.jpg").exists():
        for m in eye_ob.data.materials:
            if m and m.use_nodes:
                replace_diffuse(m, TEX / "eye_brown.jpg", opaque=True)
    # hair, outfit, shoes
    for sub, fn, at, tex, opaque in [("hair", spec["hair"], "Hair", spec.get("hair_tex"), False),
                                      ("clothes", spec["outfit"], "Clothes", spec.get("outfit_tex"), True),
                                      ("clothes", spec["shoes"], "Clothes", None, True)]:
        asset = AS.find_asset_absolute_path(fn, asset_subdir=sub)
        if not asset:
            print("WARN missing asset", fn); continue
        try:
            HS.add_mhclo_asset(asset, base, asset_type=at, material_type="GAMEENGINE")
        except Exception as e:
            print("WARN add asset failed", fn, e); continue
        ob = find_child(base, fn)
        if ob:
            ob["asset_stem"] = fn.replace(".mhclo", "")
            if sub == "clothes" and fn == spec["shoes"]:
                # simple original shoe material (drops very large MPFB shoe textures/normal maps)
                shoe_mat = simple_shoe_material(spec.get("kind", "staff"))
                ob.data.materials.clear(); ob.data.materials.append(shoe_mat)
                for poly in ob.data.polygons: poly.material_index = 0
            elif tex and (TEX / tex).exists():
                for m in ob.data.materials:
                    if m and m.use_nodes:
                        replace_diffuse(m, TEX / tex, opaque=opaque)
            elif at != "Hair":
                for m in ob.data.materials:
                    if m and m.use_nodes:
                        # still normalise blend mode
                        bs = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
                        if bs and opaque:
                            for l in list(m.node_tree.links):
                                if l.to_node == bs and l.to_socket.name == "Alpha": m.node_tree.links.remove(l)
                            m.blend_method = "OPAQUE"
    # turn off transparency for eyes/teeth and material alpha is not needed
    for o in bpy.data.objects:
        if o.type == "MESH" and o is not base:
            low = o.name.lower()
            if "low-poly" in low or "teeth_base" in low or "tongue01" in low:
                for m in o.data.materials:
                    if m and m.use_nodes:
                        bs = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
                        if bs:
                            for l in list(m.node_tree.links):
                                if l.to_node == bs and l.to_socket.name == "Alpha": m.node_tree.links.remove(l)
                            m.blend_method = "OPAQUE"
    # visibility mask
    build_visibility_mask(base, rig, spec.get("visibility", "suit"))
    # accessories
    acc = add_accessories(base, spec, rig, find_child(base, spec["outfit"]))
    smooth_meshes()
    # clean names
    base.name = "Body"; rig.name = "Armature"
    # rename children based on asset stems
    for o in bpy.data.objects:
        if o.type != "MESH" or o is base or o is acc: continue
        stem = o.get("asset_stem", "")
        nm = {"hair": "Hair"}.get(next((k for k, v in {"hair": spec["hair"], "outfit": spec["outfit"], "shoes": spec["shoes"]}.items() if v.replace(".mhclo", "") == stem), ""), None)
        if stem == spec["outfit"].replace(".mhclo", ""): o.name = "Outfit"
        elif stem == spec["shoes"].replace(".mhclo", ""): o.name = "Shoes"
        elif stem == spec["hair"].replace(".mhclo", ""): o.name = "Hair"
        elif stem == "low-poly": o.name = "Eyes"
        elif stem == "eyebrow001": o.name = "Eyebrows"
        elif stem == "eyelashes01": o.name = "Eyelashes"
        elif stem == "teeth_base": o.name = "Teeth"
        elif stem == "tongue01": o.name = "Tongue"
    base["character_id"] = spec["id"]
    rig["character_id"] = spec["id"]
    rig["archetype_kind"] = spec.get("kind", "staff")
    return base, rig, acc
