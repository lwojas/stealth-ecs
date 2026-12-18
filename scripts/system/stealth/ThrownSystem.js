import { System } from "../System.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { despawn } from "../utils/stealth/world.js";
import { makeSound } from "../utils/stealth/sound.js";

// Flies thrown objects along their arc and makes them land with a sound. Logic only; ThrowFxSystem draws them.
// The landing is the only thing the simulation hears: "guards know that they heard something, not what caused it".
export class ThrownSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["ThrownComponent", "Position"]);
  }

  update(dt) {
    for (const e of [...this.entities]) {
      const th = e.getComponent("ThrownComponent");
      const at = e.getComponent("Position");
      th.age += dt;
      const t = Math.min(1, th.age / th.flightTime);
      at.x = th.from.x + (th.to.x - th.from.x) * t;
      at.y = th.from.y + (th.to.y - th.from.y) * t;
      th.height = th.arc * 4 * t * (1 - t);
      if (t < 1) continue;
      const item = stealth.throwing.items[th.itemId];
      despawn(e);
      makeSound(th.to.x, th.to.y, item.noise, item.kind, th.ownerId);
    }
  }
}
