import { System } from "../System.js";
import { lighting } from "../../data/stealth/Lighting.js";
import { spriteLayers } from "../utils/spriteLayers.js";
import { poolTexture, POOL_SIZE } from "../utils/stealth/lightArt.js";

// What a lamp looks like: one additive glow sprite per pool, fading with the light's lit state. Pure presentation.
// It reads LightSourceComponent and never writes it, and nothing in gameplay reads these sprites (see Illumination).
export class LightFxSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["LightSourceComponent"]);
    this.rigs = new Map(); // entity id -> { sprites, level } (level is the glow's current 0..1 strength)
  }

  update(dt) {
    const ease = Math.min(1, dt * lighting.fade);
    const live = new Set();
    for (const e of this.entities) {
      live.add(e.id);
      const light = e.getComponent("LightSourceComponent");
      let rig = this.rigs.get(e.id);
      if (!rig) {
        rig = { level: light.lit ? 1 : 0, sprites: light.pools.map((p) => this.make(p)), flicker: light.kind === "campfire" };
        this.rigs.set(e.id, rig);
      }
      const target = light.lit ? 1 : 0;
      if (rig.level !== target) rig.level = Math.abs(rig.level - target) < 0.01 ? target : rig.level + (target - rig.level) * ease;
      else if (!rig.flicker) continue;
      const flicker = rig.flicker ? 0.85 + 0.15 * Math.sin(performance.now() / 90) * Math.sin(performance.now() / 233) : 1;
      light.pools.forEach((p, i) => {
        rig.sprites[i].alpha = p.alpha * rig.level * flicker;
        rig.sprites[i].visible = rig.level > 0;
      });
    }
    for (const [id, rig] of this.rigs) {
      if (live.has(id)) continue;
      rig.sprites.forEach((s) => s.destroy());
      this.rigs.delete(id);
    }
  }

  make(pool) {
    const s = game.add.sprite(pool.x, pool.y, poolTexture(pool.color, pool.profile));
    s.anchor.setTo(0.5);
    s.scale.setTo(pool.radius / (POOL_SIZE / 2));
    s.blendMode = Phaser.blendModes.ADD;
    s.alpha = pool.alpha;
    s.autoCull = true;
    spriteLayers.bg1.add(s);
    return s;
  }
}
