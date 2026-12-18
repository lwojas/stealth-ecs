// An entity the mission cares about: the intel terminal, the extraction point. The mission system reports
// facts about it; this only names it.
export class ObjectiveMarkerComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.kind = data.kind ?? "target";
    this.label = data.label ?? "OBJECTIVE";
  }
}
