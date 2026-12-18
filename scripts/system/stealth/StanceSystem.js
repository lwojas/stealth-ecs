import { System } from "../System.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { isAlive, now, svc } from "../utils/stealth/world.js";
import { makeSound } from "../utils/stealth/sound.js";

// How the player moves: normal, creep or crawl. Sets the pace and makes footsteps. Footsteps are just sounds in
// the world: normal walking is audible to a guard nearby, creeping and crawling are effectively silent, and the ground
// matters (gravel and water are loud, mud and grass are not).
export class StanceSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["StanceComponent", "MoveComponent", "Position"]);
  }

  update(dt) {
    for (const e of this.entities) {
      const st = e.getComponent("StanceComponent");
      const move = e.getComponent("MoveComponent");
      const pos = e.getComponent("Position");
      if (!isAlive(e)) {
        st.moving = false;
        continue;
      }
      st.stance = st.wantCrawl ? "crawl" : st.wantCreep ? "creep" : "normal";
      const cfg = stealth.stances[st.stance];
      const ground = svc("Terrain").defAt(pos.x, pos.y);
      move.speed = cfg.speed;
      move.speedFactor = ground.speed;

      st.moving = move.moving;
      st.still = st.moving ? 0 : st.still + dt;
      if (!st.moving) {
        st.stepTimer = 0;
        continue;
      }
      st.stepTimer -= dt;
      if (st.stepTimer > 0) continue;
      st.stepTimer = cfg.stepInterval;
      const loudness = cfg.noise * ground.noise;
      st.noiseNow = loudness;
      makeSound(pos.x, pos.y, loudness, ground.splash ? "splash" : "footstep", e.id);
    }
    void now;
  }
}
