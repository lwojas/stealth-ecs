// A guard's eyes: a focused cone, a weaker wide one, and a small circle in front where anything is noticed.
// Numbers default to data/stealth/Stealth.js `sight`; a prefab can give one guard sharper or duller eyes.
export class SightComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.range = data.range ?? null; // null = the shared default
    this.fov = data.fov ?? null; // full width, radians
    this.enabled = true;
    this.sensitivity = data.sensitivity ?? 1; // scales detection rate: a keen sentry is above 1
    // Derived each tick by GuardSightSystem, read by the debug overlay and the HUD
    this.seeing = 0; // strongest detection strength this tick
    this.seesPlayer = false; // a clear, confirmable sighting right now
    this.rangeNow = 0; // effective range after alert bonuses
    this.fovNow = 0;
  }
}
