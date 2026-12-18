import { System } from "../System.js";
import { GameEvents } from "../../data/stealth/GameEvents.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { emit, isAlive, nav, now, spawn } from "../utils/stealth/world.js";
import { clamp } from "../utils/stealth/geometry.js";

// Turns a throw request into a flying object. The throw itself is silent and unremarkable: nobody reacts to a
// hand moving, only to the sound the object makes where it lands (ThrownSystem). The target is wherever the
// player pointed, clamped to throwing range and to the first wall in the way.
export class ThrowSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["ThrowKitComponent", "Position"]);
  }

  update() {
    const t = now();
    const cfg = stealth.throwing;
    for (const e of this.entities) {
      const kit = e.getComponent("ThrowKitComponent");
      if (!kit.wantsThrow) continue;
      kit.wantsThrow = false;
      if (!isAlive(e) || t < kit.cooldownUntil) continue;
      const item = kit.items[kit.index];
      const from = e.getComponent("Position");
      const to = ThrowSystem.landing(from.x, from.y, kit.aimX, kit.aimY, cfg.maxRange);
      const d = Math.hypot(to.x - from.x, to.y - from.y);
      kit.cooldownUntil = t + cfg.cooldown;
      spawn("thrown", {
        Position: { x: from.x, y: from.y },
        ThrownComponent: { itemId: item, ownerId: e.id, from: { x: from.x, y: from.y }, to, flightTime: Math.max(0.15, d / cfg.flightSpeed), arc: clamp(d * 0.18, 10, 46) },
      });
      emit(GameEvents.THROWN, { itemId: item, from: { x: from.x, y: from.y }, to, ownerId: e.id });
    }
  }

  // Where a throw aimed at (ax, ay) from (x, y) comes down
  static landing(x, y, ax, ay, maxRange) {
    const dx = ax - x;
    const dy = ay - y;
    const len = Math.hypot(dx, dy) || 1;
    const reach = Math.min(len, maxRange);
    const ux = dx / len;
    const uy = dy / len;
    const hit = nav().rayHit(x, y, ux, uy, reach);
    const d = hit < reach ? Math.max(0, hit - 8) : reach;
    return { x: x + ux * d, y: y + uy * d };
  }
}
