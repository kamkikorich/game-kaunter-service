export interface CameraViewDef {
  id: string;
  name: string;
  short: string;
  description: string;
  cam: [number, number, number];
  target: [number, number, number];
  fov: number;
  cutaway?: boolean;
  top?: boolean;
  /** Hidden from the Explore viewpoint list; used only by the Shift game. */
  gameOnly?: boolean;
}

/**
 * Camera presets in Three.js coordinates (x, y, z) derived from the reviewed Blender camera
 * positions. Blender (x, y, z) -> Three.js (x, z, -y).
 */
export const CAMERA_VIEWS: CameraViewDef[] = [
  {
    id: 'entrance',
    name: 'Main entrance',
    short: 'Entrance',
    description: 'Entering the office: the central queue lane leads straight to the two service counters, with customer waiting seats on both sides.',
    cam: [0.92, 1.96, 8.85],
    target: [0, 1.32, 1.2],
    fov: 50,
  },
  {
    id: 'public_left',
    name: 'Kiosks & consultation',
    short: 'Kiosks',
    description: 'Left of the entrance: two self-service kiosks on the west wall and two customer consultation tables on a navy rug.',
    cam: [0.4, 1.76, 8.6],
    target: [-7.8, 1.1, 4.4],
    fov: 58,
  },
  {
    id: 'counters',
    name: 'Service counters',
    short: 'Counters',
    description: 'Two staffed counters only: Counter 1 is always staffed by an officer and Counter 2 by a clerk, as shown on the live roster.',
    cam: [0.60, 1.90, 7.45],
    target: [0, 1.29, 1.75],
    fov: 50,
  },
  {
    id: 'shift',
    name: 'Shift counters',
    short: 'Shift',
    description: 'Both service counters framed symmetrically for the Shift Challenge, with the queue lane centered in front.',
    cam: [0, 2.05, 8.65],
    target: [0, 1.22, 1.7],
    fov: 48,
    gameOnly: true,
  },
  {
    id: 'lobby_flow',
    name: 'Lobi & pintu masuk',
    short: 'Pintu & Lobi',
    description: 'Pandangan luas yang memaparkan pelanggan berjalan masuk dan keluar melalui pintu utama serta dilayan di kedua-dua kaunter.',
    cam: [5.4, 3.1, 8.85],
    target: [0, 1.05, 3.6],
    fov: 50,
    gameOnly: true,
  },
  {
    id: 'staff',
    name: 'Staff work floor',
    short: 'Staff floor',
    description: 'Four workstation pods in the middle of the office, with the pantry ahead and the manager office and archive at the rear.',
    cam: [0.4, 1.75, 0.9],
    target: [0, 1.08, -2.8],
    fov: 51,
  },
  {
    id: 'consult',
    name: 'Consultation area',
    short: 'Consult',
    description: 'Round oak consultation tables on the left side of the public zone, separated from the staff wing by a glazed screen.',
    cam: [-5.7, 1.62, 6.9],
    target: [-8.6, 1.15, 4.2],
    fov: 47,
  },
  {
    id: 'manager',
    name: "Manager's office",
    short: 'Manager',
    description: 'The enclosed manager office at the rear-left: executive desk, visitor chairs, bookcase, credenza and a courtyard-facing window.',
    cam: [-7.2, 1.62, -5.35],
    target: [-9.2, 1.12, -7.2],
    fov: 53,
  },
  {
    id: 'archive',
    name: 'Document archive',
    short: 'Archive',
    description: 'The supporting document archive at the rear-right: compact shelving, archive boxes, lever-arch files, a sorting table and a rolling ladder.',
    cam: [6.8, 1.62, -5.3],
    target: [9.2, 1.12, -7.5],
    fov: 53,
  },
  {
    id: 'pantry',
    name: 'Staff pantry',
    short: 'Pantry',
    description: 'A staff-only pantry between the manager office and the archive: kitchen run, dining table, banquette and lockers nearby.',
    cam: [-0.6, 1.65, -5.55],
    target: [0.2, 1.15, -8.1],
    fov: 51,
  },
  {
    id: 'top',
    name: 'Cutaway floor plan',
    short: 'Top-down',
    description: 'Ceiling hidden: entrance, central lane, waiting seats, kiosks and consultation tables at the front; staff pods in the middle; manager office, archive and pantry at the rear.',
    cam: [0, 34, 0.0001],
    target: [0, 0, 0],
    fov: 36,
    cutaway: true,
    top: true,
  },
  {
    id: 'exterior',
    name: 'Exterior approach',
    short: 'Exterior',
    description: 'Approach from the porch: the timber canopy and original PERKESO Keningau sign sit above the glazed entrance.',
    cam: [4.8, 2.25, 16.2],
    target: [0.0, 1.65, 9.0],
    fov: 35,
  },
];

export const VIEW_BY_ID = new Map(CAMERA_VIEWS.map((v) => [v.id, v]));
