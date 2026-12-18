import { System } from "../System.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { now, getPlayer, isAlive } from "../utils/stealth/world.js";

// Owns the run: the clock and the player's slow recovery. (Progression belongs to missions.)
export class RunSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["RunStateComponent"]);
  }

  update(dt, realDt) {
    const run = this.entities[0]?.getComponent("RunStateComponent");
    const player = getPlayer();
    if (!run || !player || run.status !== "playing") return;
    run.clock += realDt;
    const body = player.getComponent("BodyComponent");
    const health = player.getComponent("HealthComponent");
    const cfg = stealth.player;
    if (isAlive(player) && health.health < health.maxHealth && now() - Math.max(body.lastDamagedAt, body.lastCombatAt) > cfg.regenDelay) {
      health.health = Math.min(health.maxHealth, health.health + cfg.regenPerSecond * dt);
    }
  }
}
