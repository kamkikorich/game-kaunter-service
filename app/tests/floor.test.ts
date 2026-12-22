import {it, expect} from 'vitest';
import {lobbyPaths} from '../src/scene/FloorPlayer';
import {createPublicNavPlan} from '../src/scene/publicNav';

it('reaches both counters from either side of the line without crossing furniture or the queue', () => {
  const nav = createPublicNavPlan();
  const paths = lobbyPaths(nav);
  expect(paths.isWalkablePoint({x: 3.6, z: 4.75})).toBe(false);
  for (const spot of nav.queueSpots) {
    expect(paths.isWalkablePoint(spot)).toBe(false);
    for (const side of [-1, 1]) {
      for (const counter of Object.values(nav.counterStands)) {
        const dest = {x: counter.x - Math.sign(counter.x) * 0.78, z: counter.z};
        const route = paths.findPath({x: side * 0.65, z: spot.z}, dest)!;
        expect(route.at(-1)).toEqual(dest);
        for (let i = 1; i < route.length; i++) expect(paths.lineClear(route[i-1], route[i])).toBe(true);
      }
    }
  }
});
