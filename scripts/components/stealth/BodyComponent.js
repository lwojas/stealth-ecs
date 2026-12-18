export class BodyComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.dead = false;
    this.killedById = null;
    // Out cold, not dead (isAlive is false for both). { at, until, cause, byId }; cleared by wake()
    this.incapacitated = false;
    this.unconscious = null;
    this.recoveringUntil = -999;
    this.noticed = false; // a guard has found this body: finding it again is not news
    this.lastDamagedAt = -999;
    this.lastCombatAt = -999;
    this.legsHurt = false;
  }
}
