"""Single source of truth for spatial layout. Dimensions are creative proposals in metres.

Blender axes: X east(+)/west(-), Y rear(+)/entrance(-), Z up. glTF: (x, y, z) -> (x, z, -y).
"""
from __future__ import annotations

BUILDING = dict(x0=-12.0, x1=12.0, y0=-9.0, y1=9.0, height=3.3, wall=0.24, inner_wall=0.16)
PUBLIC_END = -1.55          # glass screen line between public and staff areas
REAR_Y = 4.95               # front wall of manager office/archive
PANTRY_Y0 = 5.15
ROOMS = {
    'public': dict(x0=-12.0, x1=12.0, y0=-9.0, y1=-1.55, label='Ruang Awam'),
    'staff': dict(x0=-12.0, x1=12.0, y0=-1.55, y1=5.15, label='Ruang Kerja Kakitangan'),
    'pantry': dict(x0=-6.0, x1=6.0, y0=5.15, y1=9.0, label='Ruang Rehat Kakitangan'),
    'manager': dict(x0=-12.0, x1=-6.0, y0=4.95, y1=9.0, label='Bilik Pengurus'),
    'archive': dict(x0=6.0, x1=12.0, y0=4.95, y1=9.0, label='Arkib Dokumen Sokongan'),
}
ENTRANCE = dict(x0=-1.45, x1=1.45, height=2.62)
STAFF_GATE = dict(x0=5.25, x1=6.20, height=2.25)
DOORS = {
    'manager': dict(x0=-7.75, x1=-6.80, height=2.15, y=REAR_Y, style='glass'),
    'archive': dict(x0=6.55, x1=7.50, height=2.15, y=REAR_Y, style='wood'),
}
COUNTER = dict(x0=-4.75, x1=4.75, y_center=-1.78, depth=0.72, height=1.02)
COUNTER_STATIONS = [
    dict(id='counter_1', label='Kaunter 1', role='Pegawai', x=-2.42, staff_id='staff_daniel',
         seat=(-2.42, -0.70), facing='-Y', screen='counter_display_1.png', ticket_prefix='A'),
    dict(id='counter_2', label='Kaunter 2', role='Kerani', x=2.42, staff_id='staff_farah',
         seat=(2.42, -0.70), facing='-Y', screen='counter_display_2.png', ticket_prefix='B'),
]
# Customer approach points (in front of the counter screens)
for _c in COUNTER_STATIONS:
    _c['customer_position'] = (_c['x'], -2.72)
    _c['customer_facing'] = '+Y'

PODS = [
    dict(id='A', label='Penguatkuasaan', cx=-2.70, cy=0.55, sign='sign_pod_enforcement.png'),
    dict(id='B', label='Faedah & EI', cx=2.70, cy=0.55, sign='sign_pod_benefits.png'),
    dict(id='C', label='Faedah / Synergy / Akaun', cx=-2.70, cy=2.95, sign='sign_pod_ops.png'),
    dict(id='D', label='ES / Sokongan', cx=2.70, cy=2.95, sign='sign_pod_es.png'),
]
# 16 staff workstations. face_plus_y=True means the seated person faces +Y.
_STAFF_BY_DESK = {
    'A1': 'staff_adrian', 'A2': 'staff_farhan', 'A3': 'staff_johan', 'A4': 'staff_rizal',
    'B1': 'staff_daniel', 'B2': 'staff_melissa', 'B3': 'staff_nadia', 'B4': 'staff_amira',
    'C1': 'staff_farah', 'C2': 'staff_azlan', 'C3': 'staff_linda', 'C4': 'staff_marina',
    'D1': 'staff_natasha', 'D2': 'staff_alicia', 'D3': 'staff_hakim', 'D4': 'staff_rahman',
}
DESKS = []
for _pod in PODS:
    _cx, _cy = _pod['cx'], _pod['cy']
    # front row (nearer the entrance): facing +Y, ids 1 (left) and 2 (right)
    for _dx, _n in ((-0.68, 1), (0.68, 2)):
        DESKS.append(dict(id=f"{_pod['id']}{_n}", pod=_pod['id'], x=_cx + _dx, y=_cy - 0.36, chair_x=_cx + _dx,
                          chair_y=_cy - 0.86, face_plus_y=True, staff_id=_STAFF_BY_DESK[f"{_pod['id']}{_n}"], facing='+Y'))
    # back row: facing -Y, ids 4 (left) and 3 (right)
    for _dx, _n in ((-0.68, 4), (0.68, 3)):
        DESKS.append(dict(id=f"{_pod['id']}{_n}", pod=_pod['id'], x=_cx + _dx, y=_cy + 0.36, chair_x=_cx + _dx,
                          chair_y=_cy + 0.86, face_plus_y=False, staff_id=_STAFF_BY_DESK[f"{_pod['id']}{_n}"], facing='-Y'))
DESKS.sort(key=lambda d: d['id'])

MANAGER = dict(x0=-12.0, x1=-6.0, y0=4.95, y1=9.0, desk_center=(-9.0, 6.95), chair=(-9.0, 7.62),
               visitor_chairs=[(-9.62, 6.05), (-8.38, 6.05)], staff_id='staff_diana')
ARCHIVE = dict(x0=6.0, x1=12.0, y0=4.95, y1=9.0, shelf_rows=[7.58, 9.02, 10.46], shelf_y0=5.98, shelf_y1=8.72,
               wall_shelf_x=11.58, door=DOORS['archive'])
PANTRY = dict(x0=-6.0, x1=6.0, y0=5.15, y1=9.0, table=(-3.15, 7.15), fridge_x=2.45, water_x=-2.65)
KIOSKS = [
    dict(id='kiosk_1', x=-11.30, y=-7.85, facing='+X'),
    dict(id='kiosk_2', x=-11.30, y=-6.55, facing='+X'),
]
WAITING_BANKS = [
    dict(id='wait_left', cx=-3.60),
    dict(id='wait_right', cx=3.60),
]
WAITING_ROWS = [dict(id='front', y=-4.75), dict(id='rear', y=-6.65)]
WAITING_SEATS = []
for _bank in WAITING_BANKS:
    for _row in WAITING_ROWS:
        for _i in range(4):
            WAITING_SEATS.append(dict(id=f"{_bank['id']}_{_row['id']}_{_i+1}", bank=_bank['id'], row=_row['id'],
                                      x=_bank['cx'] + (_i - 1.5) * 0.60, y=_row['y'], facing='+Y'))
CONSULT_TABLES = [
    dict(id='consult_1', x=-8.35, y=-4.75, radius=0.62, seats=[(90, '+Y'), (205, 'in'), (335, 'in')]),
    dict(id='consult_2', x=-8.35, y=-3.10, radius=0.62, seats=[(90, '+Y'), (205, 'in'), (335, 'in')]),
]
CONSULT_SEATS = []
for _t in CONSULT_TABLES:
    for _k, (_az, _f) in enumerate(_t['seats']):
        _a = (_az - 90) * 3.14159265 / 180.0  # seat is outside table, facing center
        _sx = _t['x'] + (_t['radius'] + 0.42) * __import__('math').cos(_a)
        _sy = _t['y'] + (_t['radius'] + 0.42) * __import__('math').sin(_a)
        CONSULT_SEATS.append(dict(id=f"{_t['id']}_seat_{_k+1}", table=_t['id'], x=_sx, y=_sy))
# queue lane points (central aisle, entrance at y=-9 to counters)
QUEUE_LANE = [(-0.0, -8.55), (0.0, -7.25), (0.0, -6.25), (0.0, -5.15), (0.0, -4.05)]

def as_json():
    return dict(
        units='metres', axes='Blender X east, Y rear, Z up; glTF x, z, -y',
        building=BUILDING, rooms=ROOMS, entrance=ENTRANCE, staff_gate=STAFF_GATE, doors=DOORS, counter=COUNTER,
        counter_stations=COUNTER_STATIONS, pods=PODS, desks=DESKS, manager=MANAGER, archive=ARCHIVE, pantry=PANTRY,
        kiosks=KIOSKS, waiting_seats=WAITING_SEATS, consult_tables=CONSULT_TABLES, consult_seats=CONSULT_SEATS,
        queue_lane=QUEUE_LANE,
    )
