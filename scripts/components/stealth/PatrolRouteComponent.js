// A guard's duty. Points are visited in order; at each one they wait and sweep their gaze.
// A route with a single point is a sentry post. `mode` is "loop" or "pingpong".
export class PatrolRouteComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.points = structuredClone(data.points ?? []); // { x, y, wait, look (radians, absolute), sweep (radians, half-arc) }
    this.mode = data.mode ?? "loop";
    this.index = data.index ?? 0;
    this.dir = 1;
    this.waitUntil = 0;
    this.arrived = false;
    this.home = data.home ?? null; // the post they started at, for returning after a search
  }
}
