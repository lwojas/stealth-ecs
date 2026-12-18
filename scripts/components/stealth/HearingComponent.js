export class HearingComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.sensitivity = data.sensitivity ?? 1; // multiplies how far a sound carries to this listener
    this.lastHeard = null; // { kind, x, y, heard, t }: for the debug overlay and the HUD
  }
}
