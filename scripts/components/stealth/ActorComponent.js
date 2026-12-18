export class ActorComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.role = data.role ?? "soldier";
    this.faction = data.faction ?? "guard"; // player | guard
    this.name = data.name ?? "GUARD";
    this.radius = data.radius ?? 9;
  }
}
