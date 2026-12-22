import { responsePosition, responseRoute } from '../src/scene/ResponseTeam';
import { ARRIVAL, RESPONSE_LENGTH, RETURN_AT } from '../src/game/incidentResponse';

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

it('keeps both response routes clear of seats, the numbered line and service stands', () => {
  const nav = createPublicNavPlan();
  for (const desk of [null, 'counter_1', 'counter_2']) {
    for (const guest of nav.queueSpots) {
      const route = responseRoute(nav, desk, guest);
      for (let n = 0; n <= 88; n++) {
        const p = responsePosition(route, n / 10);
        expect(nav.grid.isWalkablePoint(p)).toBe(true);
        for (const point of [...nav.queueSpots,...Object.values(nav.counterStands)]) {
          expect(Math.hypot(p.x - point.x, p.z - point.z)).toBeGreaterThan(.56);
        }
      }
      expect(responsePosition(route, ARRIVAL).x).toBeCloseTo(responsePosition(route, RETURN_AT).x);
      expect(responsePosition(route, RESPONSE_LENGTH).x).toBeCloseTo(route[0].x);
    }
  }
});
