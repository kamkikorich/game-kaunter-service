"""Rear rooms: manager office and document archive. Pantry is in office_staff."""
from __future__ import annotations
import math, random
from mathutils import Matrix, Vector
import office_lib as L
import office_spec as S
import office_furniture as F

C_MANAGER = 'COL_Manager_Office'; C_ARCHIVE = 'COL_Archive'


def _mgr_rug():
    cl = L.coll(C_MANAGER)
    L.box('mgr_rug', (-9.0, 6.80, 0.004), (3.65, 2.75, 0.008), 'rug_navy', cl, bevel=0.012, seg=1)
    for sx in (-1, 1):
        L.box('mgr_rug_border_x', (-9.0 + sx * 1.70, 6.80, 0.009), (0.035, 2.60, 0.006), 'gold', cl)
        L.box('mgr_rug_border_in_x', (-9.0 + sx * 1.57, 6.80, 0.009), (0.015, 2.34, 0.006), 'gold', cl)
    for sy in (-1, 1):
        L.box('mgr_rug_border_y', (-9.0, 6.80 + sy * 1.28, 0.009), (3.30, 0.035, 0.006), 'gold', cl)
        L.box('mgr_rug_border_in_y', (-9.0, 6.80 + sy * 1.17, 0.009), (3.10, 0.015, 0.006), 'gold', cl)


def _mgr_desk():
    cl = L.coll(C_MANAGER)
    # local origin on the desktop; local +Y points toward the manager's chair
    lb = L.LB((-9.0, 6.95, 0.77), 0.0, cl, 'mgr_desk_')
    lb.box('top', (0, 0, -0.03), (2.05, 0.88, 0.06), 'wood_walnut', bevel=0.025, seg=3, uv_scale=0.6)
    lb.box('top_inlay', (0, -0.02, 0.004), (1.94, 0.77, 0.010), 'wood_oak', bevel=0.012, seg=2, uv_scale=0.6)
    for sx in (-1, 1):
        lb.box('end_panel', (sx * 0.80, 0, -0.39), (0.11, 0.72, 0.76), 'wood_walnut', bevel=0.018, seg=2, uv_scale=0.6)
        lb.box('end_base', (sx * 0.80, 0, -0.765), (0.13, 0.74, 0.025), 'brass', bevel=0.006, seg=1)
    lb.box('modesty', (0, -0.30, -0.38), (1.48, 0.05, 0.50), 'wood_walnut', bevel=0.012, seg=2, uv_scale=0.6)
    lb.box('modesty_inlay', (0, -0.332, -0.38), (1.30, 0.022, 0.34), 'fabric_navy', bevel=0.012, seg=2, uv_scale=1.0)
    # drawer pedestal on the manager's left
    lb.box('drawer_unit', (-0.54, 0.18, -0.24), (0.54, 0.48, 0.44), 'wood_walnut', bevel=0.012, seg=2, uv_scale=0.6)
    for k in range(2):
        zz = -0.13 - k * 0.20
        lb.box('drawer', (-0.54, 0.428, zz), (0.49, 0.02, 0.17), 'wood_walnut', bevel=0.012, seg=2, uv_scale=0.6)
        lb.box('drawer_pull', (-0.54, 0.447, zz + 0.045), (0.20, 0.025, 0.022), 'brass', bevel=0.008, seg=2)
    # desk pad and tech
    lb.box('desk_pad', (0.05, 0.06, 0.012), (1.10, 0.54, 0.012), 'leather_dark', bevel=0.02, seg=2)
    F.add_monitor(lb, 'monitor', 'monitor_ui_2.png', width=0.62, height=0.35, screen_z=0.46, y=-0.17, emit=1.15)
    F.keyboard_mouse(lb, z=0.012, name='kb', y=0.10)
    F.desk_phone(lb, (-0.62, 0.16, 0.0), mat='plastic_dark')
    F.pen_pot(lb, (-0.78, 0.02, 0.0), mat='pot_navy')
    F.paper_stack(lb, (0.58, 0.02, 0.0), n=4, rot=0.08)
    F.document_tray(lb, (0.66, 0.23, 0.0), mat='navy')
    # brass desk lamp with a soft shade (left rear corner of desktop)
    x, y = -0.83, -0.24
    lb.cyl('lamp_base', (x, y, 0.025), 0.10, 0.03, 'brass', seg=24, bevel=0.01)
    lb.cyl_between('lamp_arm1', (x, y, 0.04), (x + 0.03, y - 0.02, 0.42), 0.013, 'brass', seg=10)
    lb.cyl_between('lamp_arm2', (x + 0.03, y - 0.02, 0.42), (x + 0.22, y + 0.05, 0.50), 0.013, 'brass', seg=10)
    lb.cyl('lamp_shade', (x + 0.22, y + 0.05, 0.46), 0.045, 0.11, 'leather_dark', r2=0.12, seg=24, bevel=0.01, smooth=True)
    # small framed photo, leather folder, nameplate
    lb.box('photo_frame', (0.83, -0.24, 0.13), (0.17, 0.025, 0.23), 'brass', rot=(-0.16, 0, 0), bevel=0.008, seg=2)
    lb.box('photo_face', (0.83, -0.222, 0.13), (0.13, 0.01, 0.18), 'paper', rot=(-0.16, 0, 0), bevel=0.004, seg=1)
    lb.box('folder', (0.26, 0.32, 0.018), (0.33, 0.25, 0.025), 'leather_tan', rot=(0, 0, -0.15), bevel=0.02, seg=3)
    lb.box('folder_label', (0.27, 0.325, 0.032), (0.16, 0.08, 0.004), 'paper', rot=(0, 0, -0.15))
    # nameplate
    lb.box('nameplate_base', (-0.70, 0.38, 0.035), (0.34, 0.07, 0.02), 'brass', rot=(0.20, 0, 0), bevel=0.008, seg=2)
    lb.box('nameplate', (-0.70, 0.376, 0.055), (0.30, 0.014, 0.05), 'navy_dark', rot=(0.20, 0, 0), bevel=0.004, seg=1)
    # desktop plant
    F.small_plant(lb, (0.87, 0.03, 0.0), seed=81, mat_pot='pot_white')


def _mgr_chairs():
    cl = L.coll(C_MANAGER)
    F.task_chair('mgr_exec_chair', -9.0, 7.66, math.pi, cl, fabric='leather_dark', executive=True, leather=True, scale=1.08)
    for i, (x, y) in enumerate(S.MANAGER['visitor_chairs']):
        F.consult_chair(f'mgr_visitor_{i}', x, y, 0.0, cl, fabric='fabric_navy')


def _mgr_credenza():
    cl = L.coll(C_MANAGER)
    # low credenza under the rear window
    L.box('credenza_body', (-9.0, 8.64, 0.37), (2.25, 0.42, 0.68), 'wood_walnut', cl, bevel=0.02, seg=2, uv_scale=0.6)
    L.box('credenza_top', (-9.0, 8.64, 0.725), (2.32, 0.46, 0.04), 'wood_oak', cl, bevel=0.012, seg=2, uv_scale=0.6)
    L.box('credenza_plinth', (-9.0, 8.64, 0.025), (2.18, 0.36, 0.05), 'charcoal', cl)
    for i, x in enumerate((-9.72, -9.18, -8.64, -8.28)):
        w = 0.52 if i < 3 else 0.24
        L.box(f'credenza_door_{i}', (x, 8.418, 0.39), (w - 0.025, 0.022, 0.58), 'wood_walnut', cl, bevel=0.012, seg=2, uv_scale=0.6)
        L.box(f'credenza_pull_{i}', (x + (w / 2 - 0.07), 8.40, 0.49), (0.02, 0.03, 0.12), 'brass', cl, bevel=0.007, seg=2)
    # lamp (table lamp with linen shade)
    x, y = -10.02, 8.61
    L.cyl('table_lamp_base', (x, y, 0.76), 0.10, 0.03, 'brass', cl, seg=24, bevel=0.01)
    L.cyl('table_lamp_stem', (x, y, 0.88), 0.022, 0.24, 'brass', cl, seg=16)
    L.cyl('table_lamp_shade', (x, y, 1.06), 0.17, 0.22, 'fabric_cream', cl, seg=28, r2=0.11, bevel=0.015, smooth=True)
    L.sphere('table_lamp_glow', (x, y, 1.04), (0.07, 0.07, 0.08), 'emit_soft', cl, seg=16, rings=10)
    # framed photo, books, awards, small plant
    L.box('credenza_photo_frame', (-8.85, 8.52, 0.92), (0.23, 0.03, 0.31), 'brass', cl, rot=(-0.15, 0, 0.12), bevel=0.01, seg=2)
    L.box('credenza_photo_face', (-8.85, 8.535, 0.92), (0.18, 0.01, 0.25), 'paper', cl, rot=(-0.15, 0, 0.12), bevel=0.003, seg=1)
    for i, (xx, mat, w, h) in enumerate(((-9.45, 'binder_navy', 0.06, 0.28), (-9.38, 'binder_cream', 0.05, 0.25), (-9.31, 'binder_teal', 0.07, 0.29), (-9.22, 'binder_gold', 0.045, 0.24))):
        L.box(f'credenza_book_{i}', (xx, 8.64, 0.745 + h / 2), (w, 0.22, h), mat, cl, rot=(0, 0, 0.05 * (i - 1.5)) if False else (0, 0, 0), bevel=0.004, seg=1)
    L.box('credenza_bookend', (-9.14, 8.64, 0.81), (0.02, 0.25, 0.16), 'brass', cl, bevel=0.004, seg=1)
    # crystal/brass award
    L.box('award_base', (-8.27, 8.64, 0.76), (0.16, 0.16, 0.04), 'wood_walnut', cl, bevel=0.01, seg=2)
    L.cyl('award_body', (-8.27, 8.64, 0.91), 0.035, 0.22, 'gold', cl, seg=18, r2=0.09, bevel=0.01)
    L.sphere('award_top', (-8.27, 8.64, 1.06), (0.07, 0.07, 0.07), 'gold', cl, seg=20, rings=12)
    L.potted_plant('mgr_cred_plant', (-9.55, 8.62, 0.745), 0.34, 0.18, cl, pot='pot_white', style='desk', seed=82, pot_r=0.005, pot_h=0.005)


def _mgr_bookshelf():
    cl = L.coll(C_MANAGER)
    # built-in bookcase on the west wall, facing +X. Local +X maps to world -Y.
    lb = L.LB((-11.74, 6.55, 0), -math.pi / 2, cl, 'mgr_bookcase_')
    W, D, Ht = 2.10, 0.36, 2.30
    lb.box('back', (0, -D / 2 + 0.012, Ht / 2), (W, 0.024, Ht), 'wood_walnut', bevel=0.005, seg=1, uv_scale=0.7)
    lb.box('side_l', (-W / 2 + 0.025, 0, Ht / 2), (0.05, D, Ht), 'wood_walnut', bevel=0.01, seg=2, uv_scale=0.7)
    lb.box('side_r', (W / 2 - 0.025, 0, Ht / 2), (0.05, D, Ht), 'wood_walnut', bevel=0.01, seg=2, uv_scale=0.7)
    lb.box('top', (0, 0, Ht - 0.025), (W + 0.03, D + 0.03, 0.055), 'wood_walnut', bevel=0.012, seg=2, uv_scale=0.7)
    lb.box('front_top_trim', (0, D / 2 + 0.005, Ht - 0.055), (W, 0.025, 0.055), 'wood_oak', bevel=0.008, seg=1, uv_scale=0.7)
    lb.box('plinth', (0, 0, 0.05), (W, D, 0.10), 'charcoal')
    levels = [0.14, 0.58, 1.02, 1.46, 1.90]
    for i, z in enumerate(levels):
        lb.box(f'shelf_{i}', (0, 0, z - 0.018), (W - 0.10, D - 0.03, 0.036), 'wood_oak', bevel=0.005, seg=1, uv_scale=0.7)
    # closed cupboard doors on the lowest level (two doors with brass knobs)
    lb.box('cupboard_l', (-W / 4 + 0.02, D / 2 + 0.002, 0.36), (W / 2 - 0.07, 0.028, 0.46), 'wood_walnut', bevel=0.012, seg=2, uv_scale=0.7)
    lb.box('cupboard_r', (W / 4 - 0.02, D / 2 + 0.002, 0.36), (W / 2 - 0.07, 0.028, 0.46), 'wood_walnut', bevel=0.012, seg=2, uv_scale=0.7)
    for sx in (-0.04, 0.04):
        lb.sphere('knob', (sx, D / 2 + 0.03, 0.42), (0.022, 0.022, 0.022), 'brass', seg=14, rings=8)
    # contents on levels 1..4 (index 1..4 above)
    rng = random.Random(5)
    palettes = [['binder_navy', 'binder_cream', 'binder_teal', 'binder_red', 'binder_black', 'binder_gold'], ['binder_black', 'binder_navy', 'binder_green', 'binder_gold', 'binder_cream']]
    F.binder_run(lb, (-0.92, 0.0, 0.58), 17, z=0.0, width=0.055, depth=0.26, height=0.32, palette=palettes[0])
    F.binder_run(lb, (-0.92, 0.0, 0.58), 3, z=0.0, width=0.24, depth=0.26, height=0.32, palette=['binder_navy', 'binder_teal', 'binder_red']) if False else None
    # shelf 3
    F.binder_run(lb, (-0.92, 0.0, 1.02), 11, z=0.0, width=0.055, depth=0.26, height=0.32, palette=palettes[1])
    lb.box('shelf3_box1', (0.22, 0.0, 1.02 + 0.14), (0.34, 0.26, 0.28), 'box_navy', bevel=0.01, seg=1, uv_scale=1.3)
    lb.box('shelf3_box1_lbl', (0.22, 0.132, 1.02 + 0.16), (0.22, 0.006, 0.13), 'paper', bevel=0.003, seg=1)
    F.binder_run(lb, (0.44, 0.0, 1.02), 7, z=0.0, width=0.06, depth=0.26, height=0.32, palette=palettes[0])
    # shelf 4: binders + photo + plant
    F.binder_run(lb, (-0.92, 0.0, 1.46), 10, z=0.0, width=0.055, depth=0.26, height=0.32, palette=palettes[0])
    lb.box('shelf4_photo', (-0.25, 0.03, 1.46 + 0.17), (0.26, 0.03, 0.32), 'brass', rot=(-0.14, 0, 0.04), bevel=0.01, seg=2)
    lb.box('shelf4_photoface', (-0.25, 0.047, 1.46 + 0.17), (0.20, 0.01, 0.26), 'paper', rot=(-0.14, 0, 0.04), bevel=0.003, seg=1)
    F.small_plant(lb, (0.55, 0.0, 1.46), seed=83, mat_pot='pot_white')
    F.binder_run(lb, (0.72, 0.0, 1.46), 3, z=0.0, width=0.055, depth=0.26, height=0.32, palette=['binder_cream', 'binder_gold', 'binder_black'])
    # shelf 5: archive boxes and a small sculpture
    for i, (xx, mat) in enumerate(((-0.76, 'kraft'), (-0.38, 'box_navy'), (0.0, 'kraft'))):
        F.archive_box(lb, (xx, 0.0, 1.90), size=(0.33, 0.26, 0.24), mat=mat)
    lb.cyl('shelf5_vase', (0.60, 0.0, 1.90 + 0.14), 0.075, 0.28, 'pot_white', seg=24, r2=0.045, bevel=0.015)
    lb.cyl_between('shelf5_stem', (0.60, 0.0, 2.16), (0.66, 0.0, 2.42), 0.008, 'wood_dark', seg=6)
    lb.leaf('shelf5_leaf', (0.60, 0.0, 2.14), 0.4, 0.20, 0.10, 0.9, 'leaf_green')
    lb.leaf('shelf5_leaf2', (0.60, 0.0, 2.14), 3.0, 0.18, 0.09, 1.0, 'leaf_light')
    # top decor
    lb.box('top_books', (-0.55, 0.0, Ht + 0.06), (0.36, 0.24, 0.07), 'leather_tan', rot=(0, 0, 0.08), bevel=0.01, seg=2)
    lb.box('top_book2', (-0.53, 0.0, Ht + 0.10), (0.32, 0.20, 0.035), 'navy', rot=(0, 0, -0.05), bevel=0.005, seg=1)
    F.small_plant(lb, (0.60, 0.0, Ht), seed=84, mat_pot='pot_terracotta')


def _mgr_wall_art():
    cl = L.coll(C_MANAGER)
    # framed mountain portrait on the east wall (faces -X)
    L.box('mgr_art_frame', (-6.068, 7.38, 1.82), (0.05, 1.13, 1.37), 'wood_oak', cl, bevel=0.012, seg=2, uv_scale=0.7)
    L.panel('mgr_art', 'art_kinabalu_portrait.jpg', 0.98, 1.225, (-6.096, 7.38, 1.82), cl, facing='-X', emit=0.0, rough=0.55)
    # certificates and wide framed art on the solid interior front wall (faces +Y)
    for i, (xx, fn) in enumerate(((-11.03, 'cert_1.png'), (-10.24, 'cert_2.png'))):
        L.box(f'mgr_cert_frame_{i}', (xx, 5.028, 2.03), (0.68, 0.035, 0.86), 'wood_oak', cl, bevel=0.012, seg=2, uv_scale=0.7)
        L.panel(f'mgr_cert_{i}', fn, 0.59, 0.761, (xx, 5.050, 2.03), cl, facing='+Y', emit=0.0, rough=0.55)
    L.box('mgr_wide_frame', (-9.42, 5.028, 2.03), (1.10, 0.035, 0.78), 'wood_walnut', cl, bevel=0.012, seg=2, uv_scale=0.7)
    L.panel('mgr_wide_art', 'art_kinabalu_wide.jpg', 1.0, 0.5625, (-9.42, 5.050, 2.03), cl, facing='+Y', emit=0.0, rough=0.55)
    # wall accent panels on rear/east walls: slim oak slats flanking window
    # small decorative clock on east wall near art
    L.cyl('mgr_clock_rim', (-6.06, 6.40, 2.35), 0.20, 0.035, 'brass', cl, seg=36, rot=(0, math.pi / 2, 0), bevel=0.008)
    L.cyl('mgr_clock_face', (-6.04, 6.40, 2.35), 0.17, 0.02, 'paper', cl, seg=36, rot=(0, math.pi / 2, 0), bevel=0.006)
    L.cyl_between('mgr_clock_min', (-6.022, 6.40, 2.35), (-6.022, 6.43, 2.47), 0.007, 'black', cl, seg=8)
    L.cyl_between('mgr_clock_hr', (-6.022, 6.40, 2.35), (-6.022, 6.30, 2.41), 0.009, 'black', cl, seg=8)


def _mgr_decor():
    cl = L.coll(C_MANAGER)
    L.potted_plant('mgr_corner_plant', (-11.22, 8.35, 0), 1.65, 0.52, cl, pot='pot_white', style='fig', seed=85, pot_r=0.24, pot_h=0.45)
    # small companion plant near the visitor chairs
    L.potted_plant('mgr_door_plant', (-6.45, 8.30, 0), 1.25, 0.42, cl, pot='pot_navy', style='palm', seed=86, pot_r=0.19, pot_h=0.38)


def build_manager():
    _mgr_rug(); _mgr_desk(); _mgr_chairs(); _mgr_credenza(); _mgr_bookshelf(); _mgr_wall_art(); _mgr_decor()


# ------------------------------------------------------------------ archive
def _shelf_boards_and_frame(prefix, xc, y0, y1, width, height, levels, cl, faces=(+1, -1)):
    ym = (y0 + y1) / 2; ylen = y1 - y0
    # uprights at ends and mid
    for yy in (y0 + 0.02, ym, y1 - 0.02):
        for sgn in faces:
            xx = xc + sgn * (width / 2 - 0.02)
            L.box(f'{prefix}_upright', (xx, yy, height / 2), (0.04, 0.04, height), 'dark_metal', cl, bevel=0.004, seg=1)
    # top/bottom rails
    for sgn in faces:
        xx = xc + sgn * (width / 2 - 0.02)
        L.box(f'{prefix}_rail_top', (xx, ym, height - 0.02), (0.04, ylen, 0.04), 'dark_metal', cl, bevel=0.004, seg=1)
        L.box(f'{prefix}_rail_bot', (xx, ym, 0.06), (0.04, ylen, 0.04), 'dark_metal', cl, bevel=0.004, seg=1)
        # cross ties
        for k in range(5):
            L.box(f'{prefix}_tie', (xc, ym, 0.15 + k * 0.52), (width - 0.04, 0.035, 0.03), 'dark_metal', cl)
    # shelf boards + top board
    for k, z in enumerate(list(levels) + [height - 0.02]):
        L.box(f'{prefix}_board', (xc, ym, z - 0.017), (width - 0.03, ylen, 0.035), 'wood_oak' if k % 2 == 0 else 'light_grey', cl, bevel=0.004, seg=1, uv_scale=0.7)


def _fill_face(prefix, origin, rotz, length, levels, seed, cl, palette, box_mats):
    rng = random.Random(seed)
    lb = L.LB(origin, rotz, cl, prefix + '_')
    x_end = length - 0.07
    for li, z in enumerate(levels):
        pos = 0.06
        # sometimes start with a gap
        if rng.random() < 0.2: pos += rng.uniform(0.10, 0.22)
        guard = 0
        while pos < x_end - 0.10 and guard < 40:
            guard += 1
            rem = x_end - pos
            r = rng.random()
            if r < 0.50 and rem > 0.20:
                max_n = min(11, int((rem - 0.01) / 0.061))
                if max_n >= 2:
                    n = rng.randint(2, max_n)
                    F.binder_run(lb, (pos, -0.105, z), n, z=0.0, width=0.055, depth=0.27, height=0.32, palette=palette)
                    pos += n * 0.061 + rng.choice([0.008, 0.02, 0.035])
                    continue
            if r < 0.90 and rem > 0.37:
                mat = rng.choice(box_mats)
                sx = 0.34
                F.archive_box(lb, (pos + sx / 2, 0.0, z), size=(sx, 0.28, 0.245), mat=mat)
                pos += sx + rng.choice([0.02, 0.035])
                if rng.random() < 0.5 and x_end - pos > 0.37:
                    # second box beside it
                    mat2 = rng.choice(box_mats)
                    F.archive_box(lb, (pos + sx / 2, 0.0, z), size=(sx, 0.28, 0.245), mat=mat2)
                    pos += sx + 0.025
                continue
            # gap
            pos += rng.uniform(0.12, 0.30)
    return lb


def _archive_shelves():
    cl = L.coll(C_ARCHIVE)
    y0, y1 = 5.98, 8.72
    levels = [0.13, 0.61, 1.09, 1.57, 2.05]
    palettes = [['binder_navy', 'binder_cream', 'binder_teal', 'binder_red', 'binder_black', 'binder_green', 'binder_gold'],
                ['binder_navy', 'binder_black', 'binder_teal', 'binder_cream', 'binder_gold'],
                ['binder_red', 'binder_navy', 'binder_cream', 'binder_black', 'binder_green']]
    box_mats = ['kraft', 'box_navy', 'box_white', 'kraft']
    for ri, xc in enumerate(S.ARCHIVE['shelf_rows']):
        width = 0.54; height = 2.38
        _shelf_boards_and_frame(f'arch_run_{ri}', xc, y0, y1, width, height, levels, cl)
        # west face (faces -X): local +Y -> world -X via rotz=+90; local +X -> world +Y
        _fill_face(f'arch_run_{ri}_W', (xc - width / 2, y0, 0), math.pi / 2, y1 - y0, levels, 100 + ri * 7, cl, palettes[ri % 3], box_mats)
        # east face (faces +X): local +Y -> world +X via rotz=-90; local +X -> world -Y, origin at y1
        _fill_face(f'arch_run_{ri}_E', (xc + width / 2, y1, 0), -math.pi / 2, y1 - y0, levels, 200 + ri * 11, cl, palettes[(ri + 1) % 3], box_mats)
        # end label on the south end
        L.box(f'arch_end_back_{ri}', (xc, y0 - 0.035, 2.24), (0.40, 0.035, 0.165), 'navy_dark', cl, bevel=0.01, seg=1)
        L.sign(f'arch_end_sign_{ri}', f'archive_end_{ri+1}.png', 0.36, 0.137, (xc, y0 - 0.056, 2.24), cl, facing='-Y', emit=0.2, rough=0.5)
    # wall shelf on the east wall, front faces -X
    wall_x = 11.58; wall_front = 11.36; width = 0.42; height = 2.38
    # build only west face frame + boards (the wall closes the back)
    L.box('arch_wall_rail_top', (wall_front + 0.02, (y0 + y1) / 2, height - 0.02), (0.04, y1 - y0, 0.04), 'dark_metal', cl, bevel=0.004, seg=1)
    for yy in (y0 + 0.02, (y0 + y1) / 2, y1 - 0.02):
        L.box('arch_wall_upright', (wall_front + 0.02, yy, height / 2), (0.04, 0.04, height), 'dark_metal', cl, bevel=0.004, seg=1)
    for k, z in enumerate(list(levels) + [height - 0.02]):
        L.box('arch_wall_board', (wall_x, (y0 + y1) / 2, z - 0.017), (width, y1 - y0, 0.035), 'wood_oak' if k % 2 == 0 else 'light_grey', cl, bevel=0.004, seg=1, uv_scale=0.7)
    _fill_face('arch_wall_face', (wall_front, y0, 0), math.pi / 2, y1 - y0, levels, 303, cl, palettes[1], ['kraft', 'box_navy', 'box_white'])
    L.box('arch_wall_end_back', (wall_front - 0.03, y0 - 0.02, 2.24), (0.03, 0.06, 0.16), 'navy_dark', cl, bevel=0.006, seg=1) if False else None


def _archive_ladder():
    cl = L.coll(C_ARCHIVE)
    # rolling library ladder leaning on the second shelf run, in the middle aisle
    x_bot, x_top = 9.87, 10.27
    ya, yb = 7.48, 7.92
    for yy in (ya, yb):
        L.cyl_between('ladder_rail', (x_bot, yy, 0.06), (x_top, yy, 2.30), 0.022, 'wood_walnut', cl, seg=12, uv_scale=1.2)
        L.cyl('ladder_wheel', (x_bot, yy, 0.045), 0.045, 0.035, 'black', cl, seg=16, rot=(math.pi / 2, 0, 0), bevel=0.008)
    for k in range(7):
        t = (k + 0.7) / 7.7
        xx = x_bot + (x_top - x_bot) * t; zz = 0.06 + (2.30 - 0.06) * t
        L.cyl_between('ladder_rung', (xx, ya, zz), (xx, yb, zz), 0.016, 'wood_walnut', cl, seg=10, uv_scale=1.2)
    # brass top hooks
    for yy in (ya, yb):
        L.box('ladder_hook', (x_top + 0.02, yy, 2.30), (0.09, 0.035, 0.05), 'brass', cl, bevel=0.008, seg=1)


def _archive_workspace():
    cl = L.coll(C_ARCHIVE)
    # standing sorting table under the interior window, along the front wall
    lb = L.LB((9.80, 5.34, 0.88), 0.0, cl, 'archive_table_')
    lb.box('top', (0, 0, -0.025), (2.30, 0.50, 0.05), 'wood_oak', bevel=0.015, seg=2, uv_scale=0.7)
    for sx in (-1.0, 1.0):
        for sy in (-0.18, 0.18):
            lb.box('leg', (sx, sy, -0.44), (0.045, 0.045, 0.88), 'dark_metal', bevel=0.006, seg=1)
        lb.box('foot_rail', (sx, 0, -0.86), (0.045, 0.42, 0.045), 'dark_metal', bevel=0.004, seg=1)
    lb.box('ramp', (0.32, 0.00, 0.025), (0.38, 0.24, 0.05), 'plastic_dark', rot=(-0.08, 0, 0), bevel=0.01, seg=1)
    lb.box('label_printer', (0.02, -0.12, 0.12), (0.28, 0.20, 0.22), 'white', bevel=0.025, seg=2)
    lb.box('label_printer_top', (0.02, -0.12, 0.238), (0.24, 0.16, 0.022), 'plastic_grey', bevel=0.01, seg=1)
    lb.box('label_roll', (0.02, -0.02, 0.10), (0.16, 0.10, 0.012), 'paper', rot=(0.25, 0, 0))
    F.archive_box(lb, (-0.80, 0.0, 0.0), size=(0.34, 0.28, 0.24), mat='kraft')
    F.archive_box(lb, (-0.42, 0.0, 0.0), size=(0.34, 0.28, 0.24), mat='box_navy')
    F.paper_stack(lb, (0.60, 0.06, 0.0), n=4, rot=-0.1, size=(0.22, 0.30))
    lb.box('tape', (0.92, -0.02, 0.035), (0.12, 0.12, 0.07), 'pot_terracotta', bevel=0.02, seg=2)
    lb.box('scanner', (-0.02, 0.15, 0.025), (0.34, 0.13, 0.045), 'plastic_dark', rot=(-0.1, 0, 0), bevel=0.012, seg=2)
    # stacked archive boxes on the floor near the door corner
    F.archive_box(L.LB((6.42, 5.60, 0), 0.0, cl, 'floor_box_'), (0, 0, 0), size=(0.34, 0.28, 0.24), mat='kraft')
    F.archive_box(L.LB((6.42, 5.60, 0.25), 0.0, cl, 'floor_box2_'), (0, 0, 0), size=(0.34, 0.28, 0.24), mat='box_white')
    F.archive_box(L.LB((6.42, 5.92, 0), 0.04, cl, 'floor_box3_'), (0, 0, 0), size=(0.34, 0.28, 0.24), mat='box_navy')
    F.archive_box(L.LB((6.42, 5.27, 0), -0.03, cl, 'floor_box4_'), (0, 0, 0), size=(0.34, 0.28, 0.24), mat='kraft')
    # tall plant in the corner by the window? corner near door on west side is tight; add a small step stool instead
    L.box('archive_step', (10.98, 8.35, 0.16), (0.38, 0.30, 0.32), 'wood_walnut', cl, bevel=0.02, seg=2, uv_scale=0.6)
    L.box('archive_step_top', (10.98, 8.35, 0.33), (0.40, 0.32, 0.025), 'dark_metal', cl, bevel=0.008, seg=1)


def build_archive():
    _archive_shelves(); _archive_ladder(); _archive_workspace()


def build_rear():
    build_manager(); build_archive()
