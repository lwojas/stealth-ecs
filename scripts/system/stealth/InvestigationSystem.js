import { System } from "../System.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { isAlive, now } from "../utils/stealth/world.js";
import { setGoal, stopMoving } from "../utils/stealth/pathing.js";
import { angleTo, dist } from "../utils/stealth/geometry.js";

// Carries out what the guard's state says to do with their legs and eyes (everything except patrol, which is
// PatrolSystem). It only writes movement goals and the gaze; deciding that a guard is investigating or searching
// is AlertSystem's job.
//   suspicious   stop and stare at the clue
//   investigate  walk to the clue, then look around for a few seconds
//   confirmed    freeze for the reaction beat, facing the last known spot
//   alert        run to the last known position; if the player is in view and in range, stand and fight
//   search       visit points round the last known position, looking at each
//   recover      stay put a moment and look about, then AlertSystem sends them back to their post
export class InvestigationSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["GuardComponent", "AlertComponent", "MoveComponent", "Position", "PathFollowComponent"]);
  }

  update() {
    const t = now();
    for (const g of this.entities) {
      if (!isAlive(g)) continue;
      const a = g.getComponent("AlertComponent");
      const move = g.getComponent("MoveComponent");
      const pos = g.getComponent("Position");
      const pf = g.getComponent("PathFollowComponent");
      const cfg = stealth.states[a.state];

      switch (a.state) {
        case "suspicious": {
          stopMoving(g);
          if (a.stimulus) move.desiredFacing = angleTo(pos.x, pos.y, a.stimulus.x, a.stimulus.y);
          break;
        }
        case "investigate": {
          const target = a.stimulus;
          move.speed = cfg.speed;
          if (!target) {
            a.arrived = true;
            a.lookUntil = t;
            break;
          }
          if (!a.arrived) {
            setGoal(g, target.x, target.y);
            if (dist(pos.x, pos.y, target.x, target.y) < cfg.arriveDist || (pf.arrived && !pf.goal && dist(pos.x, pos.y, target.x, target.y) < 90)) {
              a.arrived = true;
              a.lookUntil = t + cfg.lookTime;
              stopMoving(g);
            }
          } else {
            this.sweep(move, angleTo(pos.x, pos.y, target.x, target.y), t - (a.lookUntil - cfg.lookTime), cfg.lookSweep);
          }
          break;
        }
        case "confirmed": {
          stopMoving(g);
          const at = a.lastKnown ?? a.stimulus;
          if (at) move.desiredFacing = angleTo(pos.x, pos.y, at.x, at.y);
          break;
        }
        case "alert": {
          move.speed = cfg.speed;
          const at = a.lastKnown ?? a.stimulus;
          if (!at) break;
          const d = dist(pos.x, pos.y, at.x, at.y);
          // Close enough to shoot, and looking at the player: stand and fire instead of running into them
          if (a.sees && d < cfg.fireRange * 0.55) {
            stopMoving(g);
            move.desiredFacing = angleTo(pos.x, pos.y, at.x, at.y);
            a.arrived = false;
            break;
          }
          setGoal(g, at.x, at.y, true);
          if (d < cfg.arriveDist || (pf.arrived && !pf.goal && d < 90)) {
            a.arrived = true;
            stopMoving(g);
            this.sweep(move, move.facing, t - a.since, 1.3);
          } else a.arrived = false;
          break;
        }
        case "search": {
          const s = a.search;
          move.speed = cfg.speed;
          if (!s) break;
          const p = s.points[s.index % s.points.length];
          if (s.lookEnd == null) {
            setGoal(g, p.x, p.y);
            if (dist(pos.x, pos.y, p.x, p.y) < 24 || (pf.arrived && !pf.goal)) {
              s.lookEnd = t + cfg.lookTime;
              s.lookStart = t;
              stopMoving(g);
            }
          } else {
            this.sweep(move, angleTo(pos.x, pos.y, p.x, p.y) + s.index, t - s.lookStart, 1.5);
            if (t >= s.lookEnd) {
              s.lookEnd = null;
              s.index++;
            }
          }
          break;
        }
        case "recover": {
          stopMoving(g);
          this.sweep(move, move.facing, t - a.since, 0.8);
          break;
        }
      }
    }
  }

  // Look about: swing the gaze either side of `base`
  sweep(move, base, elapsed, arc) {
    move.desiredFacing = base + Math.sin(elapsed * 2.1) * arc;
  }
}
