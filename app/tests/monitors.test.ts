import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { Matrix4, Triangle, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { OFFICE_LAYOUT as layout } from '../src/data/layout';

it('aims every exported staff monitor at its operator and ticket displays at visitors', async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const office = await io.read(fileURLToPath(new URL('../../assets/gltf/environment/perkeso_keningau_office.glb', import.meta.url)));
  const point = (x: number, y: number) => new Vector3(x, 0, -y);
  const screens = [
    ...layout.desks.map(d => ({
      id: d.id, desk: point(d.x, d.y), user: point(d.chair_x, d.chair_y),
    })),
    { id: 'manager', desk: point(...layout.manager.desk_center), user: point(...layout.manager.chair) },
    ...layout.counter_stations.map(c => ({
      id: c.id, desk: point(c.x, layout.counter.y_center), user: point(c.seat[0] + 0.28, c.seat[1]),
    })),
  ].map(s => ({ ...s, triangles: [] as Triangle[] }));
  let ticketFaces = 0;
  for (const node of office.getRoot().listNodes()) {
    const world = new Matrix4().fromArray(node.getWorldMatrix());
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      const texture = primitive.getMaterial()?.getBaseColorTexture()?.getName() ?? '';
      if (!/^(monitor_ui_|counter_display_)/.test(texture)) continue;
      const indices = primitive.getIndices()!;
      const pos = primitive.getAttribute('POSITION')!;
      const vertex = (i: number) => new Vector3().fromArray(pos.getElement(indices.getScalar(i), [])).applyMatrix4(world);
      for (let i = 0; i < indices.getCount(); i += 3) {
        const face = new Triangle(vertex(i), vertex(i + 1), vertex(i + 2));
        if (texture.startsWith('counter_display_')) {
          if (node.getName() !== 'OFC_Public_Counters') continue; // The support room reuses the texture.
          expect(face.getNormal(new Vector3()).z).toBeGreaterThan(0.99);
          ticketFaces++;
          continue;
        }
        const p = face.getMidpoint(new Vector3());
        const nearest = screens.reduce((a, b) => p.distanceTo(a.desk) < p.distanceTo(b.desk) ? a : b);
        nearest.triangles.push(face);
      }
    }
  }
  expect(ticketFaces).toBe(4);
  expect(screens).toHaveLength(19);
  for (const { id, user, triangles } of screens) {
    expect(triangles, id).toHaveLength(2);
    const centre = triangles[0].getMidpoint(new Vector3()).lerp(triangles[1].getMidpoint(new Vector3()), 0.5);
    centre.y = 0;
    const towardUser = user.clone().sub(centre).normalize();
    for (const face of triangles) {
      expect(face.getNormal(new Vector3()).dot(towardUser), id).toBeGreaterThan(0.995);
    }
  }
});
