// Marks an actor as an enemy soldier and holds its fixed traits. What it is currently doing lives in
// AlertComponent (state) and PatrolRouteComponent (route); this is only who it is.
export class GuardComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.callsign = data.callsign ?? "GUARD";
    this.armed = data.armed ?? true;
    this.keenness = data.keenness ?? 1; // scales how fast suspicion builds (training, alertness)
  }
}
