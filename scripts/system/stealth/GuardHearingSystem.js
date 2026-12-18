import { System } from "../System.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { hearStrength } from "../utils/stealth/detection.js";
import { offerStimulus, raiseSuspicion } from "../utils/stealth/alert.js";
import { isAlive, now, svc } from "../utils/stealth/world.js";
import { random } from "../utils/stealth/rng.js";

// What guards hear. Every sound carries a radius; walls muffle it; each guard works out how well they heard it
// and gets a suspicion bump and a *rough* location for where it came from. They know they heard something,
// never what it was. A deliberate, localised sound (a thrown object landing) always draws an investigation.
export class GuardHearingSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["GuardComponent", "AlertComponent", "HearingComponent", "Position"]);
  }

  update() {
    const sounds = svc("Sounds").fresh;
    if (!sounds.length) return;
    const t = now();
    const cfgAll = stealth.sounds;
    for (const g of this.entities) {
      if (!isAlive(g)) continue;
      const alert = g.getComponent("AlertComponent");
      const hearing = g.getComponent("HearingComponent");
      const guard = g.getComponent("GuardComponent");
      const pos = g.getComponent("Position");
      for (const ev of sounds) {
        if (ev.sourceId === g.id) continue;
        const cfg = cfgAll[ev.kind] ?? cfgAll.footstep;
        const { heard } = hearStrength(pos.x, pos.y, ev.x, ev.y, ev.loudness, hearing.sensitivity);
        if (heard < cfgAll.minHeard) continue;

        alert.sensed = true;
        raiseSuspicion(alert, heard * cfg.weight * guard.keenness);
        // They are wrong about where, and more wrong the fainter it was
        const spread = cfg.fuzz * (1.4 - heard);
        const a = random() * Math.PI * 2;
        const r = random() * spread;
        offerStimulus(alert, { kind: "sound", x: ev.x + Math.cos(a) * r, y: ev.y + Math.sin(a) * r, strength: heard * cfg.weight, soundKind: ev.kind });
        hearing.lastHeard = { kind: ev.kind, x: ev.x, y: ev.y, heard, t };
        if (cfg.investigates && heard >= cfgAll.investigateFloor) {
          alert.suspicion = Math.max(alert.suspicion, stealth.suspicion.investigate + 0.03);
          alert.heardDeliberate = { x: alert.stimulus.x, y: alert.stimulus.y, t, kind: ev.kind };
        }
        if (cfg.alerts && heard >= 0.1) alert.heardShot = { x: alert.stimulus.x, y: alert.stimulus.y, t };
      }
    }
  }
}
