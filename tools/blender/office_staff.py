"""Staff open office workstations, support wings and pantry."""
from __future__ import annotations
import math, random
import office_lib as L
import office_spec as S
import office_furniture as F

C_PODS = 'COL_Staff_Pods'; C_SUPPORT = 'COL_Staff_Support'; C_PANTRY = 'COL_Staff_Pantry'
C_SIGN = 'COL_Staff_Signage'


def _desk(d, idx):
    cl = L.coll(C_PODS)
    # A chair faces the desk, but the desk's local +Y faces back toward the chair.
    rot = math.atan2(d['x'] - d['chair_x'], d['chair_y'] - d['y'])
    lb = L.LB((d['x'], d['y'], 0.74), rot, cl, f"desk_{d['id']}_")
    lb.box('top', (0, 0, -0.0175), (1.28, 0.62, 0.035), 'wood_oak', bevel=0.012, seg=2, uv_scale=0.7)
    # white powder-coated frame
    for sx in (-1, 1):
        for sy in (-1, 1):
            lb.box('leg', (sx * 0.58, sy * 0.25, -0.37), (0.045, 0.045, 0.70), 'light_grey', bevel=0.006, seg=1)
        lb.box('side_rail', (sx * 0.58, 0, -0.34), (0.030, 0.50, 0.045), 'light_grey', bevel=0.005, seg=1)
    lb.box('back_rail', (0, -0.25, -0.34), (1.16, 0.030, 0.045), 'light_grey', bevel=0.005, seg=1)
    # mobile drawer pedestal on the left
    lb.box('pedestal', (-0.43, -0.03, -0.43), (0.34, 0.46, 0.56), 'white', bevel=0.012, seg=2)
    for k in range(3):
        zz = -0.28 - k * 0.155
        lb.box('ped_drawer', (-0.43, 0.203, zz), (0.30, 0.012, 0.135), 'light_grey', bevel=0.006, seg=1)
        lb.box('ped_handle', (-0.43, 0.214, zz + 0.045), (0.13, 0.016, 0.016), 'steel', bevel=0.005, seg=1)
    # monitor, keyboard, mouse
    F.add_monitor(lb, 'monitor', f'monitor_ui_{(idx % 3) + 1}.png', width=0.56, height=0.315, screen_z=0.46, y=-0.13, emit=1.15)
    F.keyboard_mouse(lb, z=0.0, name='kb', y=0.14)
    lb.box('desk_mat', (0, 0.14, 0.004), (0.95, 0.42, 0.006), 'navy_dark', bevel=0.012, seg=1)
    F.desk_phone(lb, (0.50, 0.02, 0.0))
    F.pen_pot(lb, (0.46, -0.18, 0.0), mat='pot_navy')
    F.paper_stack(lb, (0.42, 0.12, 0.0), n=3, rot=0.08, size=(0.15, 0.20))
    F.document_tray(lb, (-0.50, 0.16, 0.0), mat='navy')
    F.small_plant(lb, (-0.52, -0.15, 0.0), seed=40 + idx, mat_pot='pot_white')
    # nameplate (synthetic; the web UI carries the real fictional label)
    lb.box('nameplate', (0.56, 0.25, 0.02), (0.22, 0.055, 0.055), 'gold', rot=(0.22, 0, 0), bevel=0.006, seg=1)
    lb.box('nameplate_card', (0.56, 0.264, 0.043), (0.19, 0.012, 0.032), 'paper', rot=(0.22, 0, 0), bevel=0.003, seg=1)
    return lb


def _desk_typo_fix():
    pass


def _pods():
    cl = L.coll(C_PODS); sg = L.coll(C_SIGN)
    # NOTE: the keyboard/mouse/mat in _desk are re-authored at z=0.74 via a small correction below.
    for pi, pod in enumerate(S.PODS):
        cx, cy = pod['cx'], pod['cy']
        # acoustic spine between the facing desk rows
        L.box(f"spine_{pod['id']}", (cx, cy, 0.985), (2.66, 0.055, 0.39), 'fabric_blue', cl, bevel=0.015, seg=2, uv_scale=1.2)
        L.box(f"spine_cap_{pod['id']}", (cx, cy, 1.195), (2.72, 0.085, 0.035), 'wood_oak', cl, bevel=0.01, seg=2, uv_scale=0.7)
        for sx in (-1, 1):
            L.box(f"pod_end_{pod['id']}_{sx}", (cx + sx * 1.315, cy, 0.94), (0.055, 1.45, 0.46), 'fabric_navy', cl, bevel=0.015, seg=2, uv_scale=1.2)
            L.box(f"pod_end_cap_{pod['id']}_{sx}", (cx + sx * 1.315, cy, 1.185), (0.085, 1.50, 0.03), 'wood_oak', cl, bevel=0.008, seg=2, uv_scale=0.7)
        # cable/power strip on the spine
        L.box(f"spine_power_{pod['id']}", (cx, cy - 0.045, 0.95), (1.4, 0.02, 0.06), 'plastic_dark', cl, bevel=0.008, seg=1)
        # ceiling-low label sign above the spine front
        lab = {'A': 'sign_pod_enforcement.png', 'B': 'sign_pod_benefits.png', 'C': 'sign_pod_synergy.png', 'D': 'sign_pod_es.png'}[pod['id']]
        L.box(f"pod_sign_back_{pod['id']}", (cx, cy - 0.055, 1.40), (1.02, 0.04, 0.205), 'navy_dark', sg, bevel=0.012, seg=1)
        L.sign(f"pod_sign_face_{pod['id']}", lab, 0.96, 0.192, (cx, cy - 0.080, 1.40), sg, facing='-Y', emit=0.25, rough=0.5)
        for sx in (-0.42, 0.42):
            L.cyl_between('pod_sign_post', (cx + sx, cy - 0.055, 1.21), (cx + sx, cy - 0.055, 1.32), 0.010, 'dark_metal', sg, seg=8)
    for idx, d in enumerate(S.DESKS):
        _desk(d, idx)
        rot = 0.0 if d['face_plus_y'] else math.pi
        F.task_chair('chair_' + d['id'], d['chair_x'], d['chair_y'], rot, cl, fabric='fabric_navy' if int(d['id'][1]) % 2 else 'fabric_blue')
    # side return storage cabinets at pod ends? small planters at pod corners for warmth
    for i, (x, y) in enumerate(((-4.35, 1.62), (4.35, 1.62))):
        L.potted_plant(f'pod_plant_{i}', (x, y, 0), 0.95, 0.36, L.coll(C_PODS), pot='pot_white' if i % 2 == 0 else 'pot_navy', style='fig', seed=50 + i, pot_r=0.17, pot_h=0.34)
    # area rug runner in the central aisle
    L.box('staff_aisle_runner', (0, 1.78, 0.006), (1.05, 1.65, 0.012), 'rug_navy', cl, bevel=0.015, seg=1)
    for sx in (-0.47, 0.47):
        L.box('staff_aisle_runner_border', (sx, 1.78, 0.014), (0.028, 1.54, 0.006), 'gold', cl)


def _locker_bank(prefix, x, y, rotz, n_cols, n_rows, cl, col_w=0.42, row_h=0.55, depth=0.48):
    lb = L.LB((x, y, 0), rotz, cl, prefix + '_')
    W = n_cols * col_w; Hh = n_rows * row_h
    lb.box('body', (0, 0, Hh / 2 + 0.06), (W + 0.04, depth, Hh + 0.08), 'light_grey', bevel=0.012, seg=2)
    lb.box('plinth', (0, 0, 0.035), (W + 0.01, depth - 0.04, 0.07), 'charcoal')
    for c in range(n_cols):
        for r in range(n_rows):
            dx = -W / 2 + col_w / 2 + c * col_w
            zc = 0.10 + row_h / 2 + r * row_h
            lb.box('door', (dx, depth / 2 + 0.008, zc), (col_w - 0.025, 0.022, row_h - 0.03), 'navy' if (c + r) % 3 else 'blue', bevel=0.01, seg=2)
            # ventilation slits and number/ID plate
            for k in range(4):
                lb.box('vent', (dx, depth / 2 + 0.022, zc + row_h * 0.30 - k * 0.028), (col_w * 0.45, 0.006, 0.008), 'navy_dark')
            lb.box('label', (dx - col_w * 0.18, depth / 2 + 0.023, zc + 0.02), (0.09, 0.008, 0.045), 'paper', bevel=0.003, seg=1)
            lb.box('handle', (dx + col_w * 0.30, depth / 2 + 0.035, zc), (0.022, 0.035, 0.09), 'steel', bevel=0.006, seg=1)
    return lb


def _support_left():
    cl = L.coll(C_SUPPORT); sg = L.coll(C_SIGN)
    # print / copy counter along the west wall below the staff window
    L.box('print_counter_base', (-11.62, 1.45, 0.45), (0.66, 2.20, 0.9), 'white', cl, bevel=0.02, seg=2)
    L.box('print_counter_top', (-11.60, 1.45, 0.92), (0.74, 2.30, 0.045), 'wood_oak', cl, bevel=0.015, seg=2, uv_scale=0.6)
    for i, y in enumerate((0.65, 1.20, 1.75, 2.30)):
        L.box(f'print_cab_door_{i}', (-11.28, y, 0.49), (0.025, 0.50, 0.78), 'light_grey', cl, bevel=0.01, seg=2)
        L.box(f'print_cab_handle_{i}', (-11.255, y + 0.15, 0.55), (0.022, 0.02, 0.16), 'steel', cl, bevel=0.006, seg=1)
        for k in range(2):
            L.box(f'print_cab_shelf_{i}_{k}', (-11.283, y, 0.34 + k * 0.26), (0.02, 0.44, 0.018), 'plastic_dark', cl, bevel=0.004, seg=1)
    # large multifunction copier on the floor just in front of the counter (south of the window)
    L.box('copier_riser', (-11.22, -0.78, 0.035), (0.80, 0.86, 0.07), 'dark_metal', cl, bevel=0.012, seg=1)
    F.printer_unit('copier', -11.22, -0.78, -math.pi / 2, cl, size='large')
    # desktop printer sits on the counter (lift the group to counter height)
    lb = F.printer_unit('printer_small', -11.58, 1.80, -math.pi / 2, cl, size='small')
    for o in lb.objs:
        from mathutils import Matrix
        o.matrix_world = Matrix.Translation((0, 0, 0.943)) @ o.matrix_world
    # paper reams, cutter and supplies on the counter / floor
    for i, (px, py, pz, rot) in enumerate(((-11.52, 1.12, 0.946, 0.08), (-11.58, 1.25, 0.946, -0.05), (-11.35, 2.46, 0.946, 0.04))):
        L.box(f'paper_ream_{i}', (px, py, pz + 0.035), (0.27, 0.21, 0.07), 'paper', cl, rot=(0, 0, rot), bevel=0.005, seg=1, uv_scale=1.0)
        L.box(f'paper_ream_band_{i}', (px, py, pz + 0.035), (0.055, 0.215, 0.074), 'binder_teal' if i % 2 else 'binder_gold', cl, rot=(0, 0, rot), bevel=0.002, seg=1)
    L.cyl('supply_cup', (-11.44, 0.42, 0.995), 0.07, 0.13, 'binder_teal', cl, seg=20, bevel=0.012)
    for k, (dx, dy, hh) in enumerate(((0.02, 0.01, 0.15), (-0.02, 0.02, 0.12), (0.0, -0.02, 0.18))):
        L.cyl_between(f'supply_item_{k}', (-11.44 + dx, 0.42 + dy, 0.97), (-11.44 + dx * 2, 0.42 + dy * 2, 0.97 + hh), 0.008, ['gold', 'binder_red', 'blue'][k], cl, seg=6)
    # paper stock / archive cart beside the counter
    L.box('archive_cart', (-11.28, 2.78, 0.30), (0.55, 0.42, 0.58), 'kraft', cl, bevel=0.015, seg=2, uv_scale=1.4)
    L.box('archive_cart_label', (-11.28, 2.565, 0.34), (0.26, 0.012, 0.16), 'paper', cl)
    # staff lockers against manager-office solid front wall (facing south)
    _locker_bank('staff_lockers_left', -10.30, 4.66, math.pi, 5, 3, cl, col_w=0.42, row_h=0.55, depth=0.46)
    # oak bench in front of lockers
    L.box('locker_bench_top', (-10.30, 4.05, 0.46), (2.05, 0.42, 0.055), 'wood_oak', cl, bevel=0.015, seg=2, uv_scale=0.7)
    for sx in (-0.80, 0.80):
        L.box('locker_bench_leg', (-10.30 + sx, 4.05, 0.23), (0.06, 0.36, 0.46), 'dark_metal', cl, bevel=0.01, seg=1)
    # mobile fresh-whiteboard (original generic planning board)
    L.box('board_panel', (-8.35, -0.50, 1.42), (2.0, 0.05, 1.12), 'white', cl, rot=(-0.04, 0, 0), bevel=0.015, seg=2)
    L.box('board_frame_top', (-8.35, -0.50, 1.995), (2.08, 0.07, 0.055), 'steel', cl, bevel=0.01, seg=1)
    L.box('board_frame_bot', (-8.35, -0.50, 0.86), (2.08, 0.07, 0.055), 'steel', cl, bevel=0.01, seg=1)
    for sx in (-1.02, 1.02):
        L.box('board_frame_side', (-8.35 + sx, -0.50, 1.42), (0.055, 0.07, 1.20), 'steel', cl, bevel=0.01, seg=1)
        L.cyl_between('board_leg', (-8.35 + sx * 0.92, -0.50, 0.86), (-8.35 + sx * 0.92, -0.50, 0.04), 0.025, 'steel', cl, seg=12)
        L.cyl_between('board_foot', (-8.35 + sx * 0.92, -0.86, 0.035), (-8.35 + sx * 0.92, -0.14, 0.035), 0.028, 'steel', cl, seg=12)
    # sticky-note groups and drawn columns (simple blocks)
    notes = [('blue', -1.0, 0.46), ('gold', -0.68, 0.72), ('binder_gold', -0.55, 0.28), ('binder_red', 0.15, 0.62), ('binder_teal', 0.46, 0.35), ('gold', 0.82, 0.55), ('blue', 0.72, 0.12)]
    for i, (mat, ox, oz) in enumerate(notes):
        L.box(f'note_{i}', (-8.35 + ox, -0.468, 1.42 + oz), (0.16, 0.012, 0.14), mat, cl, rot=(-0.04, 0, (-1) ** i * 0.03), bevel=0.003, seg=1)
    for i, x in enumerate((-1.20, -0.1, 1.0)):
        pass
    # standing sign on the whiteboard header
    L.sign('sign_ops_board', 'sign_pod_ops.png', 0.95, 0.158, (-8.35, -0.468, 2.08), sg, facing='+Y', emit=0.15, rough=0.5)
    L.sign('sign_ops_board_public', 'sign_pod_ops.png', 0.95, 0.158, (-8.35, -0.532, 2.08), sg, facing='-Y', emit=0.15, rough=0.5)
    for i, (mat, ox, oz) in enumerate((('binder_gold', -0.82, 0.55), ('blue', -0.48, 0.34), ('binder_red', -0.30, 0.68), ('binder_teal', 0.16, 0.50), ('gold', 0.44, 0.24), ('blue', 0.72, 0.64), ('binder_red', 0.86, 0.30))):
        L.box(f'note_public_{i}', (-8.35 + ox, -0.534, 1.42 + oz), (0.16, 0.012, 0.14), mat, cl, rot=(0.04, 0, (-1) ** i * 0.03), bevel=0.003, seg=1)
    # corner plant
    L.potted_plant('plant_staff_left_corner', (-6.65, 4.35, 0), 1.6, 0.52, cl, pot='pot_navy', style='fig', seed=61, pot_r=0.22, pot_h=0.44)


def _support_right():
    cl = L.coll(C_SUPPORT); sg = L.coll(C_SIGN)
    # pigeonhole / mail cabinet on the east wall (fronts face -X)
    lb = L.LB((11.64, 1.25, 0), math.pi / 2, cl, 'mailcab_')
    W, D, Hc = 2.05, 0.38, 1.98
    lb.box('body', (0, 0, Hc / 2), (W, D, Hc), 'wood_walnut', bevel=0.02, seg=2, uv_scale=0.7)
    lb.box('plinth', (0, 0, 0.045), (W, D - 0.04, 0.09), 'charcoal')
    cols, rows = 4, 5
    cw = (W - 0.16) / cols; rh = (Hc - 0.26) / rows
    for c in range(cols):
        for r in range(rows):
            cx = -W / 2 + 0.08 + cw * (c + 0.5); cz = 0.13 + rh * (r + 0.5)
            lb.box('cubby_back', (cx, D / 2 - 0.005, cz), (cw - 0.035, 0.015, rh - 0.035), 'charcoal')
            # content variations: papers, small parcels, binder
            rng = random.Random(c * 17 + r * 31)
            kind = rng.choice(['paper', 'paper', 'binder', 'parcel', 'empty'])
            if kind == 'paper':
                for k in range(3):
                    lb.box('cubby_paper', (cx + rng.uniform(-0.02, 0.02), D / 2 + 0.035, cz - rh / 2 + 0.035 + k * 0.018), (cw * 0.72, 0.02, 0.016), 'paper', bevel=0.002, seg=1)
            elif kind == 'binder':
                lb.box('cubby_binder', (cx, D / 2 + 0.01, cz - 0.015), (cw * 0.28, D - 0.09, rh * 0.74), rng.choice(['binder_navy', 'binder_teal', 'binder_red', 'binder_cream']), bevel=0.006, seg=1)
                lb.box('cubby_binder_lbl', (cx, D / 2 + 0.012 + (D - 0.09) / 2, cz + rh * 0.16), (cw * 0.18, 0.006, rh * 0.15), 'paper')
            elif kind == 'parcel':
                lb.box('cubby_parcel', (cx, D / 2 + 0.045, cz - rh * 0.20), (cw * 0.62, 0.25, rh * 0.38), 'kraft', bevel=0.012, seg=1, uv_scale=1.4)
                lb.box('cubby_parcel_tape', (cx, D / 2 + 0.172, cz - rh * 0.20), (0.035, 0.006, rh * 0.38), 'box_navy')
            # slot card holder
            lb.box('slot_plate', (cx, D / 2 + 0.075, cz + rh / 2 - 0.035), (cw * 0.32, 0.012, 0.045), 'gold', bevel=0.004, seg=1)
    for c in range(1, cols):
        cx = -W / 2 + 0.08 + cw * c
        lb.box('v_div', (cx, D / 2 + 0.02, Hc / 2 + 0.02), (0.028, D - 0.05, Hc - 0.16), 'wood_walnut', uv_scale=0.8)
    for r in range(1, rows):
        cz = 0.13 + rh * r
        lb.box('h_div', (0, D / 2 + 0.02, cz), (W - 0.14, D - 0.05, 0.028), 'wood_walnut', uv_scale=0.8)
    lb.box('top_cap', (0, 0.02, Hc + 0.03), (W + 0.06, D + 0.08, 0.06), 'wood_oak', bevel=0.012, seg=2, uv_scale=0.7)
    # little labels and boxes on top
    lb.box('top_box_1', (-0.60, 0, Hc + 0.12), (0.42, 0.26, 0.13), 'kraft', bevel=0.012, seg=1, uv_scale=1.4)
    lb.box('top_box_2', (0.54, 0, Hc + 0.11), (0.36, 0.24, 0.10), 'binder_teal', bevel=0.01, seg=1)
    # sign above mail cabinet
    L.sign('sign_mail_cab', 'sign_staff.png', 1.0, 0.267, (11.84, 1.25, 2.86), sg, facing='-X', emit=0.3) if False else None
    # IT / comms rack against east wall (north part), fronts face west
    lb = L.LB((11.66, 3.90, 0), math.pi / 2, cl, 'it_rack_')
    lb.box('body', (0, 0, 1.0), (0.64, 0.48, 2.0), 'charcoal', bevel=0.018, seg=2)
    lb.box('front', (0, 0.247, 1.0), (0.56, 0.018, 1.86), 'screen_black', bevel=0.01, seg=1)
    for k in range(8):
        zz = 0.22 + k * 0.21
        lb.box('unit', (0, 0.262, zz), (0.52, 0.02, 0.155), 'plastic_dark', bevel=0.008, seg=1)
        for j in range(8):
            lb.box('led', (-0.20 + j * 0.032, 0.274, zz + 0.035), (0.012, 0.006, 0.012), 'emit_green' if (j + k) % 3 else 'gold')
        for j in range(5):
            lb.box('vent', (0.06 + j * 0.035, 0.274, zz - 0.02), (0.018, 0.006, 0.055), 'black')
    # corner plant and a small recycling bin station
    L.potted_plant('plant_staff_right_corner', (11.0, 4.28, 0), 1.55, 0.50, cl, pot='pot_white', style='palm', seed=62, pot_r=0.21, pot_h=0.42)
    for i, (dx, mat) in enumerate(((0.0, 'binder_teal'), (0.34, 'binder_gold'), (0.68, 'binder_navy'))):
        L.box(f'bin_station_{i}', (8.95 + dx, 4.58, 0.32), (0.30, 0.36, 0.64), mat, cl, bevel=0.025, seg=2)
        L.box(f'bin_station_top_{i}', (8.95 + dx, 4.58, 0.655), (0.31, 0.37, 0.035), 'dark_metal', cl, bevel=0.015, seg=2)
        L.box(f'bin_station_slot_{i}', (8.95 + dx, 4.58, 0.676), (0.20, 0.24, 0.012), 'black', cl, bevel=0.02, seg=1)
    # staff notices: two poster frames on the west-facing archive side? Use the west wall side of archive? no.
    # wall clock on the archive front wall, between the door and the interior window
    L.cyl('wall_clock_rim', (7.98, 4.865, 2.44), 0.25, 0.035, 'dark_metal', sg, seg=40, rot=(math.pi / 2, 0, 0), bevel=0.012)
    L.cyl('wall_clock_body', (7.98, 4.852, 2.44), 0.225, 0.02, 'white', sg, seg=40, rot=(math.pi / 2, 0, 0), bevel=0.008)
    L.cyl_between('clock_hand_min', (7.98, 4.838, 2.44), (8.00, 4.838, 2.61), 0.008, 'black', sg, seg=8)
    L.cyl_between('clock_hand_hr', (7.98, 4.838, 2.44), (7.89, 4.838, 2.49), 0.011, 'black', sg, seg=8)
    L.cyl('clock_hub', (7.98, 4.834, 2.44), 0.022, 0.012, 'gold', sg, seg=16, rot=(math.pi / 2, 0, 0))


def _pantry():
    cl = L.coll(C_PANTRY); sg = L.coll(C_SIGN)
    # Kitchen run along the north wall, under the pantry window
    L.box('pantry_base', (0.0, 8.63, 0.45), (3.9, 0.62, 0.88), 'white', cl, bevel=0.02, seg=2)
    L.box('pantry_toe', (0.0, 8.62, 0.055), (3.86, 0.56, 0.11), 'charcoal', cl)
    L.box('pantry_top', (0.0, 8.61, 0.907), (4.0, 0.68, 0.045), 'white', cl, bevel=0.015, seg=2)
    L.box('pantry_splash', (0.0, 8.945, 1.13), (4.0, 0.022, 0.40), 'light_blue', cl, bevel=0.005, seg=1) if False else None
    # sink
    L.box('sink_rim', (-0.90, 8.61, 0.932), (0.66, 0.42, 0.012), 'steel', cl, bevel=0.035, seg=3)
    L.box('sink_basin', (-0.90, 8.61, 0.929), (0.52, 0.30, 0.014), 'charcoal', cl, bevel=0.04, seg=3)
    L.cyl_between('faucet_up', (-0.90, 8.80, 0.93), (-0.90, 8.80, 1.24), 0.022, 'steel', cl, seg=12)
    L.cyl_between('faucet_neck', (-0.90, 8.80, 1.24), (-0.90, 8.80, 1.27), 0.022, 'steel', cl, seg=12)
    L.cyl_between('faucet_spout', (-0.90, 8.80, 1.27), (-0.90, 8.62, 1.24), 0.020, 'steel', cl, seg=12)
    # cabinet doors in oak
    for i, x in enumerate((-1.55, -0.95, -0.35, 0.25, 0.85, 1.45)):
        L.box(f'pantry_door_{i}', (x, 8.318, 0.50), (0.55, 0.022, 0.72), 'wood_oak', cl, bevel=0.012, seg=2, uv_scale=0.7)
        L.box(f'pantry_door_handle_{i}', (x + (0.18 if i % 2 == 0 else -0.18), 8.295, 0.74), (0.02, 0.026, 0.14), 'brass', cl, bevel=0.006, seg=1)
        L.box(f'pantry_door_top_{i}', (x, 8.32, 0.93), (0.55, 0.018, 0.09), 'wood_walnut', cl, bevel=0.006, seg=1)
    # under-cabinet/sill LED strip
    L.box('pantry_window_led', (0.0, 8.91, 1.085), (3.8, 0.025, 0.018), 'emit_warm', cl) if False else None
    # coffee machine
    lb = L.LB((-0.35, 8.64, 0.93), 0.0, cl, 'coffee_')
    lb.box('body', (0, 0, 0.20), (0.38, 0.38, 0.40), 'charcoal', bevel=0.035, seg=3)
    lb.box('front_panel', (0, 0.195, 0.24), (0.31, 0.02, 0.26), 'steel', bevel=0.02, seg=2)
    lb.box('drip_tray', (0, 0.20, 0.035), (0.32, 0.14, 0.035), 'plastic_dark', bevel=0.012, seg=2)
    lb.box('spout', (0, 0.20, 0.17), (0.09, 0.07, 0.07), 'black', bevel=0.008, seg=1)
    lb.cyl('cup', (0, 0.20, 0.10), 0.038, 0.085, 'white', seg=18, bevel=0.008)
    lb.box('top_display', (0, 0.175, 0.36), (0.20, 0.03, 0.07), 'black', rot=(-0.25, 0, 0), bevel=0.008, seg=1)
    lb.box('top_led', (-0.10, 0.198, 0.365), (0.03, 0.012, 0.014), 'emit_green')
    # kettle and microwave
    L.cyl('kettle_body', (0.18, 8.62, 1.04), 0.10, 0.22, 'steel', cl, seg=24, r2=0.085, bevel=0.02)
    L.cyl('kettle_lid', (0.18, 8.62, 1.16), 0.075, 0.03, 'black', cl, seg=20, bevel=0.01)
    L.box('kettle_handle', (0.31, 8.62, 1.05), (0.045, 0.035, 0.17), 'black', cl, bevel=0.018, seg=2)
    L.box('microwave_body', (0.82, 8.67, 1.10), (0.52, 0.40, 0.32), 'plastic_dark', cl, bevel=0.025, seg=2)
    L.box('microwave_door', (0.74, 8.462, 1.10), (0.34, 0.018, 0.26), 'screen_black', cl, bevel=0.018, seg=2)
    L.box('microwave_panel', (1.00, 8.462, 1.10), (0.10, 0.018, 0.26), 'plastic_grey', cl, bevel=0.012, seg=2)
    L.box('microwave_handle', (0.89, 8.443, 1.10), (0.022, 0.026, 0.19), 'steel', cl, bevel=0.006, seg=1)
    # canisters on counter
    for i, x in enumerate((-1.25, -1.12, 1.33)):
        L.cyl(f'canister_{i}', (x, 8.72, 1.02), 0.065, 0.17, ['wood_oak', 'white', 'pot_terracotta'][i], cl, seg=20, bevel=0.012)
        L.cyl(f'canister_lid_{i}', (x, 8.72, 1.112), 0.07, 0.025, 'wood_walnut' if i != 1 else 'steel', cl, seg=20, bevel=0.008)
    # open plate/bowl stack and dish rack
    for i in range(4):
        L.cyl(f'plate_{i}', (-1.62, 8.66, 0.985 + i * 0.018), 0.095, 0.016, 'white', cl, seg=24, bevel=0.006)
    # tall fridge at east end of kitchen
    lb = L.LB((2.72, 8.54, 0), 0.0, cl, 'fridge_')
    lb.box('body', (0, 0, 0.99), (0.74, 0.70, 1.94), 'steel', bevel=0.035, seg=3)
    lb.box('door_lower', (0, 0.356, 0.52), (0.70, 0.035, 0.95), 'steel', bevel=0.02, seg=2)
    lb.box('door_upper', (0, 0.356, 1.48), (0.70, 0.035, 0.88), 'steel', bevel=0.02, seg=2)
    lb.box('gap', (0, 0.36, 1.00), (0.71, 0.02, 0.022), 'charcoal')
    for zz in (0.94, 1.13):
        lb.box('handle', (-0.27 if zz < 1.0 else -0.27, 0.39, zz), (0.03, 0.035, 0.30), 'dark_metal', bevel=0.01, seg=2)
    lb.box('dispenser', (0.16, 0.378, 1.36), (0.22, 0.02, 0.28), 'screen_black', bevel=0.012, seg=2)
    lb.box('dispenser_led', (0.16, 0.39, 1.44), (0.08, 0.01, 0.025), 'emit_green')
    # tall storage cabinet west of the kitchen run
    L.box('pantry_tall_cab', (-2.55, 8.67, 1.04), (0.72, 0.44, 2.08), 'white', cl, bevel=0.02, seg=2)
    L.box('pantry_tall_cab_door', (-2.55, 8.44, 1.10), (0.66, 0.025, 1.75), 'wood_oak', cl, bevel=0.015, seg=2, uv_scale=0.7)
    L.box('pantry_tall_cab_handle', (-2.35, 8.42, 1.12), (0.022, 0.028, 0.24), 'brass', cl, bevel=0.006, seg=1)
    # recycling / waste bins
    for i, (x, mat) in enumerate(((3.42, 'binder_teal'), (3.78, 'binder_gold'), (4.14, 'binder_navy'))):
        L.cyl(f'pantry_bin_{i}', (x, 8.55, 0.35), 0.15, 0.68, mat, cl, seg=24, r2=0.17, bevel=0.025)
        L.cyl(f'pantry_bin_lid_{i}', (x, 8.55, 0.70), 0.175, 0.035, 'dark_metal', cl, seg=24, bevel=0.012)
        L.cyl(f'pantry_bin_slot_{i}', (x, 8.55, 0.722), 0.09, 0.012, 'black', cl, seg=20)
    # dining table + stools
    tx, ty = S.PANTRY['table']; tw, td = 1.65, 0.82
    lb = L.LB((tx, ty, 0), 0.0, cl, 'dining_table_')
    lb.box('top', (0, 0, 0.755), (tw, td, 0.055), 'wood_oak', bevel=0.045, seg=4, uv_scale=0.7)
    for sx in (-1, 1):
        lb.box('leg', (sx * (tw / 2 - 0.16), 0, 0.37), (0.07, td - 0.18, 0.72), 'dark_metal', bevel=0.015, seg=2)
        lb.box('foot', (sx * (tw / 2 - 0.16), 0, 0.025), (0.09, td - 0.12, 0.05), 'dark_metal', bevel=0.012, seg=1)
    F.small_plant(lb, (0.0, 0.0, 0.785), seed=71, mat_pot='pot_white')
    for i, (sx, sy) in enumerate(((-0.42, -0.68), (0.42, -0.68), (-0.42, 0.68), (0.42, 0.68))):
        F.stool(f'pantry_stool_{i}', tx + sx, ty + sy, cl, fabric='fabric_blue' if i % 2 == 0 else 'fabric_cream', h=0.70)
    # upholstered banquette bench on the west wall
    L.box('banquette_base', (-5.62, 6.95, 0.23), (0.52, 2.0, 0.46), 'navy_dark', cl, bevel=0.02, seg=2)
    L.box('banquette_seat', (-5.62, 6.95, 0.49), (0.54, 2.0, 0.12), 'fabric_blue', cl, bevel=0.045, seg=3, smooth=True, uv_scale=1.3)
    L.box('banquette_back', (-5.88, 6.95, 0.86), (0.13, 2.0, 0.64), 'fabric_blue', cl, rot=(0, 0.10, 0), bevel=0.04, seg=3, smooth=True, uv_scale=1.3)
    # scatter cushions
    for i, (yy, mat) in enumerate(((6.25, 'fabric_cream'), (7.62, 'binder_gold'))):
        L.box(f'cushion_{i}', (-5.74, yy, 0.67), (0.12, 0.34, 0.30), mat, cl, rot=(0, 0.2, 0.12 * (1 if i else -1)), bevel=0.06, seg=3, smooth=True, uv_scale=1.4)
    # low side table near banquette
    L.cyl('banquette_table_top', (-4.72, 6.95, 0.47), 0.33, 0.035, 'wood_oak', cl, seg=32, bevel=0.012, uv_scale=0.9)
    L.cyl('banquette_table_leg', (-4.72, 6.95, 0.235), 0.035, 0.46, 'dark_metal', cl, seg=16)
    L.cyl('banquette_table_base', (-4.72, 6.95, 0.018), 0.22, 0.03, 'dark_metal', cl, seg=28, bevel=0.01)
    # wall posters on pantry side walls (original generic posters)
    for i, (yy, fn) in enumerate(((6.35, 'poster_1.png'), (7.35, 'poster_3.png'))):
        L.box(f'poster_frame_{i}', (-5.905, yy, 2.02), (0.03, 0.62, 0.84), 'wood_oak', cl, bevel=0.008, seg=1, uv_scale=0.8)
        L.panel(f'poster_{i}', fn, 0.52, 0.71, (-5.885, yy, 2.02), cl, facing='+X', emit=0.05, rough=0.55)
    for i, (yy, fn) in enumerate(((6.35, 'poster_2.png'), (7.35, 'poster_1.png'))):
        L.box(f'poster_frame_r_{i}', (5.905, yy, 2.02), (0.03, 0.62, 0.84), 'wood_oak', cl, bevel=0.008, seg=1, uv_scale=0.8)
        L.panel(f'poster_r_{i}', fn, 0.52, 0.71, (5.885, yy, 2.02), cl, facing='-X', emit=0.05, rough=0.55)
    # pantry room sign to the right of the window
    L.box('pantry_sign_back', (4.25, 8.93, 2.55), (1.62, 0.04, 0.42), 'navy_dark', sg, bevel=0.015, seg=2)
    L.sign('pantry_sign', 'sign_pantry.png', 1.55, 0.413, (4.25, 8.902, 2.55), sg, facing='-Y', emit=0.25)
    # plant on counter
    L.potted_plant('pantry_plant_counter', (-1.72, 8.62, 0.93), 0.45, 0.22, cl, pot='pot_white', style='desk', seed=72, pot_r=0.005, pot_h=0.005)
    # side note: pantry pendant lights are built with the ceiling


def build_staff():
    _pods(); _support_left(); _support_right(); _pantry()
