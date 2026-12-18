import { System } from "../System.js";
import { isAlive } from "../utils/stealth/world.js";
import { applySuppressor, reconcile, selectSlot } from "../utils/stealth/loadout.js";

// Keeps every actor's loadout in step with what they hold and carries out switch requests
// (LoadoutComponent.wantsSlot), which whoever controls the actor sets: input for the player, and in
// future anything else that drives an NPC.
export class LoadoutSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["LoadoutComponent", "WeaponHolderComponent"]);
  }

  update() {
    for (const e of this.entities) {
      const loadout = reconcile(e);
      if (loadout.wantsSlot !== null) {
        if (isAlive(e)) selectSlot(e, loadout.wantsSlot);
        loadout.wantsSlot = null;
      }
      applySuppressor(e);
    }
  }
}
