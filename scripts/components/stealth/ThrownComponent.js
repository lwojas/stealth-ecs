// An object in the air. It leaves `from`, lands at `to`, and the landing makes a sound (ThrownSystem).
// `height` is only how high it looks, for the visuals.
export class ThrownComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.itemId = data.itemId ?? "stone";
    this.ownerId = data.ownerId ?? null;
    this.from = { ...(data.from ?? { x: 0, y: 0 }) };
    this.to = { ...(data.to ?? { x: 0, y: 0 }) };
    this.flightTime = data.flightTime ?? 0.5;
    this.arc = data.arc ?? 30;
    this.age = 0;
    this.height = 0;
  }
}
