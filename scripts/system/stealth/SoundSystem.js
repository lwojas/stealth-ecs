import { System } from "../System.js";
import { ServiceLocator } from "../../services/ServiceLocator.js";
import { GameEvents } from "../../data/stealth/GameEvents.js";
import { now } from "../utils/stealth/world.js";

const REMEMBER = 4; // seconds a sound stays on the "Sounds" service for the debug overlay

// Collects NOISE events into the "Sounds" service. `fresh` holds the sounds made since the last tick and is what
// GuardHearingSystem consumes; `recent` keeps them a little longer so the debug overlay can draw them.
// It decides nothing: it only makes sound a first-class, inspectable thing.
export class SoundSystem extends System {
  constructor() {
    super();
    this.service = { fresh: [], recent: [], nextId: 1 };
    this.incoming = [];
    ServiceLocator.register("game", "Sounds", this.service);
    ServiceLocator.resolve("game", "EventSystem").on(GameEvents.NOISE, (ev) => this.incoming.push(ev));
  }

  update() {
    const t = now();
    const s = this.service;
    s.fresh = this.incoming.map((ev) => ({ ...ev, id: s.nextId++, t }));
    this.incoming = [];
    s.recent.push(...s.fresh);
    s.recent = s.recent.filter((ev) => t - ev.t < REMEMBER);
  }
}
