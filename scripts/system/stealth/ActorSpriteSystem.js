import { System } from "../System.js";
import { isAlive, clock } from "../utils/stealth/world.js";
import { pawnKey } from "../utils/stealth/characterArt.js";
import { spriteLayers } from "../utils/spriteLayers.js";
import { walk } from "../../data/stealth/VisualStyle.js";

// Copies ECS state onto Phaser sprites: position, rotation and the pose texture (idle / weapon raised / out cold /
// dead), plus a walk cycle driven by distance travelled so feet never skate. The player's own sprite stays invisible
// (alpha 0, so the camera still follows it): the suit is drawn by CamoRenderSystem. Headless runs skip all of this.
export class ActorSpriteSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["Position", "SpriteComponent"]);
  }

  update() {
    const dt = clock().dt;
    for (const entity of this.entities) {
      const comp = entity.getComponent("SpriteComponent");
      const sprite = comp.sprite;
      if (!sprite) continue;
      const pos = entity.getComponent("Position");
      if (!sprite.stealthInit) {
        sprite.stealthInit = true;
        sprite.anchor.setTo(0.5, 0.5);
      }
      sprite.x = pos.x;
      sprite.y = pos.y;
      const move = entity.getComponent("MoveComponent");
      if (entity.hasComponent("PlayerComponent")) {
        sprite.alpha = 0;
        continue;
      }
      if (!move) continue;
      sprite.rotation = move.facing;
      const holder = entity.getComponent("WeaponHolderComponent");
      if (!isAlive(entity)) {
        // a body lies on the ground, below the living
        this.setTexture(sprite, `${comp.spriteKey}_${entity.getComponent("BodyComponent")?.dead ? "dead" : "asleep"}`);
        if (sprite.parent !== spriteLayers.fg0) spriteLayers.fg0.add(sprite);
        sprite.stealthLaidDown = true;
        continue;
      }
      // someone who came round gets back on their feet, in the layer they started in
      if (sprite.stealthLaidDown) {
        sprite.stealthLaidDown = false;
        spriteLayers[comp.layer]?.add(sprite);
      }
      const pose = holder?.raised && holder.weaponId ? "gun" : "base";
      this.setTexture(sprite, pawnKey(comp.spriteKey, pose, this.stepFor(sprite, move, dt)));
    }
  }

  // Advance the stride by distance covered
  stepFor(sprite, move, dt) {
    if (!move.moving) {
      sprite.stealthStride = 0;
      return 0;
    }
    sprite.stealthStride = (sprite.stealthStride ?? 0) + Math.hypot(move.vx, move.vy) * dt;
    return walk.cycle[Math.floor(sprite.stealthStride / walk.stride) % walk.cycle.length];
  }

  setTexture(sprite, key) {
    if (sprite.stealthKey === key) return;
    sprite.stealthKey = key;
    sprite.loadTexture(key);
  }
}
