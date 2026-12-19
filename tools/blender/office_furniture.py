"""Reusable furniture, workstation and prop builders built from office_lib."""
from __future__ import annotations
import math, random
from mathutils import Vector
import office_lib as L
from office_lib import LB


def task_chair(prefix, x, y, rotz, cl, fabric='fabric_navy', executive=False, arms=True, scale=1.0, leather=False):
    lb = LB((x, y, 0), rotz, cl, prefix + '_')
    s = scale
    seat_w = 0.53 * s if executive else 0.50 * s
    seat_d = 0.52 * s if executive else 0.48 * s
    seat_h = 0.47 * s
    mat = 'leather_dark' if leather else fabric
    # star base with casters
    for i in range(5):
        a = math.radians(90 + i * 72)
        dx, dy = math.cos(a) * 0.30 * s, math.sin(a) * 0.30 * s
        lb.cyl_between('leg', (0, 0, 0.085), (dx, dy, 0.075), 0.022 * s, 'chrome' if executive else 'plastic_dark', seg=8)
        lb.cyl('caster', (dx, dy, 0.038), 0.034 * s, 0.045 * s, 'black', seg=12, rot=(math.radians(90), 0, 0))
    lb.cyl('hub', (0, 0, 0.09), 0.055 * s, 0.06 * s, 'chrome' if executive else 'plastic_dark', seg=16, bevel=0.01)
    lb.cyl('lift', (0, 0, 0.25 * s), 0.032 * s, 0.27 * s, 'chrome', seg=14)
    lb.cyl('lift_collar', (0, 0, 0.35 * s), 0.05 * s, 0.10 * s, 'plastic_dark', seg=14)
    # seat
    lb.box('seat_shell', (0, 0, seat_h - 0.045 * s), (seat_w + 0.015, seat_d + 0.015, 0.035 * s), 'plastic_dark', bevel=0.035 * s, seg=3, smooth=True)
    lb.box('seat', (0, 0, seat_h), (seat_w, seat_d, 0.085 * s), mat, bevel=0.04 * s, seg=3, smooth=True, uv_scale=1.4)
    # back
    back_h = 0.50 * s if executive else 0.42 * s
    back_z = seat_h + 0.30 * s + (0.06 * s if executive else 0)
    back_y = -0.235 * s
    lb.box('back_shell', (0, back_y - 0.03 * s, back_z), (seat_w + 0.01, 0.035 * s, back_h + 0.02), 'plastic_dark', rot=(0.12, 0, 0), bevel=0.02 * s, seg=2)
    lb.box('back', (0, back_y, back_z), (seat_w - 0.03 * s, 0.065 * s, back_h), mat, rot=(0.12, 0, 0), bevel=0.035 * s, seg=3, smooth=True, uv_scale=1.4)
    lb.cyl_between('back_post', (0, -0.04, seat_h - 0.04), (0, back_y - 0.015, seat_h + 0.14 * s), 0.024 * s, 'plastic_dark', seg=8)
    if executive:
        lb.box('headrest', (0, back_y - 0.055 * s, back_z + back_h / 2 + 0.15 * s), (seat_w - 0.17 * s, 0.085 * s, 0.20 * s), mat, rot=(0.12, 0, 0), bevel=0.04 * s, seg=3, smooth=True)
        lb.cyl_between('headrest_post', (0, back_y - 0.04, back_z + back_h / 2 - 0.02), (0, back_y - 0.06, back_z + back_h / 2 + 0.08), 0.018 * s, 'chrome', seg=8)
    if arms:
        for sx in (-1, 1):
            ax = sx * (seat_w / 2 + 0.055 * s)
            arm_mat = 'chrome' if executive else 'plastic_dark'
            lb.cyl_between('arm_support', (ax, -0.02, seat_h - 0.10), (ax, -0.02, seat_h + 0.235 * s), 0.021 * s, arm_mat, seg=8)
            lb.box('arm_pad', (ax, 0.015, seat_h + 0.25 * s), (0.06 * s, 0.31 * s, 0.035 * s), 'leather_dark' if executive else 'plastic_dark', bevel=0.018 * s, seg=3, smooth=True)
    return lb


def waiting_chair(prefix, x, y, rotz, cl, fabric='fabric_navy'):
    """Linked waiting seat, local +Y is the sitter's front."""
    lb = LB((x, y, 0), rotz, cl, prefix + '_')
    for sx in (-1, 1):
        xx = sx * 0.275
        # side beam, legs and armrest
        lb.cyl_between('side_beam', (xx, -0.23, 0.37), (xx, 0.23, 0.37), 0.018, 'steel', seg=10)
        lb.cyl_between('front_leg', (xx, 0.20, 0.37), (xx, 0.23, 0.02), 0.018, 'steel', seg=10)
        lb.cyl_between('rear_leg', (xx, -0.20, 0.37), (xx, -0.24, 0.02), 0.018, 'steel', seg=10)
        lb.cyl_between('arm_top', (xx, -0.22, 0.60), (xx, 0.20, 0.60), 0.020, 'steel', seg=10)
        lb.cyl_between('arm_front', (xx, 0.19, 0.37), (xx, 0.20, 0.60), 0.017, 'steel', seg=8)
        lb.cyl_between('arm_curve', (xx, 0.20, 0.60), (xx, 0.235, 0.57), 0.020, 'steel', seg=8)
        lb.cyl('foot', (xx, 0.23, 0.012), 0.026, 0.024, 'black', seg=10)
        lb.cyl('foot', (xx, -0.24, 0.012), 0.026, 0.024, 'black', seg=10)
    lb.cyl_between('under_beam', (-0.275, 0.0, 0.34), (0.275, 0.0, 0.34), 0.018, 'steel', seg=10)
    lb.box('seat', (0, 0.01, 0.425), (0.52, 0.46, 0.085), fabric, bevel=0.035, seg=3, smooth=True, uv_scale=1.4)
    lb.box('back', (0, -0.24, 0.70), (0.52, 0.07, 0.39), fabric, rot=(0.10, 0, 0), bevel=0.035, seg=3, smooth=True, uv_scale=1.4)
    for sx in (-1, 1):
        lb.cyl_between('back_support', (sx * 0.275, -0.21, 0.37), (sx * 0.275, -0.275, 0.86), 0.018, 'steel', seg=10)
    return lb


def consult_chair(prefix, x, y, rotz, cl, fabric='fabric_navy'):
    lb = LB((x, y, 0), rotz, cl, prefix + '_')
    for sx in (-1, 1):
        for sy in (-1, 1):
            lb.cyl_between('leg', (sx * 0.185, sy * 0.16, 0.40), (sx * 0.225, sy * 0.20, 0.02), 0.022, 'wood_oak', seg=10, r2=0.017, uv_scale=1.5)
        # side support for backrest
        lb.cyl_between('back_stile', (sx * 0.20, -0.18, 0.40), (sx * 0.20, -0.235, 0.94), 0.022, 'wood_oak', seg=10, uv_scale=1.5)
    lb.box('seat_frame', (0, 0, 0.395), (0.45, 0.44, 0.035), 'wood_oak', bevel=0.015, seg=2, uv_scale=1.2)
    lb.box('seat', (0, 0.0, 0.455), (0.46, 0.44, 0.08), fabric, bevel=0.035, seg=3, smooth=True, uv_scale=1.4)
    lb.box('back', (0, -0.215, 0.74), (0.45, 0.07, 0.40), fabric, rot=(0.12, 0, 0), bevel=0.035, seg=3, smooth=True, uv_scale=1.4)
    return lb


def stool(prefix, x, y, cl, fabric='fabric_blue', h=0.72, rotz=0.0):
    lb = LB((x, y, 0), rotz, cl, prefix + '_')
    for sx in (-1, 1):
        for sy in (-1, 1):
            lb.cyl_between('leg', (sx * 0.12, sy * 0.12, h - 0.04), (sx * 0.20, sy * 0.20, 0.02), 0.020, 'wood_oak', seg=10, r2=0.016, uv_scale=1.5)
        lb.cyl_between('foot_rail_x', (sx * 0.165, -0.165, 0.25), (sx * 0.165, 0.165, 0.25), 0.012, 'brass', seg=8)
    for sy in (-1, 1):
        lb.cyl_between('foot_rail_y', (-0.165, sy * 0.165, 0.25), (0.165, sy * 0.165, 0.25), 0.012, 'brass', seg=8)
    lb.cyl('seat', (0, 0, h), 0.185, 0.075, fabric, seg=28, bevel=0.03, smooth=True, uv_scale=1.5)
    return lb


def add_monitor(lb, name, img='monitor_ui_1.png', width=0.60, height=0.35, screen_z=0.43, y=-0.06, emit=1.2, stand=True, yaw_deg=0, x=0.0):
    """Monitor in the LB local frame; screen faces local +Y."""
    lb.box(name + '_bezel', (x, y - 0.016, screen_z), (width + 0.028, 0.032, height + 0.032), 'screen_black', bevel=0.009, seg=2)
    lb.box(name + '_chin', (x, y - 0.002, screen_z - height / 2 - 0.006), (width * 0.35, 0.006, 0.012), 'dark_metal')
    lb.panel(name + '_screen', img, width, height, (x, y + 0.004, screen_z), facing='+Y', emit=emit, rough=0.25)
    if stand:
        bottom = screen_z - height / 2
        neck_h = max(0.07, bottom - 0.030)
        lb.box(name + '_neck', (x, y - 0.055, 0.022 + neck_h / 2), (0.055, 0.035, neck_h + 0.02), 'plastic_dark', bevel=0.01, seg=2)
        lb.box(name + '_foot', (x, y - 0.02, 0.012), (0.28, 0.18, 0.024), 'plastic_dark', bevel=0.01, seg=2)


def keyboard_mouse(lb, z=0.0, name='kb', mat_keyboard='plastic_dark', y=0.26, x=0.0):
    lb.box(name + '_keyboard', (x, y, z + 0.012), (0.43, 0.135, 0.022), mat_keyboard, bevel=0.008, seg=2)
    lb.box(name + '_keys', (x, y, z + 0.024), (0.385, 0.095, 0.006), 'charcoal')
    lb.box(name + '_mouse', (x + 0.30, y + 0.01, z + 0.02), (0.06, 0.10, 0.035), mat_keyboard, bevel=0.02, seg=3, smooth=True)


def desk_phone(lb, loc, mat='plastic_dark'):
    x, y, z = loc
    lb.box('phone_body', (x, y, z + 0.035), (0.20, 0.17, 0.055), mat, rot=(0.15, 0, 0), bevel=0.02, seg=2)
    lb.box('phone_handset', (x, y - 0.03, z + 0.085), (0.20, 0.055, 0.04), mat, rot=(0.15, 0, 0), bevel=0.018, seg=2)
    lb.box('phone_screen', (x + 0.04, y + 0.055, z + 0.078), (0.075, 0.035, 0.008), 'screen_black', rot=(0.15, 0, 0), bevel=0.005, seg=1)


def pen_pot(lb, loc, mat='pot_navy'):
    x, y, z = loc
    lb.cyl('pen_pot', (x, y, z + 0.055), 0.045, 0.11, mat, seg=18, bevel=0.01)
    for i, (dx, dy, hh) in enumerate(((0.01, 0.01, 0.22), (-0.015, 0.005, 0.18), (0.0, -0.015, 0.20))):
        lb.cyl_between(f'pen_{i}', (x + dx * 0.4, y + dy * 0.4, z + 0.04), (x + dx, y + dy, z + 0.04 + hh), 0.006, ['gold', 'navy', 'binder_red'][i], seg=6)


def paper_stack(lb, loc, n=3, rot=0.0, size=(0.21, 0.29)):
    x, y, z = loc
    for i in range(n):
        lb.box(f'paper_{i}', (x + (i % 2) * 0.008, y, z + 0.006 + i * 0.012), (size[0], size[1], 0.010), 'paper', rot=(0, 0, rot + (i - 1) * 0.035), bevel=0.002, seg=1)


def document_tray(lb, loc, mat='navy'):
    x, y, z = loc
    for i in range(2):
        zz = z + 0.015 + i * 0.065
        lb.box('tray_base', (x, y, zz), (0.27, 0.34, 0.012), mat, bevel=0.006, seg=2)
        lb.box('tray_paper', (x, y, zz + 0.012), (0.23, 0.30, 0.012), 'paper', rot=(0, 0, 0.04 * (i - 0.5)))
        for sx in (-1, 1):
            lb.box('tray_side', (x + sx * 0.132, y, zz + 0.024), (0.010, 0.34, 0.045), mat, bevel=0.003, seg=1)
        lb.box('tray_front', (x, y + 0.165, zz + 0.02), (0.27, 0.012, 0.035), mat, bevel=0.004, seg=1)


def small_plant(lb, loc, seed=1, mat_pot='pot_white'):
    x, y, z = loc
    lb.cyl('pot', (x, y, z + 0.075), 0.07, 0.15, mat_pot, seg=20, r2=0.055, bevel=0.008)
    lb.cyl('soil', (x, y, z + 0.148), 0.06, 0.012, 'soil', seg=16)
    rng = random.Random(seed)
    for i in range(6):
        az = 2 * math.pi * i / 6 + rng.uniform(-0.2, 0.2)
        elev = rng.uniform(0.55, 1.0)
        base = (x, y, z + 0.15)
        # local leaf, built with the leaf helper then transformed through the LB matrix
        lb.leaf('leaf', base, az, rng.uniform(0.16, 0.22), rng.uniform(0.08, 0.11), elev, rng.choice(['leaf_green', 'leaf_light', 'leaf_dark']))


def binder_run(lb, start, count, z=0.0, axis='x', width=0.055, depth=0.27, height=0.32, palette=None, gap=0.006, lean_every=0):
    """Row of lever-arch files on a shelf. Local frame; extent along local X at y=const."""
    palette = palette or ['binder_navy', 'binder_cream', 'binder_teal', 'binder_red', 'binder_black', 'binder_green', 'binder_gold']
    rng = random.Random(int(abs(start[0] * 1000 + start[1] * 100)) + count)
    x0, y0, z0 = start
    for i in range(count):
        px = x0 + i * (width + gap)
        h = height * rng.uniform(0.92, 1.04)
        mat = palette[int(rng.random() * len(palette)) % len(palette)]
        lb.box(f'binder_{i}', (px + width / 2, y0, z0 + h / 2 + z), (width, depth, h), mat, bevel=0.004, seg=1)
        # spine label and finger hole
        lb.box(f'binder_{i}_lbl', (px + width / 2, y0 + depth / 2 + 0.002, z0 + z + h * 0.68), (width * 0.62, 0.004, h * 0.26), 'paper')
        lb.cyl(f'binder_{i}_hole', (px + width / 2, y0 + depth / 2 + 0.003, z0 + z + h * 0.22), min(width * 0.22, 0.012), 0.004, 'black', seg=10, rot=(math.radians(90), 0, 0))


def archive_box(lb, loc, size=(0.34, 0.28, 0.24), rot=0.0, label=True, mat='kraft'):
    x, y, z = loc
    sx, sy, sz = size
    lb.box('abox', (x, y, z + sz / 2), (sx, sy, sz), mat, rot=(0, 0, rot), bevel=0.006, seg=1, uv_scale=1.5)
    lb.box('abox_lid', (x, y, z + sz - 0.012), (sx + 0.008, sy + 0.008, 0.032), 'box_white' if mat == 'box_navy' else 'kraft', rot=(0, 0, rot), bevel=0.004, seg=1, uv_scale=1.5)
    if label:
        c, s = math.cos(rot), math.sin(rot)
        # label on the front (-Y in local); LB local +Y is front, use -Y-facing label oriented with the box
        lb.box('abox_label', (x, y + sy / 2 + 0.002, z + sz * 0.52), (sx * 0.62, 0.004, sz * 0.38), 'paper', rot=(0, 0, rot))
        lb.box('abox_label_band', (x, y + sy / 2 + 0.004, z + sz * 0.72), (sx * 0.62, 0.004, sz * 0.07), 'navy', rot=(0, 0, rot))


def printer_unit(prefix, x, y, rotz, cl, size='large', controls=True):
    """Multifunction printer/copier; local +Y is the operating front."""
    lb = LB((x, y, 0), rotz, cl, prefix + '_')
    w = 0.72 if size == 'large' else 0.48
    d = 0.64 if size == 'large' else 0.46
    h = 1.05 if size == 'large' else 0.58
    lb.box('body', (0, 0, h / 2), (w, d, h), 'white', bevel=0.035, seg=3)
    lb.box('toe', (0, 0, 0.05), (w - 0.06, d - 0.06, 0.10), 'charcoal')
    # drawer lines and paper trays
    n = 3 if size == 'large' else 2
    for i in range(n):
        zz = 0.18 + i * (h * 0.23)
        lb.box(f'drawer_{i}', (0, d / 2 + 0.006, zz), (w - 0.10, 0.012, h * 0.20), 'plastic_grey', bevel=0.01, seg=2)
        lb.box(f'drawer_handle_{i}', (0, d / 2 + 0.025, zz + h * 0.045), (w * 0.38, 0.022, 0.028), 'charcoal', bevel=0.008, seg=2)
        lb.box(f'drawer_tray_{i}', (0, d / 2 + 0.016, zz - h * 0.03), (w - 0.18, 0.03, 0.02), 'paper')
    # scanner top
    lb.box('scanner_top', (0, 0, h + 0.035), (w + 0.03, d + 0.02, 0.07), 'plastic_grey', bevel=0.025, seg=3)
    lb.box('scanner_lid', (0, -0.03, h + 0.071), (w - 0.06, d - 0.10, 0.022), 'white', bevel=0.012, seg=2)
    lb.box('feeder', (0, -d / 2 + 0.11, h + 0.085), (w * 0.62, 0.22, 0.035), 'plastic_dark', rot=(0.10, 0, 0), bevel=0.012, seg=2)
    # control panel
    if controls:
        lb.box('control_panel', (w * 0.24, d / 2 - 0.02, h + 0.085), (w * 0.34, d * 0.22, 0.035), 'plastic_dark', rot=(0.28, 0, 0), bevel=0.01, seg=2)
        lb.panel('control_screen', 'kiosk_screen.png' if size == 'large' else 'counter_display_1.png', w * 0.18, 0.14, (w * 0.24, d / 2 + 0.018, h + 0.125), facing='+Y', emit=0.8, rough=0.25, extra=None)
    return lb
