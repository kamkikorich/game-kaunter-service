"""Architecture shell, glazing, ceiling, doors and exterior for the PERKESO Keningau office."""
from __future__ import annotations
import math, random
from mathutils import Vector, Matrix
import bpy
import office_lib as L
import office_spec as S

WALL_T = S.BUILDING['wall']; INNER_T = S.BUILDING['inner_wall']; H = S.BUILDING['height']
X0, X1, Y0, Y1 = S.BUILDING['x0'], S.BUILDING['x1'], S.BUILDING['y0'], S.BUILDING['y1']

C_FLOOR = 'COL_Arch_Floor'; C_WALL = 'COL_Arch_Walls'; C_GLASS = 'COL_Arch_Glass'; C_CEIL = 'COL_Arch_Ceiling'
C_DOOR = 'COL_Arch_Doors'; C_EXT = 'COL_Ext_Surround'; C_LIGHT = 'COL_Lights'


def _wall_piece_x(xa, xb, yc, thick, za, zb, mat, cl, name, uv_scale=0.35):
    if xb - xa < 0.01 or zb - za < 0.01: return None
    return L.box(name, ((xa + xb) / 2, yc, (za + zb) / 2), (xb - xa, thick, zb - za), mat, cl, uv_scale=uv_scale)


def _wall_piece_y(ya, yb, xc, thick, za, zb, mat, cl, name, uv_scale=0.35):
    if yb - ya < 0.01 or zb - za < 0.01: return None
    return L.box(name, (xc, (ya + yb) / 2, (za + zb) / 2), (thick, yb - ya, zb - za), mat, cl, uv_scale=uv_scale)


def wall_x(name, x0, x1, yc, thick, openings, mat='wall', cl=None, za=0.0, zb=H):
    cl = cl or L.coll(C_WALL)
    ops = sorted(openings, key=lambda o: o[0]); cur = x0
    for (a, b, zs, zt) in ops:
        if a > cur: _wall_piece_x(cur, a, yc, thick, za, zb, mat, cl, name + '_solid')
        if zs > za: _wall_piece_x(a, b, yc, thick, za, min(zs, zb), mat, cl, name + '_sill')
        if zt < zb: _wall_piece_x(a, b, yc, thick, max(zt, za), zb, mat, cl, name + '_lintel')
        cur = b
    if cur < x1: _wall_piece_x(cur, x1, yc, thick, za, zb, mat, cl, name + '_solid')


def wall_y(name, y0, y1, xc, thick, openings, mat='wall', cl=None, za=0.0, zb=H):
    cl = cl or L.coll(C_WALL)
    ops = sorted(openings, key=lambda o: o[0]); cur = y0
    for (a, b, zs, zt) in ops:
        if a > cur: _wall_piece_y(cur, a, xc, thick, za, zb, mat, cl, name + '_solid')
        if zs > za: _wall_piece_y(a, b, xc, thick, za, min(zs, zb), mat, cl, name + '_sill')
        if zt < zb: _wall_piece_y(a, b, xc, thick, max(zt, za), zb, mat, cl, name + '_lintel')
        cur = b
    if cur < y1: _wall_piece_y(cur, y1, xc, thick, za, zb, mat, cl, name + '_solid')


def window_x(name, xa, xb, yc, z0, z1, coll_glass, thick=WALL_T, inner=+1, panels=2, frame_mat='dark_metal',
             glass=None, sill=True, frame_w=0.055, frame_depth=0.11, double_sill=False):
    cl = L.coll(C_WALL); gcl = coll_glass
    glass = glass or L.glass_mat('glass_clear')
    zc = (z0 + z1) / 2; w = xb - xa; h = z1 - z0
    fw = frame_w
    # frames
    L.box(name + '_jambL', (xa + fw / 2, yc, zc), (fw, frame_depth, h), frame_mat, cl, bevel=0.004, seg=1)
    L.box(name + '_jambR', (xb - fw / 2, yc, zc), (fw, frame_depth, h), frame_mat, cl, bevel=0.004, seg=1)
    L.box(name + '_head', ((xa + xb) / 2, yc, z1 - fw / 2), (w, frame_depth, fw), frame_mat, cl, bevel=0.004, seg=1)
    L.box(name + '_sillframe', ((xa + xb) / 2, yc, z0 + fw / 2), (w, frame_depth, fw), frame_mat, cl, bevel=0.004, seg=1)
    for i in range(1, panels):
        xm = xa + w * i / panels
        L.box(name + '_mullion', (xm, yc, zc), (0.04, frame_depth * 0.9, h - fw * 2), frame_mat, cl, bevel=0.003, seg=1)
    # glass pane (slightly overlapping the frame rebate)
    L.box(name + '_glass', ((xa + xb) / 2, yc, zc), (w - 0.04, 0.012, h - 0.04), glass, gcl, uv_scale=1.0)
    # interior sill
    if sill or double_sill:
        sides = [inner] if not double_sill else [-1, 1]
        for sgn in sides:
            ys = yc + sgn * (thick / 2 + 0.055)
            L.box(name + '_sill', ((xa + xb) / 2, ys, z0 - 0.018), (w + 0.16, 0.22, 0.036), 'wood_oak', cl, bevel=0.008, seg=2, uv_scale=0.6)


def window_y(name, ya, yb, xc, z0, z1, coll_glass, thick=WALL_T, inner=+1, panels=2, frame_mat='dark_metal',
             glass=None, sill=True, frame_w=0.055, frame_depth=0.11):
    cl = L.coll(C_WALL); gcl = coll_glass
    glass = glass or L.glass_mat('glass_clear')
    zc = (z0 + z1) / 2; w = yb - ya; h = z1 - z0; fw = frame_w
    L.box(name + '_jambA', (xc, ya + fw / 2, zc), (frame_depth, fw, h), frame_mat, cl, bevel=0.004, seg=1)
    L.box(name + '_jambB', (xc, yb - fw / 2, zc), (frame_depth, fw, h), frame_mat, cl, bevel=0.004, seg=1)
    L.box(name + '_head', (xc, (ya + yb) / 2, z1 - fw / 2), (frame_depth, w, fw), frame_mat, cl, bevel=0.004, seg=1)
    L.box(name + '_sillframe', (xc, (ya + yb) / 2, z0 + fw / 2), (frame_depth, w, fw), frame_mat, cl, bevel=0.004, seg=1)
    for i in range(1, panels):
        ym = ya + w * i / panels
        L.box(name + '_mullion', (xc, ym, zc), (frame_depth * 0.9, 0.04, h - fw * 2), frame_mat, cl, bevel=0.003, seg=1)
    L.box(name + '_glass', (xc, (ya + yb) / 2, zc), (0.012, w - 0.04, h - 0.04), glass, gcl, uv_scale=1.0)
    if sill:
        xs = xc + inner * (thick / 2 + 0.055)
        L.box(name + '_sill', (xs, (ya + yb) / 2, z0 - 0.018), (0.22, w + 0.16, 0.036), 'wood_oak', cl, bevel=0.008, seg=2, uv_scale=0.6)


def glazed_door(name, xa, xb, yc, height, style='glass', facing_public='-Y', sign_file=None, coll_extra=None, frame_mat='wood_oak', wall_thick=INNER_T, glass_alpha=0.18):
    wcl = L.coll(C_WALL); gcl = L.coll(C_GLASS)
    w = xb - xa; fw = 0.075
    # outer frame (both faces visible)
    L.box(name + '_frameL', (xa - fw / 2, yc, height / 2), (fw, wall_thick + 0.05, height + fw), frame_mat, wcl, bevel=0.008, seg=2, uv_scale=0.8)
    L.box(name + '_frameR', (xb + fw / 2, yc, height / 2), (fw, wall_thick + 0.05, height + fw), frame_mat, wcl, bevel=0.008, seg=2, uv_scale=0.8)
    L.box(name + '_frameTop', ((xa + xb) / 2, yc, height + fw / 2), (w + fw * 2, wall_thick + 0.05, fw), frame_mat, wcl, bevel=0.008, seg=2, uv_scale=0.8)
    # threshold
    L.box(name + '_threshold', ((xa + xb) / 2, yc, 0.012), (w, wall_thick + 0.02, 0.024), 'brass', wcl, bevel=0.004, seg=1)
    if style == 'glass':
        st = 0.085; thick = 0.045; y_leaf = yc
        L.box(name + '_stileL', (xa + st / 2 - 0.01, y_leaf, height / 2), (st, thick, height - 0.02), frame_mat, wcl, bevel=0.007, seg=2, uv_scale=0.8)
        L.box(name + '_stileR', (xb - st / 2 + 0.01, y_leaf, height / 2), (st, thick, height - 0.02), frame_mat, wcl, bevel=0.007, seg=2, uv_scale=0.8)
        L.box(name + '_railTop', ((xa + xb) / 2, y_leaf, height - st / 2 - 0.01), (w - st * 2 + 0.02, thick, st), frame_mat, wcl, bevel=0.007, seg=2, uv_scale=0.8)
        L.box(name + '_railBot', ((xa + xb) / 2, y_leaf, st / 2 + 0.01), (w - st * 2 + 0.02, thick, 0.13), frame_mat, wcl, bevel=0.007, seg=2, uv_scale=0.8)
        L.box(name + '_glass', ((xa + xb) / 2, y_leaf, height / 2 + 0.03), (w - st * 2, 0.014, height - st * 2 - 0.09), L.glass_mat('glass_door', 'C7DDEB', glass_alpha, 0.04), gcl)
        # handles both sides
        for sgn in (-1, 1):
            hx = xb - 0.13; hy = yc + sgn * 0.065
            L.cyl_between(name + '_handle', (hx, hy, 0.92), (hx, hy, 1.28), 0.014, 'steel', wcl, seg=10)
            for zz in (0.98, 1.22):
                L.cyl_between(name + '_handlepost', (hx, yc + sgn * 0.02, zz), (hx, hy, zz), 0.010, 'steel', wcl, seg=8)
    else:  # solid oak leaf with a tall frosted slit
        st = 0.11; thick = 0.055
        L.box(name + '_leaf', ((xa + xb) / 2, yc, height / 2), (w - 0.02, thick, height - 0.015), frame_mat, wcl, bevel=0.008, seg=2, uv_scale=0.7)
        L.box(name + '_slit', (xb - 0.24, yc - thick / 2 - 0.002, height * 0.62), (0.11, 0.014, height * 0.42), L.glass_mat('glass_frosted', 'CFE0E8', 0.55, 0.35, True), gcl)
        L.box(name + '_slit2', (xb - 0.24, yc + thick / 2 + 0.002, height * 0.62), (0.11, 0.014, height * 0.42), L.glass_mat('glass_frosted', 'CFE0E8', 0.55, 0.35, True), gcl)
        for sgn in (-1, 1):
            hx = xa + 0.12; hy = yc + sgn * 0.075
            L.cyl_between(name + '_handle', (hx, hy, 0.92), (hx, hy, 1.26), 0.013, 'steel', wcl, seg=10)
            for zz in (0.98, 1.20):
                L.cyl_between(name + '_handlepost', (hx, yc + sgn * 0.02, zz), (hx, hy, zz), 0.010, 'steel', wcl, seg=8)
    if sign_file:
        # small room sign beside the door on the public/staff facing side
        ysign = yc - wall_thick / 2 - 0.015 if facing_public == '-Y' else yc + wall_thick / 2 + 0.015
        L.sign(name + '_sign', sign_file, 0.82, 0.22, ((xa + xb) / 2, ysign, height + 0.30), wcl, facing=facing_public, emit=0.2)


def build_floors():
    cl = L.coll(C_FLOOR)
    # foundation slab
    L.box('foundation', (0, 0, -0.23), (24.7, 18.7, 0.36), 'charcoal', cl)
    zt = 0.0; t = 0.04; zc = zt - t / 2
    # public
    L.box('floor_public', (0, (-9.0 + S.PUBLIC_END) / 2, zc), (24.0, (-1.55) - (-9.0), t), 'floor_public', cl, uv_scale=1/3.0, uv_off=(0.22, 0.37))
    # staff zone
    L.box('floor_staff_carpet', (0, (-1.55 + 5.15) / 2, zc), (11.3, 6.7, t), 'floor_carpet', cl, uv_scale=0.5, uv_off=(0.1, 0.2))
    L.box('floor_staff_left', ((-12 - 5.65) / 2, (-1.55 + 5.15) / 2, zc), (6.35, 6.7, t), 'floor_public', cl, uv_scale=1/3.0, uv_off=(0.45, 0.1))
    L.box('floor_staff_right', ((5.65 + 12) / 2, (-1.55 + 5.15) / 2, zc), (6.35, 6.7, t), 'floor_public', cl, uv_scale=1/3.0, uv_off=(0.12, 0.55))
    # pantry (center rear)
    L.box('floor_pantry', (0, (5.15 + 9.0) / 2, zc), (12.0, 3.85, t), 'floor_wood', cl, uv_scale=0.44, uv_off=(0.1, 0.15))
    # manager + archive
    L.box('floor_manager', ((-12 - 6.0) / 2, (5.03 + 8.88) / 2, zc), (5.8, 3.85, t), 'floor_wood', cl, uv_scale=0.44, uv_off=(0.31, 0.2))
    L.box('floor_archive', ((6.0 + 12) / 2, (5.03 + 8.88) / 2, zc), (5.8, 3.85, t), 'floor_archive', cl, uv_scale=1/3.0, uv_off=(0.09, 0.27))
    # transition strips
    L.box('threshold_public_staff', (0, -1.55, 0.008), (24.0, 0.10, 0.016), 'wood_oak', cl, uv_scale=0.6)
    L.box('threshold_rear_left', ((-12 - 6.0) / 2, 4.99, 0.010), (6.0, 0.16, 0.02), 'wood_oak', cl, uv_scale=0.6)
    L.box('threshold_rear_right', ((6.0 + 12) / 2, 4.99, 0.010), (6.0, 0.16, 0.02), 'wood_oak', cl, uv_scale=0.6)
    L.box('threshold_pantry', (0, 5.15, 0.008), (12.0, 0.12, 0.016), 'wood_walnut', cl, uv_scale=0.6)


def build_outer_walls():
    cl = L.coll(C_WALL); gcl = L.coll(C_GLASS)
    # South wall (entrance side) - windows either side of the entrance glazing
    south_windows = [(-7.7, -2.15, 0.65, 2.72), (2.15, 7.7, 0.65, 2.72)]
    south_ops = [(S.ENTRANCE['x0'], S.ENTRANCE['x1'], 0.0, S.ENTRANCE['height'])] + south_windows
    wall_x('wall_south', -12.24, 12.24, -9.12, WALL_T, south_ops, mat='wall')
    for i, (a, b, z0, z1) in enumerate(south_windows):
        window_x(f'win_south_{i}', a, b, -9.12, z0, z1, gcl, thick=WALL_T, inner=+1, panels=3, sill=True)
    # North wall (rear rooms)
    north_windows = [(-10.85, -7.15, 0.85, 2.72), (-1.95, 1.95, 1.10, 2.62)]
    wall_x('wall_north', -12.24, 12.24, 9.12, WALL_T, north_windows, mat='wall')
    window_x('win_manager', -10.85, -7.15, 9.12, 0.85, 2.72, gcl, thick=WALL_T, inner=-1, panels=3)
    window_x('win_pantry', -1.95, 1.95, 9.12, 1.10, 2.62, gcl, thick=WALL_T, inner=-1, panels=3)
    # West wall
    west_windows = [(-8.15, -2.55, 0.65, 2.72), (-0.55, 4.15, 0.85, 2.70)]
    wall_y('wall_west', -9.24, 9.24, -12.12, WALL_T, west_windows, mat='wall')
    window_y('win_west_public', -8.15, -2.55, -12.12, 0.65, 2.72, gcl, thick=WALL_T, inner=+1, panels=4)
    window_y('win_west_staff', -0.55, 4.15, -12.12, 0.85, 2.70, gcl, thick=WALL_T, inner=+1, panels=4)
    # East wall
    east_windows = [(-8.15, -2.55, 0.65, 2.72), (-0.45, 4.15, 0.85, 2.70)]
    wall_y('wall_east', -9.24, 9.24, 12.12, WALL_T, east_windows, mat='wall')
    window_y('win_east_public', -8.15, -2.55, 12.12, 0.65, 2.72, gcl, thick=WALL_T, inner=-1, panels=4)
    window_y('win_east_staff', -0.45, 4.15, 12.12, 0.85, 2.70, gcl, thick=WALL_T, inner=-1, panels=4)
    # navy skirting around interior perimeter (interrupted at the entrance)
    sk_h = 0.10; sk_t = 0.028; zc = sk_h / 2
    L.box('skirt_south_L', ((-12.0 - 1.48) / 2, -9.0 + sk_t / 2, zc), (-1.48 + 12.0, sk_t, sk_h), 'navy', cl)
    L.box('skirt_south_R', ((1.48 + 12.0) / 2, -9.0 + sk_t / 2, zc), (12.0 - 1.48, sk_t, sk_h), 'navy', cl)
    L.box('skirt_west', (-12.0 + sk_t / 2, 0, zc), (sk_t, 18.0, sk_h), 'navy', cl)
    L.box('skirt_east', (12.0 - sk_t / 2, 0, zc), (sk_t, 18.0, sk_h), 'navy', cl)
    L.box('skirt_north', (0, 9.0 - sk_t / 2, zc), (24.0, sk_t, sk_h), 'navy', cl)
    # crown trim at top of perimeter walls
    L.box('crown_south', (0, -9.0 + 0.025, H - 0.055), (24.0, 0.05, 0.10), 'navy', cl)
    L.box('crown_north', (0, 9.0 - 0.025, H - 0.055), (24.0, 0.05, 0.10), 'navy', cl)
    L.box('crown_west', (-12.0 + 0.025, 0, H - 0.055), (0.05, 18.0, 0.10), 'navy', cl)
    L.box('crown_east', (12.0 - 0.025, 0, H - 0.055), (0.05, 18.0, 0.10), 'navy', cl)
    # entrance sliding glass doors
    gcl = L.coll(C_GLASS)
    ez = S.ENTRANCE['height']; ea, eb = S.ENTRANCE['x0'], S.ENTRANCE['x1']; yc = -9.12
    L.box('entrance_frameL', (ea - 0.035, yc, ez / 2), (0.07, 0.16, ez), 'dark_metal', cl, bevel=0.006, seg=1)
    L.box('entrance_frameR', (eb + 0.035, yc, ez / 2), (0.07, 0.16, ez), 'dark_metal', cl, bevel=0.006, seg=1)
    L.box('entrance_frameTop', (0, yc, ez + 0.035), (eb - ea + 0.14, 0.16, 0.07), 'dark_metal', cl, bevel=0.006, seg=1)
    L.box('entrance_frameMid', (0, yc, ez / 2), (0.055, 0.12, ez), 'dark_metal', cl, bevel=0.004, seg=1)
    # two sliding glass leaves, each with a slim stile
    for i, sgn in enumerate((-1, 1)):
        xc = sgn * (eb - ea) / 4
        ww = (eb - ea) / 2 - 0.04
        L.box(f'entrance_glass_{i}', (xc, yc, ez / 2), (ww, 0.016, ez - 0.08), L.glass_mat('glass_door', 'C7DDEB', 0.17, 0.04), gcl)
        sxx = 0 if sgn > 0 else 0
        hx = sgn * 0.18
        # pull handles on both sides near centre mullion
        for side in (-1, 1):
            hy = yc + side * 0.085
            L.cyl_between(f'entrance_handle_{i}', (hx, hy, 0.88), (hx, hy, 1.32), 0.016, 'steel', cl, seg=10)
            for zz in (0.95, 1.25):
                L.cyl_between(f'entrance_handlepost_{i}', (hx, yc + side * 0.03, zz), (hx, hy, zz), 0.011, 'steel', cl, seg=8)
    # small "automatic door" sensor box and floor mat
    L.box('entrance_sensor', (0, yc - 0.10, ez + 0.12), (0.20, 0.06, 0.06), 'black', cl, bevel=0.01, seg=1)
    L.box('entrance_mat', (0, -8.45, 0.015), (1.8, 0.95, 0.03), 'navy', cl, bevel=0.03, seg=2)


def build_public_glass():
    """Glass screens separating public and staff zones, with the staff-only gate."""
    wcl = L.coll(C_WALL); gcl = L.coll(C_GLASS)
    y = S.PUBLIC_END
    clear = L.glass_mat('glass_screen', 'B9D4E6', 0.16, 0.05)
    frost = L.glass_mat('glass_frosted', 'CFE0E8', 0.55, 0.35, True)
    navy_frost = L.glass_mat('glass_navyband', '1C3858', 0.62, 0.3, True)
    z_bot, z_top = 0.18, 3.16
    spans = [(-11.88, -4.75, [-11.88, -10.10, -8.32, -6.54, -4.75]),
             (4.75, 5.25, [4.75, 5.25]),
             (S.STAFF_GATE['x1'], 11.88, [S.STAFF_GATE['x1'], 8.03, 9.96, 11.88])]
    for si, (xa, xb, posts) in enumerate(spans):
        # plinth and top rail
        L.box(f'screen_plinth_{si}', ((xa + xb) / 2, y, 0.09), (xb - xa, 0.14, 0.18), 'navy', wcl, bevel=0.006, seg=1)
        L.box(f'screen_top_{si}', ((xa + xb) / 2, y, 3.21), (xb - xa, 0.11, 0.09), 'wood_oak', wcl, bevel=0.01, seg=2, uv_scale=0.6)
        # transparent glass field
        L.box(f'screen_glass_{si}', ((xa + xb) / 2, y, (z_bot + z_top) / 2), (xb - xa, 0.014, z_top - z_bot), clear, gcl)
        # safety manifestation band
        L.box(f'screen_band_{si}', ((xa + xb) / 2, y - 0.008, 1.10), (xb - xa, 0.012, 0.075), navy_frost, gcl)
        for px in posts:
            L.box(f'screen_post_{px:.2f}', (px, y, (z_bot + z_top) / 2 + 0.02), (0.055, 0.075, z_top - z_bot + 0.04), 'dark_metal', wcl, bevel=0.004, seg=1)
    # gate beyond the right screen: frame + transom + door leaf
    gx0, gx1 = S.STAFF_GATE['x0'], S.STAFF_GATE['x1']; gh = S.STAFF_GATE['height']; gx = (gx0 + gx1) / 2
    # transom glass above gate
    L.box('gate_transom_glass', (gx, y, (gh + z_top) / 2), (gx1 - gx0, 0.014, z_top - gh), clear, gcl)
    L.box('gate_top_rail', (gx, y, z_top + 0.01), (gx1 - gx0, 0.085, 0.07), 'dark_metal', wcl, bevel=0.005, seg=1)
    L.box('gate_frameL', (gx0 - 0.02, y, gh / 2), (0.06, 0.10, gh), 'dark_metal', wcl, bevel=0.005, seg=1)
    L.box('gate_frameR', (gx1 + 0.02, y, gh / 2), (0.06, 0.10, gh), 'dark_metal', wcl, bevel=0.005, seg=1)
    L.box('gate_head', (gx, y, gh + 0.03), (gx1 - gx0 + 0.10, 0.10, 0.06), 'dark_metal', wcl, bevel=0.005, seg=1)
    # gate door leaf: glass with oak stiles and band
    st = 0.075
    L.box('gate_stileL', (gx0 + st / 2, y, gh / 2), (st, 0.055, gh - 0.04), 'wood_oak', wcl, bevel=0.006, seg=2, uv_scale=0.7)
    L.box('gate_stileR', (gx1 - st / 2, y, gh / 2), (st, 0.055, gh - 0.04), 'wood_oak', wcl, bevel=0.006, seg=2, uv_scale=0.7)
    L.box('gate_railTop', (gx, y, gh - st / 2 - 0.02), (gx1 - gx0 - st * 2, 0.055, st), 'wood_oak', wcl, bevel=0.006, seg=2, uv_scale=0.7)
    L.box('gate_railBot', (gx, y, st / 2 + 0.02), (gx1 - gx0 - st * 2, 0.055, 0.14), 'wood_oak', wcl, bevel=0.006, seg=2, uv_scale=0.7)
    L.box('gate_glass', (gx, y, gh / 2 + 0.02), (gx1 - gx0 - st * 2, 0.014, gh - st * 2 - 0.07), clear, gcl)
    L.box('gate_band', (gx, y - 0.008, 1.10), (gx1 - gx0 - st * 2, 0.012, 0.075), navy_frost, gcl)
    L.box('gate_handle', (gx1 - 0.12, y - 0.065, 1.10), (0.03, 0.03, 0.28), 'steel', wcl, bevel=0.006, seg=1)
    # staff access sign and card reader mounted on the public side
    L.sign('sign_staff_access', 'sign_staff.png', 0.86, 0.23, (gx + 0.18, y - 0.07, 2.48), wcl, facing='-Y', emit=0.22)
    L.box('card_reader', (gx1 + 0.20, y - 0.06, 1.25), (0.075, 0.035, 0.12), 'black', wcl, bevel=0.01, seg=2)
    L.box('card_reader_led', (gx1 + 0.20, y - 0.081, 1.28), (0.028, 0.008, 0.012), 'emit_green', wcl)
    L.box('gate_plinth', (gx, y, 0.035), (gx1 - gx0, 0.10, 0.07), 'dark_metal', wcl)


def build_rear_walls():
    wcl = L.coll(C_WALL); gcl = L.coll(C_GLASS)
    # Manager office front wall: solid + door + interior glass window
    mgr_ops = [(S.DOORS['manager']['x0'], S.DOORS['manager']['x1'], 0.0, 2.15), (-8.55, -7.95, 1.10, 2.55)]
    wall_x('wall_manager_front', -12.0, -6.0 - INNER_T / 2, S.REAR_Y, INNER_T, mgr_ops, mat='wall')
    glazed_door('door_manager', S.DOORS['manager']['x0'], S.DOORS['manager']['x1'], S.REAR_Y, 2.15, style='glass', sign_file=None)
    window_x('win_manager_int', -8.55, -7.95, S.REAR_Y, 1.10, 2.55, gcl, thick=INNER_T, inner=+1, panels=1, sill=False, double_sill=True, frame_w=0.04)
    # Manager east partition
    wall_y('wall_manager_side', S.REAR_Y - INNER_T / 2, 9.0, -6.0, INNER_T, [], mat='wall')
    # Archive front wall: door + interior window
    arc_ops = [(S.DOORS['archive']['x0'], S.DOORS['archive']['x1'], 0.0, 2.15), (8.45, 11.15, 1.05, 2.60)]
    wall_x('wall_archive_front', 6.0 + INNER_T / 2, 12.0, S.REAR_Y, INNER_T, arc_ops, mat='wall')
    glazed_door('door_archive', S.DOORS['archive']['x0'], S.DOORS['archive']['x1'], S.REAR_Y, 2.15, style='wood', sign_file=None)
    window_x('win_archive_int', 8.45, 11.15, S.REAR_Y, 1.05, 2.60, gcl, thick=INNER_T, inner=+1, panels=2, sill=False, double_sill=True, frame_w=0.045)
    # Archive west partition
    wall_y('wall_archive_side', S.REAR_Y - INNER_T / 2, 9.0, 6.0, INNER_T, [], mat='wall')
    # room signs beside doors on the corridor/public side
    L.sign('sign_manager_room', 'sign_manager.png', 0.80, 0.21, (-7.26, S.REAR_Y - INNER_T / 2 - 0.02, 2.45), wcl, facing='-Y', emit=0.25)
    L.sign('sign_archive_room', 'sign_archive.png', 0.95, 0.225, (7.02, S.REAR_Y - INNER_T / 2 - 0.02, 2.42), wcl, facing='-Y', emit=0.25)
    # manager office interior wall accent: wainscot on side wall (fabric)
    L.box('mgr_side_wainscot', (-6.0 - INNER_T / 2 - 0.012, 7.0, 0.95), (0.025, 3.7, 1.9), 'fabric_navy', wcl, uv_scale=0.8)
    # glass block style accent inside archive side wall not needed


def build_ceiling():
    cl = L.coll(C_CEIL)
    # flat ceiling slab
    L.box('ceiling_slab', (0, 0, H + 0.03), (24.5, 18.5, 0.06), 'ceiling', cl)
    # wood baffle ceiling above the counters
    L.box('baffle_backing', (0, -2.08, 3.25), (10.5, 2.42, 0.035), 'charcoal', cl)
    n = 103
    for i in range(n):
        x = -5.15 + i * (10.3 / (n - 1))
        L.box(f'baffle_{i}', (x, -2.08, 3.135), (0.055, 2.30, 0.15), 'wood_oak', cl, uv_scale=0.55)
    L.box('baffle_trim_front', (0, -3.29, 3.13), (10.6, 0.10, 0.18), 'wood_walnut', cl, bevel=0.01, seg=1, uv_scale=0.5)
    L.box('baffle_trim_rear', (0, -0.87, 3.13), (10.6, 0.10, 0.18), 'wood_walnut', cl, bevel=0.01, seg=1, uv_scale=0.5)
    # LED troffers
    led_positions = []
    for x in (-8.8, -4.4, 0.0, 4.4, 8.8):
        for y in (-8.0, -6.0, -4.0):
            led_positions.append((x, y, 1.25, 0.30, 0))
    led_positions += [(-8.8, -2.15, 1.25, 0.30, 0), (8.8, -2.15, 1.25, 0.30, 0)]
    for x in (-8.6, -2.9, 2.9, 8.6):
        for y in (-0.2, 1.7, 3.6):
            led_positions.append((x, y, 1.25, 0.30, 0))
    for x in (-3.3, 0.0, 3.3):
        for y in (6.3, 8.1):
            led_positions.append((x, y, 1.25, 0.30, 0))
    for x in (-10.15, -7.65):
        for y in (6.2, 7.85):
            led_positions.append((x, y, 1.20, 0.30, 0))
    for x in (7.45, 9.60, 11.15):
        for y in (6.2, 7.85):
            led_positions.append((x, y, 0.95, 0.24, 0))
    for i, (x, y, w, h, rot) in enumerate(led_positions):
        L.box(f'led_frame_{i}', (x, y, 3.282), (w + 0.10, h + 0.10, 0.035), 'light_grey', cl)
        L.box(f'led_panel_{i}', (x, y, 3.262), (w, h, 0.02), 'emit_cool', cl)
    # air-conditioning ceiling cassettes
    for i, (x, y) in enumerate(((0.0, -5.7), (-8.5, -4.0), (0.0, 2.2), (0.0, 7.0), (9.3, 3.3))):
        L.box(f'ac_unit_{i}', (x, y, 3.262), (0.64, 0.64, 0.055), 'white', cl, bevel=0.025, seg=2)
        L.box(f'ac_vent_{i}', (x, y, 3.229), (0.46, 0.46, 0.018), 'charcoal', cl)
        L.box(f'ac_grille_{i}', (x, y, 3.217), (0.32, 0.32, 0.012), 'light_grey', cl)
    # pendants over consultation tables
    for i, t in enumerate(S.CONSULT_TABLES):
        _pendant(f'pendant_consult_{i}', (t['x'], t['y']), 2.28, cl, globes=1, warm=True)
    # manager desk pendant trio
    for i, x in enumerate((-9.65, -9.0, -8.35)):
        _pendant(f'pendant_mgr_{i}', (x, 6.95), 2.36 + (0.07 if i == 1 else 0.0), cl, globes=1, warm=True, drop_type='long')
    # pantry pendants over high table
    for i, x in enumerate((-3.9, -3.15, -2.4)):
        _pendant(f'pendant_pantry_{i}', (x, 7.15), 2.25 + (0.06 if i == 1 else 0.0), cl, globes=1, warm=True)
    # linear strip over archive entrance
    L.box('archive_linear_track', (7.02, 5.45, 3.27), (2.4, 0.06, 0.04), 'dark_metal', cl)
    L.box('archive_linear_led', (7.02, 5.45, 3.24), (2.3, 0.035, 0.02), 'emit_warm', cl)


def _pendant(name, xy, globe_z, cl, globes=1, warm=True, drop_type='cord'):
    x, y = xy
    L.cyl_between(name + '_cord', (x, y, H), (x, y, globe_z + 0.15), 0.006, 'dark_metal', cl, seg=6)
    L.cyl(name + '_canopy', (x, y, H - 0.025), 0.055, 0.03, 'brass', cl, seg=18, bevel=0.006)
    cap = L.cyl(name + '_cap', (x, y, globe_z + 0.14), 0.055, 0.055, 'brass', cl, seg=18, r2=0.035, bevel=0.008)
    L.sphere(name + '_globe', (x, y, globe_z), (0.155, 0.155, 0.165), 'emit_soft', cl, seg=22, rings=14)
    L.cyl(name + '_ring', (x, y, globe_z + 0.125), 0.075, 0.03, 'brass', cl, seg=20)


def _ex_palm(name, base, height, cl, seed=1):
    rng = random.Random(seed); bx, by, bz = base
    top = Vector((bx + rng.uniform(-0.45, 0.45), by + rng.uniform(-0.35, 0.35), bz + height * 0.82))
    mid = Vector((bx + (top.x - bx) * 0.35 + rng.uniform(-0.2, 0.2), by + (top.y - by) * 0.35, bz + height * 0.42))
    L.cyl_between(name + '_trunk1', (bx, by, bz - 0.2), mid, 0.16, 'ext_trunk', cl, seg=12, r2=0.13, uv_scale=1.5)
    L.cyl_between(name + '_trunk2', mid, top, 0.13, 'ext_trunk', cl, seg=12, r2=0.085, uv_scale=1.5)
    n = 10
    for i in range(n):
        az = 2 * math.pi * i / n + rng.uniform(-0.18, 0.18)
        L._frond(name + '_frond', top, az, height * rng.uniform(0.34, 0.46), 0.24, rng.uniform(0.10, 0.42), rng.choice(['ext_leaf', 'ext_leaf_light', 'ext_leaf_dark', 'ext_leaf']), cl)


def _ex_tree(name, base, height, cl, seed=1, radius=1.0):
    rng = random.Random(seed); bx, by, bz = base
    top = (bx + rng.uniform(-0.3, 0.3), by + rng.uniform(-0.3, 0.3), bz + height * 0.62)
    L.cyl_between(name + '_trunk', (bx, by, bz - 0.2), top, 0.20, 'ext_trunk', cl, seg=12, r2=0.12, uv_scale=1.2)
    for i in range(7):
        az = rng.uniform(0, 6.28); rr = radius * rng.uniform(0.25, 0.62); zz = top[2] + height * rng.uniform(0.02, 0.34) - rr * 0.25
        L.ico(name + f'_canopy_{i}', (top[0] + math.cos(az) * rr, top[1] + math.sin(az) * rr, zz),
              (radius * rng.uniform(0.5, 0.8), radius * rng.uniform(0.5, 0.8), height * rng.uniform(0.14, 0.21)),
              rng.choice(['ext_leaf', 'ext_leaf_light', 'ext_leaf_dark']), cl, subdiv=2)
    # smaller leaf clumps for silhouette
    for i in range(4):
        az = rng.uniform(0, 6.28); rr = radius * rng.uniform(0.45, 0.8)
        L.ico(name + f'_clump_{i}', (top[0] + math.cos(az) * rr, top[1] + math.sin(az) * rr, top[2] + height * rng.uniform(0.18, 0.38)),
              (radius * 0.42, radius * 0.42, height * 0.10), rng.choice(['ext_leaf_light', 'ext_leaf']), cl, subdiv=1)


def _hedge(name, a, b, cl, height=0.75, depth=0.55, seed=1):
    rng = random.Random(seed)
    x0, y0 = a; x1, y1 = b
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    sxx, syy = abs(x1 - x0), abs(y1 - y0)
    L.box(name, (cx, cy, height / 2 - 0.05), (max(sxx, 0.4), max(syy, 0.4), height), 'ext_hedge', cl, bevel=0.18, seg=3, uv_scale=1.0)
    n = max(3, int(max(sxx, syy) / 0.55))
    for i in range(n):
        t = (i + 0.5) / n
        px = x0 + (x1 - x0) * t; py = y0 + (y1 - y0) * t
        L.ico(name + '_leaf', (px + rng.uniform(-0.12, 0.12), py + rng.uniform(-0.2, 0.2), height + rng.uniform(-0.05, 0.12)),
              (0.36, 0.36, rng.uniform(0.28, 0.42)), rng.choice(['ext_leaf', 'ext_leaf_light', 'ext_hedge']), cl, subdiv=2)


def build_exterior():
    cl = L.coll(C_EXT)
    # outdoor ground + sky-facing lawn
    L.box('ext_lawn', (0, 6, -0.14), (90, 90, 0.06), 'ext_grass', cl, uv_scale=0.05, uv_off=(0.1, 0.2))
    # front path
    for i in range(6):
        L.box(f'ext_path_{i}', (0, -10.9 - i * 1.03, -0.094), (2.35, 0.90, 0.05), 'light_grey', cl, bevel=0.01, seg=1)
    # porch slab + step
    L.box('ext_porch', (0, -10.0, -0.05), (6.9, 2.1, 0.13), 'wall_alt', cl, bevel=0.02, seg=2)
    L.box('ext_step', (0, -11.18, -0.12), (3.4, 0.40, 0.08), 'wall_alt', cl, bevel=0.015, seg=1)
    # canopy over the entrance
    ccl = cl
    L.box('ext_canopy_slab', (0, -9.98, 2.80), (6.9, 1.92, 0.12), 'navy', ccl, bevel=0.02, seg=2)
    L.box('ext_canopy_fascia', (0, -10.94, 2.76), (6.9, 0.10, 0.68), 'navy_dark', ccl, bevel=0.015, seg=2)
    L.box('ext_canopy_fascia_top', (0, -10.995, 3.115), (6.9, 0.035, 0.035), 'gold', ccl, bevel=0.006, seg=1)
    L.box('ext_canopy_fascia_bot', (0, -10.995, 2.405), (6.9, 0.035, 0.035), 'gold', ccl, bevel=0.006, seg=1)
    L.sign('ext_canopy_brand', 'sign_main.png', 2.88, 0.648, (0, -11.001, 2.76), ccl, facing='-Y', emit=0.35, rough=0.45)
    for i in range(15):
        y = -9.15 - i * 0.12
        L.box(f'ext_canopy_batten_{i}', (0, y, 2.715), (6.6, 0.055, 0.055), 'wood_oak', ccl, uv_scale=0.6)
    for sx in (-3.25, 3.25):
        L.box(f'ext_canopy_post_{sx}', (sx, -10.82, 1.36), (0.11, 0.11, 2.76), 'dark_metal', ccl, bevel=0.01, seg=1)
        L.box(f'ext_canopy_post_base_{sx}', (sx, -10.82, 0.03), (0.28, 0.28, 0.06), 'steel', ccl, bevel=0.01, seg=1)
    # slim navy cornice band above the canopy (facade detail)
    L.box('ext_facade_cornice', (0, -9.28, 3.17), (24.2, 0.10, 0.18), 'navy', cl, bevel=0.015, seg=2)
    # facade accent bands (navy wainscot + timber fins under the front windows)
    for xa, xb in ((-12.0, -1.6), (1.6, 12.0)):
        L.box('ext_facade_base', ((xa + xb) / 2, -9.27, 0.26), (xb - xa, 0.05, 0.46), 'navy', cl, bevel=0.01, seg=1)
    for i, x in enumerate((-11.6, -10.8, -10.0, -9.2, -8.4, -7.6, -6.8, -6.0, -5.2, -4.4, -3.6, -2.8, -2.0,
                           2.0, 2.8, 3.6, 4.4, 5.2, 6.0, 6.8, 7.6, 8.4, 9.2, 10.0, 10.8, 11.6)):
        L.box(f'ext_facade_fin_{i}', (x, -9.31, 1.72), (0.075, 0.16, 2.74), 'wood_oak', cl, bevel=0.008, seg=1, uv_scale=0.7)
    # entrance planters and side benches
    for sx in (-4.25, 4.25):
        L.box(f'ext_planter_{sx}', (sx, -9.80, 0.31), (1.25, 1.15, 0.62), 'wall_alt', cl, bevel=0.03, seg=2)
        L.box(f'ext_planter_soil_{sx}', (sx, -9.80, 0.625), (1.05, 0.95, 0.03), 'soil', cl)
        L.potted_plant(f'ext_planter_plant_{sx}', (sx, -9.80, 0.63), 1.15, 0.45, cl, pot='pot_navy', style='palm', seed=5 if sx < 0 else 9, pot_r=0.01, pot_h=0.01)
    # west/east/north hedges and trees
    _hedge('hedge_west_a', (-13.7, -8.7), (-13.7, -2.3), cl, height=1.0, depth=0.8, seed=1)
    _hedge('hedge_west_b', (-13.9, -1.4), (-13.9, 4.8), cl, height=1.05, depth=0.8, seed=2)
    _hedge('hedge_east_a', (13.7, -8.7), (13.7, -2.3), cl, height=1.0, depth=0.8, seed=3)
    _hedge('hedge_east_b', (13.9, -1.4), (13.9, 4.8), cl, height=1.1, depth=0.8, seed=4)
    _hedge('hedge_north_a', (-11.5, 10.5), (-2.4, 10.5), cl, height=1.15, depth=0.8, seed=5)
    _hedge('hedge_north_b', (-1.8, 10.8), (5.8, 10.8), cl, height=1.1, depth=0.8, seed=6)
    _hedge('hedge_south_L', (-11.8, -10.7), (-5.2, -10.7), cl, height=0.85, depth=0.8, seed=7)
    _hedge('hedge_south_R', (5.2, -10.7), (11.8, -10.7), cl, height=0.85, depth=0.8, seed=8)
    west_trees = [((-15.8, -7.2), 6.3, 'palm'), ((-16.8, -4.0), 7.0, 'broad'), ((-15.4, -0.9), 5.6, 'palm'), ((-16.5, 2.2), 7.2, 'broad'), ((-15.6, 4.6), 5.9, 'palm')]
    east_trees = [((15.7, -7.0), 6.0, 'palm'), ((16.7, -3.9), 7.1, 'broad'), ((15.2, -0.8), 6.4, 'palm'), ((16.5, 2.4), 6.8, 'broad'), ((15.8, 4.4), 5.8, 'palm')]
    north_trees = [((-10.2, 12.4), 6.6, 'broad'), ((-5.8, 11.8), 5.5, 'palm'), ((-1.0, 12.6), 6.2, 'broad'), ((2.6, 11.8), 5.4, 'palm'), ((8.0, 12.6), 7.0, 'broad'), ((12.0, 11.9), 5.6, 'palm')]
    south_trees = [((-8.6, -13.6), 7.0, 'broad'), ((-6.3, -12.1), 5.6, 'palm'), ((6.5, -12.2), 5.8, 'palm'), ((8.8, -13.8), 6.8, 'broad')]
    for lst, nm in ((west_trees, 'wt'), (east_trees, 'et'), (north_trees, 'nt'), (south_trees, 'st')):
        for i, (base, h, kind) in enumerate(lst):
            if kind == 'palm': _ex_palm(f'{nm}_palm_{i}', (base[0], base[1], -0.1), h, cl, seed=i + 11)
            else: _ex_tree(f'{nm}_tree_{i}', (base[0], base[1], -0.1), h, cl, seed=i + 31, radius=1.15)
    # low shrubs around tree bases
    rng = random.Random(44)
    for i in range(16):
        side = rng.choice([-1, 1]); x = side * rng.uniform(14.2, 18.0); y = rng.uniform(-8.0, 6.0)
        L.ico(f'ext_shrub_{i}', (x, y, 0.28), (rng.uniform(0.6, 1.1), rng.uniform(0.6, 1.0), rng.uniform(0.35, 0.55)), rng.choice(['ext_leaf', 'ext_leaf_light', 'ext_hedge']), cl, subdiv=2)
    # distant tree line / hills (cheap silhouette for window views)
    for i, (x, y, sx, sy, sz) in enumerate(((-22, 34, 14, 6, 6), (4, 38, 20, 8, 8), (26, 34, 14, 5, 5), (-34, 18, 8, 14, 6), (34, 16, 8, 14, 6))):
        L.ico(f'ext_hill_{i}', (x, y, sz - 2.5), (sx, sy, sz), 'ext_leaf_dark', cl, subdiv=2, smooth=True)


def build_lights():
    """Cycles lighting. Not exported to glTF; the web app has its own light rig."""
    cl = L.coll(C_LIGHT)
    def area(name, loc, rot, energy, size, color=(1, 1, 1), size_y=None):
        ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.color = color
        if size_y:
            ld.shape = 'RECTANGLE'; ld.size = size; ld.size_y = size_y
        else: ld.size = size
        ob = bpy.data.objects.new(name, ld); cl.objects.link(ob); ob.location = loc; ob.rotation_euler = rot
        return ob
    # sun through south-west windows
    sun = bpy.data.lights.new('Sun_Daylight', 'SUN'); sun.energy = 4.2; sun.angle = math.radians(1.8); sun.color = (1.0, 0.92, 0.80)
    so = bpy.data.objects.new('Sun_Daylight', sun); cl.objects.link(so)
    so.rotation_euler = Vector((0.48, 0.72, -0.52)).to_track_quat('-Z', 'Y').to_euler()
    # warm interior areas (downward facing)
    area('L_Public_Centre', (0.0, -5.7, 3.12), (0, 0, 0), 137, 4.8, (1.0, 0.90, 0.78))
    area('L_Public_Left', (-7.8, -5.4, 3.12), (0, 0, 0), 90, 4.0, (1.0, 0.90, 0.78))
    area('L_Public_Right', (7.6, -5.4, 3.12), (0, 0, 0), 90, 4.0, (1.0, 0.90, 0.78))
    area('L_Counters', (0.0, -1.9, 2.95), (0, 0, 0), 108, 4.0, color=(1.0, 0.88, 0.74), size_y=1.8)
    area('L_Staff_A', (-3.5, 0.9, 3.12), (0, 0, 0), 112, 4.2, (0.98, 0.92, 0.84))
    area('L_Staff_B', (3.5, 0.9, 3.12), (0, 0, 0), 112, 4.2, (0.98, 0.92, 0.84))
    area('L_Staff_C', (-3.5, 3.6, 3.12), (0, 0, 0), 108, 4.2, (0.98, 0.92, 0.84))
    area('L_Staff_D', (3.5, 3.6, 3.12), (0, 0, 0), 108, 4.2, (0.98, 0.92, 0.84))
    area('L_Staff_LeftWing', (-9.0, 1.7, 3.12), (0, 0, 0), 108, 4.5, (1.0, 0.92, 0.82))
    area('L_Staff_RightWing', (9.0, 1.7, 3.12), (0, 0, 0), 108, 4.5, (1.0, 0.92, 0.82))
    area('L_Pantry', (0.0, 7.0, 3.12), (0, 0, 0), 119, 4.4, (1.0, 0.90, 0.78))
    area('L_Manager', (-9.0, 7.0, 3.12), (0, 0, 0), 108, 3.6, (1.0, 0.88, 0.72))
    area('L_Archive', (9.0, 7.1, 3.12), (0, 0, 0), 115, 4.0, (1.0, 0.93, 0.85))
    area('L_Archive_Aisle', (8.3, 7.4, 2.4), (0, 0, 0), 35, 1.0, color=(1.0, 0.9, 0.78), size_y=2.4)
    area('L_Archive_Aisle2', (9.75, 7.4, 2.4), (0, 0, 0), 35, 1.0, color=(1.0, 0.9, 0.78), size_y=2.4)
    # counter task lights
    area('L_Counter_Task_1', (-2.42, -1.75, 2.25), (0, 0, 0), 40, 1.2, color=(1.0, 0.86, 0.7), size_y=0.5)
    area('L_Counter_Task_2', (2.42, -1.75, 2.25), (0, 0, 0), 40, 1.2, color=(1.0, 0.86, 0.7), size_y=0.5)
    area('L_Porch', (0.0, -10.0, 2.66), (0, 0, 0), 45, 4.0, color=(1.0, 0.88, 0.74), size_y=1.0)
    # world: daylight-blue ambient
    w = bpy.data.worlds.get('World_Office') or bpy.data.worlds.new('World_Office')
    bpy.context.scene.world = w; w.use_nodes = True
    bg = w.node_tree.nodes.get('Background')
    bg.inputs[0].default_value = (0.50, 0.64, 0.84, 1.0)
    bg.inputs[1].default_value = 0.55


def build_architecture():
    build_floors(); build_outer_walls(); build_public_glass(); build_rear_walls(); build_ceiling(); build_exterior(); build_lights()
