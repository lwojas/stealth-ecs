import { System } from "../System.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { isAlive, now, log, getPlayer } from "../utils/stealth/world.js";
import { offerStimulus, raiseSuspicion } from "../utils/stealth/alert.js";
import { dist } from "../utils/stealth/geometry.js";
import { random } from "../utils/stealth/rng.js";

// Guards talk. A guard who has confirmed the player reports it a moment later, by shout to anyone close and by
// radio to the rest. The report carries only where the reporter last saw the player, blurred by the telling.
// Put the reporter to sleep before the report goes out and nobody hears about it: communication is a thing that
// can fail, not a global alarm.
export class CommunicationSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["GuardComponent", "AlertComponent", "Position"]);
  }

  update() {
    const t = now();
    for (const g of this.entities) {
      if (!isAlive(g)) continue;
      const a = g.getComponent("AlertComponent");
      if (a.state !== "confirmed" && a.state !== "alert") continue;
      const first = a.radioAt != null && t >= a.radioAt;
      // While they keep seeing the player they keep reporting
      const update = a.sees && a.alertedBy === "sight" && t >= a.radioNext && a.radioAt == null;
      if (!first && !update) continue;
      a.radioAt = null;
      a.radioNext = t + 5;
      if (a.lastKnown) this.report(g, a);
    }
  }

  report(from, a) {
    const cfg = stealth.radio;
    const fp = from.getComponent("Position");
    let told = 0;
    for (const g of this.entities) {
      if (g === from || !isAlive(g)) continue;
      const gp = g.getComponent("Position");
      const d = dist(fp.x, fp.y, gp.x, gp.y);
      if (d > cfg.range) continue;
      const b = g.getComponent("AlertComponent");
      const blur = d <= cfg.shout ? cfg.fuzz * 0.5 : cfg.fuzz;
      const x = a.lastKnown.x + (random() - 0.5) * 2 * blur;
      const y = a.lastKnown.y + (random() - 0.5) * 2 * blur;
      b.sensed = true;
      raiseSuspicion(b, 1);
      offerStimulus(b, { kind: "radio", x, y, strength: 1 });
      // someone already hunting does not need telling again
      if (!["confirmed", "alert"].includes(b.state)) b.heardRadio = { x, y, t: now() };
      told++;
    }
    if (told && getPlayer()) log(`${from.getComponent("GuardComponent").callsign} radios it in`, "alert");
  }
}
