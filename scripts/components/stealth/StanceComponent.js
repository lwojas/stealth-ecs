// How the player is moving. The input system writes `want*`; StanceSystem decides what actually happens.
export class StanceComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.stance = "normal"; // normal | creep | crawl
    this.wantCreep = false;
    this.wantCrawl = false;
    this.wantHide = false;
    this.still = 0; // seconds spent not moving
    this.moving = false;
    this.stepTimer = 0; // footstep clock, advances by distance in the stance's own interval
    this.noiseNow = 0; // loudness of the last step, for the HUD
  }
}
