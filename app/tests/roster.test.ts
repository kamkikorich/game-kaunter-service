import { describe, expect, it } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALL_CHARACTER_ARCHETYPES,
  CUSTOMER_ARCHETYPES,
  STAFF_ARCHETYPES,
  STAFF_BY_ID,
  STAFF_ROSTER,
  STAFF_SUMMARY,
  assertRosterInvariants,
} from '../src/data/roster';
import { OFFICE_LAYOUT } from '../src/data/layout';
import { COUNTER_STAFF_CONFIG, validateCounterStaffing } from '../src/sim/queue';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../..');

describe('staff roster and organisation', () => {
  it('satisfies the 17-person staffing brief', () => {
    expect(() => assertRosterInvariants()).not.toThrow();
    expect(STAFF_SUMMARY).toEqual({ total: 17, female: 9, male: 8, counterStaff: 2, managers: 1, deskStaff: 14 });
    expect(STAFF_ROSTER).toHaveLength(17);
    expect(new Set(STAFF_ROSTER.map((s) => s.id)).size).toBe(17);
    expect(new Set(STAFF_ROSTER.map((s) => s.badge)).size).toBe(17);
  });

  it('matches the required role/gender composition', () => {
    const byRole = (role: string) => STAFF_ROSTER.filter((s) => s.role === role);
    expect(STAFF_ROSTER.filter((s) => s.role === 'Pengurus')).toMatchObject([{ gender: 'F' }]);
    expect(byRole('Ketua Unit Penguatkuasaan')).toMatchObject([{ gender: 'M' }]);
    expect(byRole('Pegawai Penguatkuasaan')).toHaveLength(2);
    expect(byRole('Pegawai Penguatkuasaan').every((s) => s.gender === 'M')).toBe(true);
    expect(byRole('Kerani Pendaftaran Majikan')).toMatchObject([{ gender: 'M' }]);
    expect(byRole('Pegawai Kanan Faedah')).toMatchObject([{ gender: 'M' }]);
    expect(byRole('Pegawai Faedah & EI')).toHaveLength(2);
    expect(byRole('Pegawai Faedah & EI').every((s) => s.gender === 'F')).toBe(true);
    expect(byRole('Pegawai Faedah Synergy')).toMatchObject([{ gender: 'F' }]);
    expect(byRole('Kerani Kanan Faedah')).toMatchObject([{ gender: 'F' }]);
    expect(byRole('Kerani Faedah')).toMatchObject([{ gender: 'M' }]);
    expect(byRole('Pegawai ES')).toHaveLength(3);
    expect(byRole('Pegawai ES').filter((s) => s.gender === 'F')).toHaveLength(2);
    expect(byRole('Pegawai ES').filter((s) => s.gender === 'M')).toHaveLength(1);
    expect(byRole('Kerani Akaun')).toMatchObject([{ gender: 'F' }]);
    expect(byRole('Kerani Kanan Pentadbiran')).toMatchObject([{ gender: 'F' }]);
    expect(byRole('Pembantu Am Rendah')).toMatchObject([{ gender: 'M' }]);
  });

  it('keeps exactly one officer and one clerk on the two counters', () => {
    validateCounterStaffing(COUNTER_STAFF_CONFIG);
    const counterStaff = STAFF_ROSTER.filter((s) => s.assignment.kind === 'counter');
    expect(counterStaff).toHaveLength(2);
    expect(counterStaff.map((s) => s.counterRole).sort()).toEqual(['clerk', 'officer']);
    expect(counterStaff.find((s) => s.counterRole === 'officer')?.id).toBe('staff_daniel');
    expect(counterStaff.find((s) => s.counterRole === 'clerk')?.id).toBe('staff_farah');
    for (const c of COUNTER_STAFF_CONFIG) {
      const staff = STAFF_BY_ID.get(c.staffId)!;
      expect(staff.assignment).toEqual({ kind: 'counter', counterId: c.id });
      expect(staff.counterRole).toBe(c.role);
    }
  });

  it('aligns the app roster with the Blender layout and character specs', () => {
    const rosterIds = new Set(STAFF_ROSTER.map((s) => s.id));
    for (const d of OFFICE_LAYOUT.desks) expect(rosterIds.has(d.staff_id), `layout desk ${d.id}`).toBe(true);
    for (const c of OFFICE_LAYOUT.counter_stations) expect(STAFF_BY_ID.get(c.staff_id)?.counterRole).toBe(c.id === 'counter_1' ? 'officer' : 'clerk');
    expect(STAFF_BY_ID.get(OFFICE_LAYOUT.manager.staff_id)?.assignment.kind).toBe('manager');
    expect(OFFICE_LAYOUT.desks).toHaveLength(16);
    expect(OFFICE_LAYOUT.waiting_seats).toHaveLength(16);
    expect(OFFICE_LAYOUT.consult_tables).toHaveLength(2);
    expect(OFFICE_LAYOUT.kiosks).toHaveLength(2);
    expect(STAFF_ARCHETYPES).toHaveLength(17);
    expect(CUSTOMER_ARCHETYPES).toHaveLength(4);
    expect(ALL_CHARACTER_ARCHETYPES).toHaveLength(21);
    for (const s of STAFF_ROSTER) expect(s.archetype).toBe(s.id);
  });

  it('has every exported GLB and its JSON statistics on disk', () => {
    for (const id of ALL_CHARACTER_ARCHETYPES) {
      const p = resolve(repoRoot, 'assets/gltf/characters', `${id}.glb`);
      expect(existsSync(p), `missing ${p}`).toBe(true);
      expect(statSync(p).size).toBeGreaterThan(200_000);
    }
    const env = resolve(repoRoot, 'assets/gltf/environment/perkeso_keningau_office.glb');
    expect(existsSync(env)).toBe(true);
    expect(statSync(env).size).toBeGreaterThan(5_000_000);
  });
});

describe('shift relief eligibility pools', () => {
  it('provides officer and clerk relief pools without overlap or management staff', async () => {
    const { SHIFT_ELIGIBLE_OFFICERS, SHIFT_ELIGIBLE_CLERKS } = await import('../src/data/roster');
    const officers = new Set(SHIFT_ELIGIBLE_OFFICERS.map((s) => s.id));
    const clerks = new Set(SHIFT_ELIGIBLE_CLERKS.map((s) => s.id));
    expect(officers.size).toBe(9);
    expect(clerks.size).toBe(6);
    expect([...officers].some((id) => clerks.has(id))).toBe(false);
    expect(officers.has('staff_daniel')).toBe(true);
    expect(clerks.has('staff_farah')).toBe(true);
    expect(officers.has('staff_diana')).toBe(false);
    expect(officers.has('staff_adrian')).toBe(false);
    expect(SHIFT_ELIGIBLE_OFFICERS.every((s) => s.role.startsWith('Pegawai'))).toBe(true);
    expect(SHIFT_ELIGIBLE_CLERKS.every((s) => s.role.includes('Kerani') || s.role === 'Pembantu Am Rendah')).toBe(true);
  });
});
