import { System } from "../System.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { eyesOf, seeStrength } from "../utils/stealth/detection.js";
import { offerStimulus, raiseSuspicion } from "../utils/stealth/alert.js";
import { getPlayer, isAlive, now, entityManager } from "../utils/stealth/world.js";
import { dist } from "../utils/stealth/geometry.js";

const ALERTED = new Set(["confirmed", "alert", "search"]);

// What guards see. Each guard has a facing and a cone; the player is only seen when the player is inside it, in
// range for their current exposure, and nothing opaque is between. Seeing builds suspicion at a rate that
// follows how well they see (nearer, more central, more exposed = faster). Guards never read the player's
// position except through this check, and a guard who looks away learns nothing.
export class GuardSightSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["GuardComponent", "AlertComponent", "SightComponent", "MoveComponent", "Position"]);
  }

  update(dt) {
    const player = getPlayer();
    const exposure = player?.getComponent("ExposureComponent");
    const pp = player?.getComponent("Position");
    const playerAlive = !!player && isAlive(player);
    const t = now();
    if (exposure) {
      exposure.seenBy = [];
      exposure.detected = 0;
    }
    const bodies = entityManager().world.filter((o) => {
      const b = o.getComponent("BodyComponent");
      return b && (b.dead || b.incapacitated) && !b.noticed && !o.hasComponent("PlayerComponent") && o.hasComponent("GuardComponent");
    });

    for (const g of this.entities) {
      const alert = g.getComponent("AlertComponent");
      const sight = g.getComponent("SightComponent");
      const guard = g.getComponent("GuardComponent");
      if (!isAlive(g) || !sight.enabled) {
        alert.sees = false;
        sight.seesPlayer = false;
        continue;
      }
      const pos = g.getComponent("Position");
      const move = g.getComponent("MoveComponent");
      const eyes = eyesOf(g, ALERTED.has(alert.state));
      sight.rangeNow = eyes.range;
      sight.fovNow = eyes.fov;
      sight.seeing = 0;
      sight.seesPlayer = false;
      alert.sees = false;

      if (playerAlive && dist(pos.x, pos.y, pp.x, pp.y) < eyes.range * 1.3) {
        const res = seeStrength(pos.x, pos.y, move.facing, pp.x, pp.y, exposure.value, eyes);
        sight.seeing = res.strength;
        if (res.strength > 0.02) {
          alert.sensed = true;
          raiseSuspicion(alert, res.strength * stealth.sight.detectRate * guard.keenness * sight.sensitivity * dt);
          offerStimulus(alert, { kind: "sight", x: pp.x, y: pp.y, strength: res.strength, zone: res.zone });
          alert.lastZone = res.zone;
          exposure.seenBy.push(g.id);
          if (res.strength >= stealth.sight.confirmStrength) {
            sight.seesPlayer = true;
            alert.sees = true;
            alert.lastKnown = { x: pp.x, y: pp.y, t };
            alert.seenAt = t;
          }
        }
        exposure.detected = Math.max(exposure.detected, alert.suspicion);
      }

      // Colleagues lying down: unconscious or dead, not yet found by anyone. Seen like anything else, but a body is easy to see.
      for (const b of bodies) {
        if (b === g || b.getComponent("BodyComponent").noticed) continue;
        const bp = b.getComponent("Position");
        if (dist(pos.x, pos.y, bp.x, bp.y) > stealth.bodies.noticeRange) continue;
        const res = seeStrength(pos.x, pos.y, move.facing, bp.x, bp.y, 0.9, eyes);
        if (res.strength < 0.2) continue;
        b.getComponent("BodyComponent").noticed = true;
        alert.sensed = true;
        raiseSuspicion(alert, stealth.bodies.suspicion);
        offerStimulus(alert, { kind: "body", x: bp.x, y: bp.y, strength: 1 });
        alert.bodyFound = { x: bp.x, y: bp.y, id: b.id, t };
      }
    }
  }
}
