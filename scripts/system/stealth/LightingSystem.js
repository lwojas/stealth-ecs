import { System } from "../System.js";
import { ServiceLocator } from "../../services/ServiceLocator.js";
import { Illumination } from "../utils/stealth/illumination.js";
import { nav } from "../utils/stealth/world.js";

// Owns the gameplay lighting model (the "Illumination" service). Logic only, no Phaser, so tests and headless runs
// get the same answers as the game. LightFxSystem and LightLevelFxSystem draw the same numbers.
export class LightingSystem extends System {
  constructor(base) {
    super();
    this.entities = this.entityManager.registerSystem(this, ["LightSourceComponent", "Position"]);
    this.illumination = new Illumination(nav(), { base });
    ServiceLocator.register("game", "Illumination", this.illumination);
    this.sync();
  }

  // Lights spawned after the world was built join here; lights whose entity has gone are dropped
  sync() {
    const { illumination } = this;
    for (const e of this.entities) if (!illumination.has(e)) illumination.add(e);
    if (illumination.lights.size === this.entities.length) return;
    const present = new Set(this.entities.map((e) => e.id));
    for (const id of [...illumination.lights.keys()]) if (!present.has(id)) illumination.remove(id);
  }

  update() {
    this.sync();
    this.illumination.flush();
  }
}
