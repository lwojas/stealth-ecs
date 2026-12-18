export class RunStateComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.status = "playing"; // playing | won | dead
    this.clock = 0;
    this.reason = "";
  }
}
