export class MoveComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.speed = data.speed ?? 80;
    this.speedFactor = 1; // stance, terrain
    this.vx = 0;
    this.vy = 0;
    this.intentX = 0; // unit-ish direction wanted this frame
    this.intentY = 0;
    this.facing = data.facing ?? 0;
    this.desiredFacing = data.facing ?? 0; // where they want to look; facing turns towards it at `turnRate`
    this.turnRate = data.turnRate ?? 4; // rad/s: how fast a guard's gaze can swing, so a cone sweeps rather than snaps
    this.lockFacing = false; // the player's facing follows the mouse and is set directly
    this.frozen = false;
    this.moving = false;
  }
}
