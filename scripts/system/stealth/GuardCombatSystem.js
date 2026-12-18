import { System } from "../System.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { getPlayer, isAlive, now } from "../utils/stealth/world.js";
import { angleTo, dist } from "../utils/stealth/geometry.js";

// Guards shoot only what they can see. In ALERT, with the player in clear view and in range, and after the
// reaction delay, they raise their rifle and fire through the same AimComponent the player uses. They never
// shoot at a position they only suspect: no sight, no shot. Their accuracy and damage are tuning, not code.
export class GuardCombatSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["GuardComponent", "AlertComponent", "AimComponent", "WeaponHolderComponent", "Position"]);
  }

  update() {
    const player = getPlayer();
    const t = now();
    const cfg = stealth.states.alert;
    for (const g of this.entities) {
      const aim = g.getComponent("AimComponent");
      const a = g.getComponent("AlertComponent");
      const holder = g.getComponent("WeaponHolderComponent");
      aim.wantsFire = false;
      if (!isAlive(g) || a.state !== "alert" || !a.sees || !player || !isAlive(player)) {
        if (a.state !== "alert") holder.raised = false;
        continue;
      }
      const pos = g.getComponent("Position");
      const pp = player.getComponent("Position");
      const d = dist(pos.x, pos.y, pp.x, pp.y);
      holder.raised = true;
      holder.raisedUntil = t + 1;
      if (d > cfg.fireRange || t < a.fireAt) continue;
      aim.angle = angleTo(pos.x, pos.y, pp.x, pp.y);
      aim.spreadMult = cfg.accuracy / 0.03;
      aim.wantsFire = true;
    }
  }
}
