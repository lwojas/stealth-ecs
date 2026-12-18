// What the player can throw to make a noise. `aiming` is the throw-preview state (hold to aim, release to throw).
export class ThrowKitComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.items = structuredClone(data.items ?? ["stone", "magazine"]);
    this.index = 0;
    this.aiming = false;
    this.wantsThrow = false;
    this.cooldownUntil = 0;
    this.aimX = 0;
    this.aimY = 0;
  }
}
