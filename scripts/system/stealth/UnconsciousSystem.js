import { System } from "../System.js";
import { now } from "../utils/stealth/world.js";
import { wake } from "../utils/stealth/nonlethal.js";

// A tranquilised guard sleeps for a long while and then comes round, dazed. Nothing else about unconsciousness
// lives here: being out of it is just `body.incapacitated`, which every other system already respects.
export class UnconsciousSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["BodyComponent", "GuardComponent"]);
  }

  update() {
    const t = now();
    for (const e of this.entities) {
      const body = e.getComponent("BodyComponent");
      if (body.unconscious && !body.dead && t >= body.unconscious.until) wake(e);
    }
  }
}
