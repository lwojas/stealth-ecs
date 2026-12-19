import { System } from "../System.js";
import { mist } from "../../data/stealth/Lighting.js";
import { spriteLayers } from "../utils/spriteLayers.js";
import { random, randRange } from "../utils/stealth/rng.js";
import { svc } from "../utils/stealth/world.js";

// Humid air: slow banks of mist drifting through the level, thicker over water and wet ground. One Phaser particle
// emitter; this system decides where each puff is born (around the camera, weighted by the ground there) and the emitter
// animates it (fade in and out, grow, drift). Pure presentation: it reads the terrain and writes nothing back, and it does
// not touch detection. It uses its own rolls, so it never disturbs the seeded gameplay random sequence.
export class MistFxSystem extends System {
  constructor() {
    super();
    const e = game.add.emitter(0, 0, mist.max);
    e.makeParticles(["mist_0", "mist_1", "mist_2"]);
    e.gravity = 0;
    e.setRotation(0, 0);
    e.setAlpha(mist.alpha[0], mist.alpha[1], mist.lifespan / 2, Phaser.Easing.Sinusoidal.InOut, true);
    e.setScale(mist.scale[0], mist.scale[1], mist.scale[0], mist.scale[1], mist.lifespan, Phaser.Easing.Linear.None);
    e.lifespan = mist.lifespan;
    e.setXSpeed(mist.drift.x[0], mist.drift.x[1]);
    e.setYSpeed(mist.drift.y[0], mist.drift.y[1]);
    spriteLayers.fg5.add(e);
    this.emitter = e;
    this.owed = 0;
    // Start with the air already misty, not building up from nothing
    this.seeded = false;
  }

  update(dt) {
    const view = game.camera.view;
    this.owed += mist.perSecond * dt;
    if (!this.seeded) {
      this.seeded = true;
      this.owed = mist.max * 0.6;
    }
    const terrain = svc("Terrain");
    let tries = 0;
    while (this.owed >= 1 && tries++ < 40) {
      const x = randRange(view.x - mist.margin, view.right + mist.margin);
      const y = randRange(view.y - mist.margin, view.bottom + mist.margin);
      if (random() > (mist.bias[terrain.kindAt(x, y)] ?? 0.15)) continue;
      this.owed--;
      const p = this.emitter.emitParticle(x, y);
      if (!p) break; // the pool is full: the air is as misty as it gets
    }
    this.owed = Math.min(this.owed, 4);
  }
}
