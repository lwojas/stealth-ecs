import { System } from "../System.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { clamp, lerp } from "../utils/stealth/geometry.js";
import { isAlive, svc } from "../utils/stealth/world.js";
import { terrainKinds } from "../../data/stealth/Terrain.js";

const hex = (h) => ({ r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16) });

// The player's exposure: one number for "how easy am I to see right now", built from explicit terms
// (stance x motion x terrain x light x hide). It also runs the suit (it takes on the ground colour) and the hide state.
// Guards never read the player's position from here; they only see the exposure when their eyes have a line to it.
export class ExposureSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["ExposureComponent", "CamouflageComponent", "StanceComponent", "Position"]);
  }

  update(dt) {
    for (const e of this.entities) {
      const ex = e.getComponent("ExposureComponent");
      const camo = e.getComponent("CamouflageComponent");
      const st = e.getComponent("StanceComponent");
      const pos = e.getComponent("Position");
      if (!isAlive(e)) continue;
      const cfg = stealth;
      const kind = svc("Terrain").kindAt(pos.x, pos.y);
      const ground = terrainKinds[kind];

      // The suit: matching the ground takes time, and stepping onto different ground costs some of it
      if (kind !== camo.terrain) {
        camo.lastTerrain = camo.terrain;
        camo.terrain = kind;
        camo.match = Math.max(0, camo.match - cfg.camo.changePenalty);
      }
      const stanceExposure = cfg.stances[st.stance].exposure;
      const rate = st.still > 0.25 ? cfg.camo.adaptStill : cfg.camo.adaptMoving * (2 - stanceExposure);
      camo.match = clamp(camo.match + rate * dt, 0, 1);
      const target = hex(ground.color);
      const k = Math.min(1, dt * (st.still > 0.25 ? 3.2 : 1.4));
      camo.color.r = lerp(camo.color.r, target.r, k);
      camo.color.g = lerp(camo.color.g, target.g, k);
      camo.color.b = lerp(camo.color.b, target.b, k);

      // Hide: needs stillness, and ground that gives some cover. Moving breaks it fast.
      const cap = clamp(ground.concealment / cfg.hide.minTerrainCamo, 0, 1);
      if (st.wantHide && !st.moving && st.still > 0.15) camo.hide = Math.min(cap, camo.hide + dt / cfg.hide.settle);
      else if (st.moving) camo.hide = Math.max(0, camo.hide - dt * cfg.hide.breakRate);
      else camo.hide = Math.max(0, camo.hide - dt * 0.6);
      if (camo.hide > cap) camo.hide = Math.max(cap, camo.hide - dt * 2);

      const level = svc("Illumination").levelAt(pos.x, pos.y);
      ex.stance = stanceExposure;
      ex.motion = lerp(1, cfg.stationary.exposure, clamp(st.still / cfg.stationary.settle, 0, 1));
      ex.terrain = 1 - ground.concealment * cfg.camo.effectiveness * camo.match;
      ex.lightLevel = level;
      ex.light = cfg.light.darkFloor + (1 - cfg.light.darkFloor) * Math.pow(level, cfg.light.curve);
      ex.hide = lerp(1, cfg.hide.exposure, camo.hide);
      ex.value = clamp(ex.stance * ex.motion * ex.terrain * ex.light * ex.hide, cfg.exposureMin, cfg.exposureMax);
    }
  }
}
