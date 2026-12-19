/**
 * A compact, deterministic 2D navigation grid with A* pathfinding, 8-way movement,
 * corner-cut prevention and line-of-sight path smoothing. It is intentionally independent
 * of Three.js so it can be unit-tested in Node.
 */

export interface Vec2 {
  x: number;
  z: number;
}

export interface NavBounds {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export type WalkabilityPredicate = (x: number, z: number) => boolean;

class MinHeap {
  private keys: number[] = [];
  private values: number[] = [];

  get size(): number {
    return this.keys.length;
  }

  push(key: number, value: number): void {
    this.keys.push(key);
    this.values.push(value);
    let i = this.keys.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.keys[p] <= this.keys[i]) break;
      [this.keys[p], this.keys[i]] = [this.keys[i], this.keys[p]];
      [this.values[p], this.values[i]] = [this.values[i], this.values[p]];
      i = p;
    }
  }

  pop(): { key: number; value: number } | null {
    if (this.keys.length === 0) return null;
    const key = this.keys[0];
    const value = this.values[0];
    const lastKey = this.keys.pop()!;
    const lastValue = this.values.pop()!;
    if (this.keys.length > 0) {
      this.keys[0] = lastKey;
      this.values[0] = lastValue;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let smallest = i;
        if (l < this.keys.length && this.keys[l] < this.keys[smallest]) smallest = l;
        if (r < this.keys.length && this.keys[r] < this.keys[smallest]) smallest = r;
        if (smallest === i) break;
        [this.keys[smallest], this.keys[i]] = [this.keys[i], this.keys[smallest]];
        [this.values[smallest], this.values[i]] = [this.values[i], this.values[smallest]];
        i = smallest;
      }
    }
    return { key, value };
  }
}

export class NavGrid {
  readonly bounds: NavBounds;
  readonly cell: number;
  readonly cols: number;
  readonly rows: number;
  readonly walkable: Uint8Array;
  private readonly predicate: WalkabilityPredicate;

  constructor(bounds: NavBounds, cell: number, predicate: WalkabilityPredicate) {
    this.bounds = bounds;
    this.cell = cell;
    this.predicate = predicate;
    this.cols = Math.floor((bounds.x1 - bounds.x0) / cell + 1e-9);
    this.rows = Math.floor((bounds.z1 - bounds.z0) / cell + 1e-9);
    this.walkable = new Uint8Array(this.cols * this.rows);
    for (let iz = 0; iz < this.rows; iz += 1) {
      for (let ix = 0; ix < this.cols; ix += 1) {
        const c = this.cellCenter(ix, iz);
        this.walkable[iz * this.cols + ix] = predicate(c.x, c.z) ? 1 : 0;
      }
    }
  }

  index(ix: number, iz: number): number {
    return iz * this.cols + ix;
  }

  inGrid(ix: number, iz: number): boolean {
    return ix >= 0 && iz >= 0 && ix < this.cols && iz < this.rows;
  }

  isWalkableCell(ix: number, iz: number): boolean {
    return this.inGrid(ix, iz) && this.walkable[this.index(ix, iz)] === 1;
  }

  cellCenter(ix: number, iz: number): Vec2 {
    return { x: this.bounds.x0 + (ix + 0.5) * this.cell, z: this.bounds.z0 + (iz + 0.5) * this.cell };
  }

  worldToCell(p: Vec2): { ix: number; iz: number } {
    return { ix: Math.floor((p.x - this.bounds.x0) / this.cell), iz: Math.floor((p.z - this.bounds.z0) / this.cell) };
  }

  /** True when the exact point satisfies the walkability predicate. */
  isWalkablePoint(p: Vec2): boolean {
    return this.predicate(p.x, p.z);
  }

  /** Nearest walkable cell centre, or null when none exists within the search radius. */
  nearestWalkableCell(p: Vec2, maxRadius = 14): { ix: number; iz: number; point: Vec2 } | null {
    const guessed = this.worldToCell(p);
    let best: { ix: number; iz: number; point: Vec2 } | null = null;
    let bestDist = Infinity;
    const cx = Math.max(0, Math.min(this.cols - 1, guessed.ix));
    const cz = Math.max(0, Math.min(this.rows - 1, guessed.iz));
    if (this.isWalkableCell(cx, cz)) {
      const point = this.cellCenter(cx, cz);
      best = { ix: cx, iz: cz, point };
      bestDist = (point.x - p.x) ** 2 + (point.z - p.z) ** 2;
    }
    for (let r = 1; r <= maxRadius && !best; r += 1) {
      for (let dz = -r; dz <= r; dz += 1) {
        for (let dx = -r; dx <= r; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const ix = guessed.ix + dx;
          const iz = guessed.iz + dz;
          if (!this.isWalkableCell(ix, iz)) continue;
          const point = this.cellCenter(ix, iz);
          const d = (point.x - p.x) ** 2 + (point.z - p.z) ** 2;
          if (d < bestDist) {
            bestDist = d;
            best = { ix, iz, point };
          }
        }
      }
    }
    return best;
  }

  /** True when a straight segment stays on walkable cells. */
  lineClear(a: Vec2, b: Vec2): boolean {
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(dist / (this.cell * 0.4)));
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
      const c = this.worldToCell(p);
      if (!this.isWalkableCell(c.ix, c.iz)) return false;
    }
    return true;
  }

  private astar(start: { ix: number; iz: number }, goal: { ix: number; iz: number }): Array<{ ix: number; iz: number }> | null {
    const startIdx = this.index(start.ix, start.iz);
    const goalIdx = this.index(goal.ix, goal.iz);
    if (!this.isWalkableCell(start.ix, start.iz) || !this.isWalkableCell(goal.ix, goal.iz)) return null;
    if (startIdx === goalIdx) return [start];
    const total = this.cols * this.rows;
    const gScore = new Float64Array(total).fill(Infinity);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const heap = new MinHeap();
    const heuristic = (ix: number, iz: number): number => {
      const dx = Math.abs(ix - goal.ix);
      const dz = Math.abs(iz - goal.iz);
      return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
    };
    gScore[startIdx] = 0;
    heap.push(heuristic(start.ix, start.iz), startIdx);
    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [1, -1], [-1, 1], [-1, -1],
    ];
    while (heap.size > 0) {
      const top = heap.pop()!;
      const currentIdx = top.value;
      if (closed[currentIdx]) continue;
      closed[currentIdx] = 1;
      if (currentIdx === goalIdx) {
        const path: Array<{ ix: number; iz: number }> = [];
        let cur = currentIdx;
        while (cur !== -1) {
          path.push({ ix: cur % this.cols, iz: Math.floor(cur / this.cols) });
          cur = cameFrom[cur];
        }
        path.reverse();
        return path;
      }
      const cx = currentIdx % this.cols;
      const cz = Math.floor(currentIdx / this.cols);
      for (const [dx, dz] of dirs) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (!this.isWalkableCell(nx, nz)) continue;
        if (dx !== 0 && dz !== 0) {
          // prevent cutting across blocked corners
          if (!this.isWalkableCell(cx + dx, cz) || !this.isWalkableCell(cx, cz + dz)) continue;
        }
        const nIdx = this.index(nx, nz);
        if (closed[nIdx]) continue;
        const step = dx !== 0 && dz !== 0 ? Math.SQRT2 : 1;
        const tentative = gScore[currentIdx] + step;
        if (tentative < gScore[nIdx] - 1e-9) {
          gScore[nIdx] = tentative;
          cameFrom[nIdx] = currentIdx;
          heap.push(tentative + heuristic(nx, nz), nIdx);
        }
      }
    }
    return null;
  }

  /**
   * Find a path from start to goal. Returned waypoints include the exact start/goal and are
   * line-of-sight smoothed. Returns null when no route exists.
   */
  findPath(start: Vec2, goal: Vec2): Vec2[] | null {
    const startCell = this.nearestWalkableCell(start);
    const goalCell = this.nearestWalkableCell(goal);
    if (!startCell || !goalCell) return null;
    const cellPath = this.astar(startCell, goalCell);
    if (!cellPath) return null;
    let points: Vec2[] = cellPath.map((c) => this.cellCenter(c.ix, c.iz));
    // Replace very close first/last cell centres with the exact requested points when they are walkable.
    if (this.isWalkablePoint(start)) points = [{ ...start }, ...points.slice(1)];
    else points = [{ ...start }, ...points];
    if (this.isWalkablePoint(goal)) points[points.length - 1] = { ...goal };
    else points.push({ ...goal });
    // Greedy line-of-sight smoothing.
    const smoothed: Vec2[] = [];
    let i = 0;
    while (i < points.length) {
      smoothed.push(points[i]);
      if (i === points.length - 1) break;
      let farthest = i + 1;
      for (let j = points.length - 1; j > i + 1; j -= 1) {
        if (this.lineClear(points[i], points[j])) {
          farthest = j;
          break;
        }
      }
      i = farthest;
    }
    return smoothed;
  }
}
