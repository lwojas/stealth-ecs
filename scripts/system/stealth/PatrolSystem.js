import { System } from "../System.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { isAlive, now } from "../utils/stealth/world.js";
import { setGoal, stopMoving } from "../utils/stealth/pathing.js";
import { dist } from "../utils/stealth/geometry.js";

// Walks guards along their route while they are on patrol. At each post they stop, look where the post says,
// and sweep their gaze across an arc, so the cone moves the way a person's attention does. A post that is a
// single point is a sentry. The route is data (PatrolRouteComponent); nothing here is specific to any guard.
export class PatrolSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["PatrolRouteComponent", "AlertComponent", "MoveComponent", "Position", "PathFollowComponent"]);
  }

  update() {
    const t = now();
    for (const g of this.entities) {
      if (!isAlive(g)) continue;
      const a = g.getComponent("AlertComponent");
      if (a.state !== "patrol") continue;
      const route = g.getComponent("PatrolRouteComponent");
      const move = g.getComponent("MoveComponent");
      const pos = g.getComponent("Position");
      if (!route.points.length) continue;
      move.speed = stealth.states.patrol.speed;
      const p = route.points[route.index];

      if (!route.arrived) {
        setGoal(g, p.x, p.y);
        const pf = g.getComponent("PathFollowComponent");
        if (dist(pos.x, pos.y, p.x, p.y) < 16 || (pf.arrived && dist(pos.x, pos.y, p.x, p.y) < 70)) {
          route.arrived = true;
          route.arrivedAt = t;
          route.waitUntil = t + (p.wait ?? 2.5);
          stopMoving(g);
        }
        continue;
      }
      // At the post: look about
      const base = p.look ?? move.desiredFacing;
      const sweep = p.sweep ?? 0.5;
      move.desiredFacing = base + Math.sin((t - route.arrivedAt) * 0.9) * sweep;
      if (t < route.waitUntil) continue;
      route.arrived = false;
      if (route.points.length === 1) {
        route.arrived = true; // a sentry stays; look again from the start of the sweep
        route.arrivedAt = t;
        route.waitUntil = t + (p.wait ?? 6);
        continue;
      }
      if (route.mode === "pingpong") {
        if (route.index + route.dir >= route.points.length || route.index + route.dir < 0) route.dir *= -1;
        route.index += route.dir;
      } else route.index = (route.index + 1) % route.points.length;
    }
  }
}
