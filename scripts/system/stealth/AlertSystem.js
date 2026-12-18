import { System } from "../System.js";
import { GameEvents } from "../../data/stealth/GameEvents.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { emit, getPlayer, log, nav, now } from "../utils/stealth/world.js";
import { isAlive } from "../utils/stealth/world.js";
import { sightReason, soundReason } from "../utils/stealth/reasons.js";
import { random, randRange } from "../utils/stealth/rng.js";

const ALERTISH = new Set(["confirmed", "alert", "search"]);
const HOT = new Set(["alert", "search"]);

// The guard state machine. Perception systems only add suspicion and offer clues; this is the one place that
// turns them into a state, so "why is this guard doing that" always has one answer.
//
//   patrol -> suspicious -> investigate -> confirmed -> alert -> search -> recover -> patrol
//
// Suspicion decays when nothing is sensed, so a guard who glimpses something and then sees nothing calms down.
// A guard in confirmed/alert only knows where the player was *last seen*; losing sight does not tell them where
// the player went, they go to the last known position and then search around it.
export class AlertSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["GuardComponent", "AlertComponent", "Position", "MoveComponent"]);
  }

  update(dt) {
    for (const g of this.entities) {
      if (!isAlive(g)) continue;
      this.tick(g, dt);
    }
  }

  tick(g, dt) {
    const a = g.getComponent("AlertComponent");
    const t = now();
    const s = stealth.suspicion;
    if (a.sensed) a.lastSensedAt = t;
    else a.suspicion = Math.max(0, a.suspicion - (ALERTISH.has(a.state) ? s.decayAlert : s.decayPatrol) * dt);
    a.sensed = false;
    const body = a.bodyFound;
    // A gunshot or a radio call: both mean "trouble over there", and both put a guard straight into ALERT
    const trigger = a.heardShot
      ? { cause: "HEARD GUNFIRE", by: "shot", at: a.heardShot }
      : a.heardRadio
        ? { cause: "ALERTED BY RADIO", by: "radio", at: a.heardRadio }
        : null;
    a.heardShot = null;
    a.heardRadio = null;
    a.bodyFound = null;
    a.heardDeliberate = null;
    const confirmAt = HOT.has(a.state) ? s.confirmed * 0.7 : s.confirmed;
    const confirmNow = a.sees && a.suspicion >= confirmAt;
    const cfg = stealth.states;

    switch (a.state) {
      case "patrol":
      case "recover":
        if (confirmNow) return this.set(g, "confirmed", this.whySight(g));
        if (trigger) return this.set(g, "alert", trigger.cause, { alertedBy: trigger.by, at: trigger.at });
        if (body) return this.set(g, "investigate", "FOUND A BODY", { body: true, at: body });
        if (a.suspicion >= s.investigate && a.stimulus) return this.set(g, "investigate", this.whyStimulus(g));
        if (a.suspicion >= s.suspicious && a.stimulus && a.state === "patrol") return this.set(g, "suspicious", this.whyStimulus(g));
        if (a.state === "recover" && t - a.since >= cfg.recover.pause) this.set(g, "patrol", "CALMED DOWN");
        break;

      case "suspicious":
        if (confirmNow) return this.set(g, "confirmed", this.whySight(g));
        if (trigger) return this.set(g, "alert", trigger.cause, { alertedBy: trigger.by, at: trigger.at });
        if (body) return this.set(g, "investigate", "FOUND A BODY", { body: true, at: body });
        if (a.suspicion >= s.investigate) return this.set(g, "investigate", this.whyStimulus(g));
        if (a.suspicion < s.calmBelow || t - a.lastSensedAt > cfg.suspicious.dwell) this.set(g, "patrol", "FALSE ALARM");
        break;

      case "investigate":
        if (confirmNow) return this.set(g, "confirmed", this.whySight(g));
        if (trigger) return this.set(g, "alert", trigger.cause, { alertedBy: trigger.by, at: trigger.at });
        if (body) {
          a.investigatingBody = true;
          a.arrived = false;
        }
        if (a.arrived && t >= a.lookUntil) {
          // Something was here or it was nothing. A body means someone is about: search the area. Anything else, back to work.
          if (a.investigatingBody) return this.set(g, "search", "SEARCHING NEAR BODY", { center: a.stimulus ?? g.getComponent("Position") });
          return this.set(g, "recover", "FOUND NOTHING");
        }
        if (t - a.since > cfg.investigate.giveUp) this.set(g, "recover", "GAVE UP");
        break;

      case "confirmed":
        if (t - a.since >= cfg.confirmed.reaction) this.set(g, "alert", "PURSUING", { alertedBy: a.alertedBy ?? "sight" });
        break;

      case "alert": {
        if (a.sees) a.lostAt = null;
        else if (a.lostAt == null) a.lostAt = t;
        const lostFor = a.lostAt == null ? 0 : t - a.lostAt;
        // Out of sight: go to where they were last seen, look, then search around it. They do not know where the player went.
        if (lostFor > cfg.alert.loseSightTime && (a.arrived || lostFor > cfg.alert.loseSightTime + 7)) {
          const center = a.lastKnown ?? a.stimulus ?? g.getComponent("Position");
          this.set(g, "search", "LOST SIGHT", { center });
        }
        break;
      }

      case "search":
        if (confirmNow) return this.set(g, "confirmed", this.whySight(g));
        if (trigger) return this.set(g, "alert", trigger.cause, { alertedBy: trigger.by, at: trigger.at });
        if (t >= (a.search?.until ?? 0)) this.set(g, "recover", "SEARCH ENDED");
        break;
    }
  }

  whySight(g) {
    const player = getPlayer();
    const a = g.getComponent("AlertComponent");
    const ex = player?.getComponent("ExposureComponent");
    return ex ? sightReason(a.lastZone, ex) : "SPOTTED";
  }

  whyStimulus(g) {
    const a = g.getComponent("AlertComponent");
    const st = a.stimulus;
    if (!st) return "SOMETHING";
    if (st.kind === "sight") return this.whySight(g);
    if (st.kind === "sound") return soundReason(st.soundKind);
    if (st.kind === "body") return "FOUND A BODY";
    return "ALERTED BY RADIO";
  }

  // The only place `state` is written
  set(g, state, cause, opts = {}) {
    const a = g.getComponent("AlertComponent");
    const guard = g.getComponent("GuardComponent");
    const t = now();
    const from = a.state;
    if (from === state) return;
    a.state = state;
    a.since = t;
    a.arrived = false;
    a.cause = cause;
    a.lookUntil = 0;
    a.lostAt = null;
    if (state !== "investigate") a.investigatingBody = false;

    if (state === "suspicious") a.reason = cause;
    if (state === "investigate") {
      a.reason = cause;
      if (opts.body) {
        a.investigatingBody = true;
        a.stimulus = { kind: "body", x: opts.at.x, y: opts.at.y, t, strength: 1 };
      }
    }
    if (state === "confirmed") {
      a.reason = cause;
      a.radioAt = t + stealth.radio.delay;
      a.fireAt = t + stealth.states.alert.fireDelay;
      a.alertedBy = "sight";
      a.suspicion = Math.max(a.suspicion, stealth.suspicion.confirmed);
    }
    if (state === "alert") {
      a.alertedBy = opts.alertedBy ?? a.alertedBy ?? "sight";
      a.suspicion = Math.max(a.suspicion, stealth.suspicion.confirmed * 0.8);
      a.fireAt = Math.max(a.fireAt, t + stealth.states.alert.fireDelay);
      if (opts.at) {
        a.stimulus = { kind: a.alertedBy === "radio" ? "radio" : "sound", x: opts.at.x, y: opts.at.y, t, strength: 1, soundKind: "gunshot" };
        a.reason = cause;
      }
      if (!a.lastKnown && a.stimulus) a.lastKnown = null;
    }
    if (state === "search") this.beginSearch(a, opts.center ?? g.getComponent("Position"));
    if (state === "recover") {
      a.suspicion = Math.min(a.suspicion, 0.35);
      a.radioAt = null;
    }
    if (state === "patrol") {
      a.stimulus = null;
      a.search = null;
      a.radioAt = null;
      a.suspicion = Math.min(a.suspicion, 0.1);
    }
    emit(GameEvents.GUARD_STATE, { guardId: g.id, from, to: state, cause });
    const player = getPlayer();
    if (player && (state === "confirmed" || state === "suspicious" || (state === "investigate" && !opts.body))) {
      const kind = state === "confirmed" ? "alert" : "witness";
      const verb = state === "confirmed" ? "spotted you" : state === "investigate" ? "is investigating" : "is suspicious";
      log(`${guard.callsign} ${verb} — ${cause}`, kind);
    } else if (player && state === "search" && from === "alert") {
      log(`${guard.callsign} lost you and is searching`, "witness");
    } else if (player && state === "patrol" && from !== "patrol" && from !== "recover") {
      log(`${guard.callsign} gave up`, "info");
    }
  }

  // Points around a centre for a guard to check, walkable and spread out. Nobody tells them where the player is.
  beginSearch(a, center) {
    const cfg = stealth.states.search;
    const points = [];
    for (let tries = 0; tries < cfg.points * 12 && points.length < cfg.points; tries++) {
      const ang = random() * Math.PI * 2;
      const r = randRange(cfg.minRadius, cfg.maxRadius);
      const p = { x: center.x + Math.cos(ang) * r, y: center.y + Math.sin(ang) * r, ang };
      if (nav().circleBlocked(p.x, p.y, 10)) continue;
      if (points.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < cfg.minRadius * 0.9)) continue;
      points.push(p);
    }
    points.sort((p, q) => p.ang - q.ang); // a loop round the centre, not a scatter
    points.unshift({ x: center.x, y: center.y }); // the spot itself first
    a.search = { center: { x: center.x, y: center.y }, points, index: 0, until: now() + cfg.duration, looking: 0 };
  }
}
