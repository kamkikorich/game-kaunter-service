"""Public zone: counters, waiting area, kiosks, consultation tables, public decor."""
from __future__ import annotations
import math, random
import bpy
import office_lib as L
import office_spec as S
import office_furniture as F

C_COUNTER = 'COL_Public_Counters'; C_PGLASS = 'COL_Public_Glass'; C_WAIT = 'COL_Public_Waiting'
C_KIOSK = 'COL_Public_Kiosks'; C_CONSULT = 'COL_Public_Consult'; C_DECOR = 'COL_Public_Decor'
C_SIGN = 'COL_Public_Signage'


def _counter():
    cl = L.coll(C_COUNTER); gl = L.coll(C_PGLASS); sg = L.coll(C_SIGN)
    c = S.COUNTER; x0, x1 = c['x0'], c['x1']; yc = c['y_center']; depth = c['depth']
    yf = yc - depth / 2; yb = yc + depth / 2; top = c['height']
    L.box('counter_toe', (0, yc, 0.06), (x1 - x0, depth - 0.06, 0.12), 'charcoal', cl, bevel=0.01, seg=1)
    L.box('counter_body', (0, yc, 0.54), (x1 - x0, depth - 0.03, 0.86), 'navy', cl, bevel=0.015, seg=2)
    # fluted oak front
    n = 148
    for i in range(n):
        x = -4.66 + i * (9.32 / (n - 1))
        L.box(f'counter_slat_{i:03d}', (x, yf - 0.012, 0.47), (0.044, 0.035, 0.68), 'wood_oak', cl, bevel=0.004, seg=1, uv_scale=0.7)
    L.box('counter_gold_trim', (0, yf - 0.032, 0.845), (9.42, 0.022, 0.028), 'gold', cl, bevel=0.005, seg=1)
    # end gables
    for sx in (-1, 1):
        L.box(f'counter_gable_{sx}', (sx * (x1 - x0) / 2, yc, 0.50), (0.075, depth + 0.04, 1.0), 'wood_walnut', cl, bevel=0.012, seg=2, uv_scale=0.7)
    # top slab (quartz)
    L.box('counter_top', (0, yc - 0.01, top - 0.03), (x1 - x0 + 0.14, depth + 0.14, 0.06), 'white', cl, bevel=0.016, seg=3)
    # under-counter warm light strip on public side
    L.box('counter_led', (0, yf - 0.055, 0.94), (9.3, 0.022, 0.022), 'emit_warm', cl)
    # centre pier
    L.box('counter_pier', (0, yc, 0.56), (0.12, depth + 0.06, 0.96), 'wood_walnut', cl, bevel=0.015, seg=2, uv_scale=0.7)
    L.box('counter_pier_cap', (0, yc, 1.055), (0.20, depth + 0.10, 0.035), 'gold', cl, bevel=0.008, seg=2)
    # staff-side modesty panels (less detailed, dark navy with rails)
    L.box('counter_back_floor', (0, yb + 0.004, 0.47), (9.2, 0.02, 0.72), 'navy_dark', cl)
    # central desk plant
    L.potted_plant('counter_plant', (0.0, yc, top), 0.55, 0.28, cl, pot='pot_white', style='desk', seed=12, pot_r=0.11, pot_h=0.19)
    # height adjustable transaction ledges under two stations
    for st in S.COUNTER_STATIONS:
        x = st['x']
        L.box('counter_ledge', (x, yf - 0.02, 0.775), (2.0, 0.06, 0.035), 'wood_oak', cl, bevel=0.008, seg=1, uv_scale=0.7)
    # glass guards at both outer ends
    for sx, xa, xb in ((-1, -4.62, -3.42), (1, 3.42, 4.62)):
        y = yf - 0.11
        L.box(f'guard_glass_{sx}', ((xa + xb) / 2, y, 1.36), (xb - xa, 0.012, 0.58), L.glass_mat('glass_guard', 'BFDBEA', 0.13, 0.04), gl)
        for px in (xa, xb):
            L.cyl_between(f'guard_post_{sx}_{px}', (px, y, top), (px, y, 1.68), 0.016, 'steel', cl, seg=10)
        L.cyl_between(f'guard_top_{sx}', (xa, y, 1.67), (xb, y, 1.67), 0.014, 'steel', cl, seg=10)
    # counter stations
    ui_imgs = ['monitor_ui_1.png', 'monitor_ui_3.png']
    for k, st in enumerate(S.COUNTER_STATIONS):
        x = st['x']
        lb = L.LB((x, yc, top), 0.0, cl, st['id'] + '_')
        # StaffSystem and render_final_environment seat the actor 0.28 m right of the chair.
        mx, my = x - 0.30, yc - 0.12
        yaw = math.atan2(mx - (st['seat'][0] + 0.28), st['seat'][1] - my)
        monitor = L.LB((mx, my, top), yaw, cl, lb.prefix)
        F.add_monitor(monitor, 'staff_monitor', ui_imgs[k % len(ui_imgs)], width=0.56, height=0.32, screen_z=0.45, y=0, emit=1.25)
        F.keyboard_mouse(lb, z=0.0, name='kb', y=0.28, x=-0.30)
        lb.box('desk_mat', (0, 0.06, 0.004), (1.25, 0.72, 0.008), 'navy_dark', bevel=0.02, seg=1)
        F.desk_phone(lb, (-0.68, 0.14, 0.0))
        F.pen_pot(lb, (-0.55, -0.06, 0.0), mat='pot_navy')
        F.paper_stack(lb, (0.50, -0.20, 0.0), n=4, rot=0.08)
        F.document_tray(lb, (-0.66, 0.34, 0.0), mat='navy')
        # countertop customer-facing ticket display
        cx_local, cy_local = 0.74, -0.36
        lb.box('cdisp_post', (cx_local, cy_local, 0.10), (0.05, 0.05, 0.20), 'dark_metal', bevel=0.01, seg=1)
        lb.box('cdisp_back', (cx_local, cy_local - 0.012, 0.265), (0.35, 0.035, 0.225), 'screen_black', bevel=0.015, seg=2)
        lb.box('cdisp_foot', (cx_local, cy_local, 0.012), (0.20, 0.14, 0.024), 'dark_metal', bevel=0.008, seg=2)
        lb.panel('cdisp_screen', st['screen'], 0.315, 0.197, (cx_local, cy_local - 0.033, 0.265), facing='-Y', emit=1.15, rough=0.25)
        # small plant and scanner at station
        F.small_plant(lb, (0.86, 0.24, 0.0), seed=k + 7)
        lb.box('stamp', (0.34, 0.16, 0.03), (0.06, 0.06, 0.05), 'plastic_dark', bevel=0.015, seg=2)
        # staff task chair
        F.task_chair(st['id'] + '_chair', st['seat'][0], st['seat'][1], math.pi, cl, fabric='fabric_navy')
    # hanging main sign
    ysign = -2.40
    L.box('main_sign_back', (0, ysign + 0.035, 2.64), (3.55, 0.07, 0.86), 'navy_dark', sg, bevel=0.02, seg=2)
    L.sign('main_sign_face', 'sign_main.png', 3.42, 0.77, (0, ysign - 0.002, 2.64), sg, facing='-Y', emit=0.45, rough=0.4)
    for sx in (-1.42, 1.42):
        L.cyl_between('main_sign_rod', (sx, ysign, 3.05), (sx, ysign, 3.28), 0.014, 'dark_metal', sg, seg=8)
    # station hanging signs
    for st in S.COUNTER_STATIONS:
        x = st['x']; ysign = -2.49; zc = 2.045
        fname = 'sign_counter_1.png' if st['id'] == 'counter_1' else 'sign_counter_2.png'
        L.box('station_sign_back', (x, ysign + 0.028, zc), (1.56, 0.055, 0.46), 'navy_dark', sg, bevel=0.015, seg=2)
        L.sign('station_sign_face', fname, 1.5, 0.40, (x, ysign - 0.004, zc), sg, facing='-Y', emit=0.45, rough=0.4)
        for sx in (-0.58, 0.58):
            L.cyl_between('station_sign_rod', (x + sx, ysign, zc + 0.21), (x + sx, ysign, 3.10), 0.010, 'dark_metal', sg, seg=8)
    # counter-end feature plants
    for sx in (-1, 1):
        L.potted_plant(f'plant_counter_end_{sx}', (sx * 5.30, -2.45, 0), 1.70, 0.55, cl, pot='pot_white', style='fig', seed=3 + (sx > 0), pot_r=0.24, pot_h=0.46)


def _waiting():
    cl = L.coll(C_WAIT); sg = L.coll(C_SIGN)
    for st in S.WAITING_SEATS:
        F.waiting_chair('seat_' + st['id'], st['x'], st['y'], 0.0, cl, fabric='fabric_navy')
    # queue runner with numbered positions and guide lines
    L.box('queue_runner', (0, -5.65, 0.004), (1.36, 5.3, 0.008), 'navy_dark', sg, bevel=0.01, seg=1)
    for sx in (-0.64, 0.64):
        L.box('queue_runner_border', (sx, -5.65, 0.009), (0.035, 5.15, 0.006), 'gold', sg)
    for i, y in enumerate((-4.05, -5.15, -6.25)):
        L.box(f'queue_marker_base_{i}', (0, y, 0.013), (0.46, 0.46, 0.006), 'blue', sg, bevel=0.05, seg=3)
        L.panel(f'queue_marker_{i}', f'floor_marker_{i+1}.png', 0.36, 0.36, (0, y, 0.018), sg, facing='+Z', emit=0.0, rough=0.7)
    # entrance arrow chevrons (small gold strips) guiding to counters
    for i, y in enumerate((-3.42, -3.14, -2.86)):
        L.box(f'queue_arrow_{i}', (-0.085, y, 0.011), (0.28, 0.045, 0.006), 'gold', sg, rot=(0, 0, 0.78), bevel=0.005, seg=1)
        L.box(f'queue_arrow_b_{i}', (0.085, y, 0.011), (0.28, 0.045, 0.006), 'gold', sg, rot=(0, 0, -0.78), bevel=0.005, seg=1)
    # side bench on the east side (3 seats facing west)
    for i in range(3):
        F.waiting_chair(f'side_bench_{i}', 10.95, -6.15 + i * 0.60, math.pi / 2, cl, fabric='fabric_blue')
    # slim console table behind side bench? keep circulation open


def _kiosk(name, x, y, rotz=-math.pi / 2):
    cl = L.coll(C_KIOSK)
    lb = L.LB((x, y, 0), rotz, cl, name + '_')
    lb.box('plinth', (0, 0, 0.055), (0.68, 0.46, 0.11), 'navy_dark', bevel=0.02, seg=2)
    lb.box('plinth_trim', (0, 0, 0.115), (0.66, 0.44, 0.012), 'gold', bevel=0.004, seg=1)
    lb.box('body_lower', (0, 0, 0.50), (0.62, 0.36, 0.79), 'white', bevel=0.045, seg=3)
    # front lower decorative panel
    lb.box('front_panel', (0, 0.176, 0.50), (0.50, 0.028, 0.63), 'navy', bevel=0.02, seg=2)
    lb.box('front_gold_line', (0, 0.193, 0.81), (0.50, 0.008, 0.022), 'gold', bevel=0.003, seg=1)
    # side navy fins
    for sx in (-1, 1):
        lb.box('side_fin', (sx * 0.315, 0.0, 0.62), (0.035, 0.33, 0.88), 'navy', bevel=0.012, seg=2)
    # scanner / card pad
    lb.box('scan_pad', (0, 0.197, 0.585), (0.27, 0.035, 0.10), 'plastic_dark', rot=(0.35, 0, 0), bevel=0.018, seg=2)
    lb.box('scan_glass', (0, 0.205, 0.612), (0.17, 0.020, 0.032), 'screen_black', rot=(0.35, 0, 0), bevel=0.008, seg=1)
    lb.box('ticket_slot', (0.15, 0.193, 0.74), (0.10, 0.012, 0.018), 'black', bevel=0.004, seg=1)
    lb.box('ticket_slot_led', (0.15, 0.200, 0.76), (0.03, 0.006, 0.008), 'emit_green')
    # upper housing with screen
    lb.box('screen_house', (0, 0.11, 1.25), (0.58, 0.24, 0.70), 'navy_dark', bevel=0.035, seg=3)
    lb.box('screen_bezel', (0, 0.226, 1.255), (0.47, 0.035, 0.70), 'screen_black', bevel=0.028, seg=2)
    lb.panel('screen', 'kiosk_screen.png', 0.415, 0.650, (0, 0.247, 1.255), facing='+Y', emit=1.15, rough=0.22)
    # top hood / accent
    lb.box('hood', (0.0, 0.15, 1.625), (0.62, 0.30, 0.065), 'navy', rot=(0.12, 0, 0), bevel=0.015, seg=2)
    lb.box('hood_gold', (0.0, 0.295, 1.622), (0.62, 0.012, 0.022), 'gold', rot=(0.12, 0, 0), bevel=0.004, seg=1)
    lb.box('hood_led', (0.0, 0.245, 1.578), (0.42, 0.025, 0.012), 'emit_warm')
    return lb


def _kiosks():
    cl = L.coll(C_KIOSK); sg = L.coll(C_SIGN)
    for k in S.KIOSKS:
        _kiosk(k['id'], k['x'], k['y'])
    # kiosk sign mounted above on west wall (faces +X, into the room)
    L.sign('sign_kiosk_zone', 'sign_kiosk.png', 1.86, 0.475, (-11.90, -7.20, 2.94), sg, facing='+X', emit=0.3)
    # small floor mat in front of kiosks
    L.box('kiosk_mat', (-10.65, -7.20, 0.006), (1.1, 2.3, 0.012), 'charcoal', sg, bevel=0.03, seg=2)
    for i, y in enumerate((-6.55, -7.85)):
        L.box(f'kiosk_stand_marker_{i}', (-10.30, y, 0.016), (0.38, 0.52, 0.006), 'blue', sg, bevel=0.04, seg=2)
        L.box(f'kiosk_stand_marker_in_{i}', (-10.30, y, 0.019), (0.26, 0.40, 0.004), 'navy_dark', sg, bevel=0.03, seg=2)


def _consult():
    cl = L.coll(C_CONSULT); sg = L.coll(C_SIGN)
    # rug under consultation area
    L.box('consult_rug', (-8.35, -3.92, 0.004), (2.55, 3.95, 0.008), 'rug_navy', cl, bevel=0.015, seg=1)
    for sx in (-1, 1):
        L.box('consult_rug_border_x', (-8.35 + sx * 1.18, -3.92, 0.009), (0.035, 3.78, 0.006), 'gold', cl)
    for sy in (-1, 1):
        L.box('consult_rug_border_y', (-8.35, -3.92 + sy * 1.89, 0.009), (2.40, 0.035, 0.006), 'gold', cl)
    for k, t in enumerate(S.CONSULT_TABLES):
        tx, ty, rr = t['x'], t['y'], t['radius']
        lb = L.LB((tx, ty, 0), 0.0, cl, t['id'] + '_')
        lb.cyl('top', (0, 0, 0.745), rr, 0.045, 'wood_oak', seg=48, bevel=0.012, uv_scale=0.9)
        lb.cyl('apron', (0, 0, 0.705), rr * 0.82, 0.045, 'wood_walnut', seg=40)
        for a in (45, 135, 225, 315):
            ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
            lb.cyl_between('leg', (ca * 0.36, sa * 0.36, 0.70), (ca * 0.42, sa * 0.42, 0.03), 0.034, 'wood_oak', seg=12, r2=0.024, uv_scale=1.2)
            lb.cyl('foot', (ca * 0.42, sa * 0.42, 0.012), 0.035, 0.024, 'brass', seg=14)
        lb.cyl('stretcher_hub', (0, 0, 0.34), 0.075, 0.05, 'wood_walnut', seg=18)
        for a in (0, 90, 180, 270):
            ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
            lb.cyl_between('stretcher', (0, 0, 0.34), (ca * 0.38, sa * 0.38, 0.34), 0.022, 'wood_walnut', seg=10)
        # table-top items
        F.small_plant(lb, (0.0, 0.0, 0.768), seed=20 + k, mat_pot='pot_white')
        lb.box('brochure_stack', (0.25, -0.22, 0.775), (0.16, 0.22, 0.018), 'paper', rot=(0, 0, 0.25), bevel=0.003, seg=1)
        lb.box('brochure_top', (0.25, -0.22, 0.786), (0.15, 0.21, 0.008), 'blue', rot=(0, 0, 0.25), bevel=0.002, seg=1)
        lb.cyl('cup', (-0.26, 0.18, 0.795), 0.035, 0.085, 'white', seg=18, bevel=0.008)
    for st in S.CONSULT_SEATS:
        t = next(t for t in S.CONSULT_TABLES if t['id'] == st['table'])
        rotz = L.facing_rot(t['x'] - st['x'], t['y'] - st['y'])
        F.consult_chair('chair_' + st['id'], st['x'], st['y'], rotz, cl, fabric='fabric_blue' if st['table'] == 'consult_1' else 'fabric_cream')
    L.sign('sign_consult_zone', 'sign_consult.png', 1.90, 0.456, (-11.90, -3.95, 2.94), sg, facing='+X', emit=0.3)
    # low divider planter between consultation zone and public waiting lane
    L.box('consult_planter', (-5.75, -5.28, 0.26), (0.36, 1.75, 0.52), 'wall_alt', cl, bevel=0.04, seg=2)
    L.box('consult_planter_soil', (-5.75, -5.28, 0.526), (0.27, 1.62, 0.025), 'soil', cl)
    for i in range(5):
        L.potted_plant(f'consult_planter_plant_{i}', (-5.75, -5.28 + (i - 2) * 0.34, 0.53), 0.55, 0.26, cl, pot='pot_navy', style='desk', seed=30 + i, pot_r=0.01, pot_h=0.01)


def _public_decor():
    cl = L.coll(C_DECOR); sg = L.coll(C_SIGN)
    # large corner plants framing the public area
    plants = [(-5.95, -8.25, 1.85, 'fig', 1), (5.95, -8.25, 1.85, 'fig', 2), (9.55, -8.35, 1.65, 'palm', 3),
              (-11.15, -8.45, 1.55, 'palm', 4), (-11.15, -2.30, 1.65, 'fig', 5), (11.15, -2.35, 1.65, 'fig', 6)]
    for (x, y, h, style, seed) in plants:
        L.potted_plant(f'plant_public_{x}_{y}', (x, y, 0), h, 0.55, cl, pot='pot_white' if seed % 2 else 'pot_navy', style=style, seed=seed, pot_r=0.25 if style == 'fig' else 0.22, pot_h=0.48)
    # water cooler near east entrance corner
    lb = L.LB((11.42, -8.15, 0), math.pi / 2, cl, 'water_cooler_')
    lb.box('base', (0, 0, 0.025), (0.40, 0.40, 0.05), 'charcoal', bevel=0.015, seg=2)
    lb.box('body', (0, 0, 0.60), (0.36, 0.36, 1.10), 'white', bevel=0.04, seg=3)
    lb.box('front_inset', (0, 0.186, 0.90), (0.26, 0.02, 0.34), 'plastic_grey', bevel=0.02, seg=2)
    for i, x in enumerate((-0.06, 0.06)):
        lb.box(f'tap_{i}', (x, 0.205, 0.98), (0.035, 0.035, 0.055), 'navy' if i == 0 else 'binder_red', bevel=0.008, seg=2)
    lb.box('drip_tray', (0, 0.205, 0.76), (0.29, 0.065, 0.03), 'dark_metal', bevel=0.01, seg=2)
    lb.cyl('bottle', (0, 0, 1.40), 0.155, 0.42, L.glass_mat('glass_bottle', '7EB8E6', 0.42, 0.15), seg=28, bevel=0.035)
    lb.cyl('bottle_cap', (0, 0, 1.63), 0.07, 0.06, 'navy', seg=20, bevel=0.012)
    # standing information totem near the entrance (right side)
    lb = L.LB((8.05, -8.25, 0), math.pi, sg, 'info_totem_')
    lb.box('base', (0, 0, 0.04), (0.66, 0.34, 0.08), 'charcoal', bevel=0.02, seg=2)
    lb.box('body', (0, 0, 1.01), (0.62, 0.14, 1.94), 'white', bevel=0.035, seg=3)
    lb.box('screen_frame', (0, 0.072, 1.34), (0.52, 0.022, 0.82), 'screen_black', bevel=0.025, seg=2)
    lb.panel('screen', 'kiosk_screen.png', 0.455, 0.713, (0, 0.085, 1.34), facing='+Y', emit=1.0, rough=0.22)
    lb.box('header_band', (0, 0.075, 1.84), (0.56, 0.018, 0.10), 'navy', bevel=0.015, seg=2)
    lb.box('header_gold', (0, 0.086, 1.84), (0.34, 0.008, 0.025), 'gold', bevel=0.004, seg=1)
    # Clean welcome floor decal at the entrance (above the entrance mat).
    L.sign('welcome_floor', 'sign_welcome.png', 1.55, 0.332, (0, -8.52, 0.036), sg, facing='+Z', emit=0.0, rough=0.6)
    # umbrella stand near the entrance
    lb = L.LB((-2.35, -8.55, 0), 0.0, cl, 'umbrella_stand_')
    lb.cyl('body', (0, 0, 0.28), 0.15, 0.55, 'navy', seg=24, bevel=0.02)
    lb.cyl('rim', (0, 0, 0.555), 0.16, 0.035, 'gold', seg=24, bevel=0.008)
    for i in range(3):
        lb.cyl_between('umbrella', ((-0.04 + i * 0.04), 0.02 * (i - 1), 0.55), ((-0.08 + i * 0.07), 0.4 * (i - 1), 1.02), 0.020, ['charcoal', 'navy_dark', 'binder_red'][i], seg=8)
    # wall-mounted potted shelf of plants on glass partition? skip
    # right-side info strip: low newspaper / brochure table against the glass
    # small waiting-side notices on columns
    L.sign('exit_sign_inside', 'sign_exit.png', 0.62, 0.228, (0.0, -8.90, 2.80), sg, facing='+Y', emit=0.7, rough=0.4)


def build_public():
    _counter(); _waiting(); _kiosks(); _consult(); _public_decor()
