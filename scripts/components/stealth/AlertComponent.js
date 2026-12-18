// The guard alert state machine's data. AlertSystem is the only writer of `state`; the perception systems
// write stimuli, the mover systems read the goal. States, in order:
//   patrol -> suspicious -> investigate -> confirmed -> alert -> search -> recover -> patrol
export const ALERT_STATES = ["patrol", "suspicious", "investigate", "confirmed", "alert", "search", "recover"];

export class AlertComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.state = "patrol";
    this.since = 0; // sim time the state began
    this.suspicion = 0; // 0..max: accumulates from sensed things, decays when nothing is sensed
    // The best clue about where something is, and how it was learned. Not the player's real position:
    // a guard only ever holds what it perceived (sight is exact, sound is fuzzed, radio is passed on).
    this.stimulus = null; // { x, y, kind: "sight" | "sound" | "body" | "radio", t, strength, soundKind? }
    this.lastKnown = null; // where the player was last clearly seen: { x, y, t }
    this.sees = false; // sees the player clearly this tick
    this.seenAt = -999; // last time they saw the player clearly
    this.sensed = false; // something was perceived this tick (perception systems set it, AlertSystem clears it)
    this.lastSensedAt = -999;
    this.lastZone = null; // which part of their vision caught the player: focus | peripheral | close
    // One-shot cues from perception, consumed by AlertSystem the same tick
    this.bodyFound = null;
    this.heardShot = null;
    this.heardRadio = null;
    this.heardDeliberate = null;
    // Movement bookkeeping written by InvestigationSystem
    this.arrived = false; // reached the current goal
    this.lookUntil = 0; // standing and looking around until this time
    this.investigatingBody = false;
    this.search = null; // { center, points: [{x,y}], index, until, looking: 0 }
    this.radioAt = null; // when this guard reports (CommunicationSystem), set on CONFIRMED
    this.radioNext = 0;
    this.alertedBy = null; // "sight" | "radio" | "shot": why they are in ALERT
    this.fireAt = 0; // earliest time they may fire
    this.cause = ""; // short reason for the last transition, shown by the debug overlay and the HUD
    this.reason = ""; // what the player did wrong, in words
  }
}
