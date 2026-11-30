// A character's moves as waypoints in story time, walked in straight lines.

type V3 = [number, number, number];
/** Be at `p` at time `t`. `face` (radians about +y, 0 = +z) turns them to face that way. */
export interface Way { t: number; p: V3; face?: number }

/** Seconds a character takes to turn to a new heading. */
const TURN = 0.8;

const turn = (a: number, b: number, k: number) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * k; };

export class Ways {
  ways: Way[];
  /** Metres walked by each waypoint, so steps can keep pace with the ground. */
  private dist: number[];
  constructor(ways: Way[]) {
    this.ways = [...ways].sort((a, b) => a.t - b.t);
    const w = this.ways;
    // a jump of under 0.05 s is a cut: no distance walked
    this.dist = w.reduce<number[]>((d, x, i) => {
      d.push(i === 0 ? 0 : d[i - 1] + (x.t - w[i - 1].t < 0.05 ? 0 : Math.hypot(x.p[0] - w[i - 1].p[0], x.p[2] - w[i - 1].p[2])));
      return d;
    }, []);
  }
  private seg(t: number) {
    const w = this.ways;
    let i = 0;
    while (i < w.length - 2 && t > w[i + 1].t) i++;
    const k = Math.min(1, Math.max(0, (t - w[i].t) / (w[i + 1].t - w[i].t || 1)));
    return { i, k, a: w[i], b: w[i + 1] };
  }
  /** Position and heading at time t. Heading follows the walk, easing into set facings. */
  at(t: number): { p: V3; face: number; moving: boolean } {
    const w = this.ways;
    if (w.length === 1 || t <= w[0].t) return { p: w[0].p, face: w[0].face ?? 0, moving: false };
    const { i, k, a, b } = this.seg(t);
    const p = a.p.map((x, j) => x + (b.p[j] - x) * k) as V3;
    const dx = b.p[0] - a.p[0], dz = b.p[2] - a.p[2];
    const moving = Math.hypot(dx, dz) > 0.05 && k < 1 && b.t - a.t > 0.05;
    const walk = Math.atan2(dx, dz);
    // turns take TURN seconds whatever the length of the walk, so a long walk never crabs sideways
    const into = Math.min(1, (t - a.t) / TURN), outOf = Math.max(0, 1 - (b.t - t) / TURN);
    let face = moving ? turn(a.face ?? this.heading(i) ?? walk, walk, into) : (b.face ?? a.face ?? walk);
    if (moving && b.face !== undefined) face = turn(face, b.face, outOf);
    if (!moving && a.face !== undefined && b.face !== undefined) face = turn(a.face, b.face, into);
    return { p, face, moving };
  }
  /** The way she was heading as she reached waypoint i, if she walked there: corners ease round instead of snapping. */
  private heading(i: number) {
    const a = this.ways[i - 1], b = this.ways[i];
    if (!a || b.t - a.t < 0.05) return undefined;
    const dx = b.p[0] - a.p[0], dz = b.p[2] - a.p[2];
    return Math.hypot(dx, dz) > 0.05 ? Math.atan2(dx, dz) : undefined;
  }
  /** Metres walked by time t. */
  walked(t: number) {
    if (t <= this.ways[0].t) return 0;
    const { i, k } = this.seg(t);
    return this.dist[i] + (this.dist[i + 1] - this.dist[i]) * k;
  }
}
