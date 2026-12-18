// How visible the player is right now, and why. ExposureSystem is the only writer; guards' eyes read `value`.
// The terms are kept separately so the HUD and the debug overlay can say what is helping or hurting.
export class ExposureComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.value = 1; // the product, 0..1.25: 1 is standing in the open, walking, in full light
    this.stance = 1;
    this.motion = 1;
    this.terrain = 1;
    this.light = 1;
    this.hide = 1;
    this.lightLevel = 1; // raw illumination at the player
    this.detected = 0; // the highest suspicion any guard holds about the player (HUD feedback)
    this.seenBy = []; // ids of guards currently sensing the player
  }
}
