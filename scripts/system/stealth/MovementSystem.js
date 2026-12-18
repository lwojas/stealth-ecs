import { System } from "../System.js";
import { nav, isAlive } from "../utils/stealth/world.js";
import { angleDiff } from "../utils/stealth/geometry.js";

// Integrates MoveComponent intent into Position with wall sliding, and turns facing towards where the
// entity wants to look. Position is authoritative; sprites follow it (see ActorSpriteSystem).
// Guards' facing eases at `turnRate`, so a vision cone sweeps and swings rather than snapping; the player's
// facing is the mouse and is set directly (lockFacing).
export class MovementSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["Position", "MoveComponent", "ActorComponent"]);
  }

  update(dt) {
    for (const entity of this.entities) {
      const move = entity.getComponent("MoveComponent");
      const pos = entity.getComponent("Position");
      const actor = entity.getComponent("ActorComponent");
      if (move.frozen || !isAlive(entity)) {
        move.vx = move.vy = 0;
        move.moving = false;
        continue;
      }
      const len = Math.hypot(move.intentX, move.intentY);
      const ix = len > 1 ? move.intentX / len : move.intentX;
      const iy = len > 1 ? move.intentY / len : move.intentY;
      const speed = move.speed * move.speedFactor;
      const blend = Math.min(1, dt * 14);
      move.vx += (ix * speed - move.vx) * blend;
      move.vy += (iy * speed - move.vy) * blend;
      const result = nav().moveCircle(pos.x, pos.y, move.vx * dt, move.vy * dt, actor.radius);
      pos.x = result.x;
      pos.y = result.y;
      move.moving = Math.hypot(move.vx, move.vy) > 8;

      if (move.lockFacing) continue;
      // Walking, you look where you are going; standing, whatever the behaviour systems asked for
      if (move.moving) move.desiredFacing = Math.atan2(move.vy, move.vx);
      const diff = angleDiff(move.facing, move.desiredFacing);
      const step = move.turnRate * dt;
      move.facing += Math.abs(diff) <= step ? diff : Math.sign(diff) * step;
    }
  }
}
