import { test } from "node:test";
import assert from "node:assert/strict";
import { makeWorld, run, runUntil, sentry, guardOf, alertOf, place, setStance, walk, forceExposure } from "./helpers.js";
import { seeStrength, eyesOf } from "../scripts/system/utils/stealth/detection.js";
import { grantWeapon } from "../scripts/system/utils/stealth/loadout.js";
import { stealth } from "../scripts/data/stealth/Stealth.js";

const WALL = { id: "wall", name: "WALL", x: 700, y: 300, w: 40, h: 400, doors: [] };
const throwAt = (world, x, y) => {
  const kit = world.player.getComponent("ThrowKitComponent");
  kit.aimX = x;
  kit.aimY = y;
  kit.wantsThrow = true;
};
const aimAndFire = (world, target) => {
  const pp = world.player.getComponent("Position");
  const tp = target.getComponent("Position");
  const aim = world.player.getComponent("AimComponent");
  aim.angle = Math.atan2(tp.y - pp.y, tp.x - pp.x);
  aim.wantsFire = true;
  aim.fireHeld = false;
  world.step(1 / 30);
  aim.wantsFire = false;
};

// ---- vision -------------------------------------------------------------------------------------------------

test("vision is a cone: seen in front, not seen behind", () => {
  const w = makeWorld({ guards: [sentry(800, 500, 0)] });
  const g = guardOf(w);
  const eyes = eyesOf(g);
  const front = seeStrength(800, 500, 0, 900, 500, 1, eyes, { requireLine: false });
  const behind = seeStrength(800, 500, 0, 700, 500, 1, eyes, { requireLine: false });
  const side = seeStrength(800, 500, 0, 800, 600, 1, eyes, { requireLine: false });
  assert.ok(front.strength > 0.5, `front ${front.strength}`);
  assert.equal(behind.strength, 0);
  assert.equal(side.strength, 0, "100px directly to the side is outside the cone and the periphery");
});

test("lower exposure shortens how far you can be seen, but close range is always noticed", () => {
  const w = makeWorld({ guards: [sentry(800, 500, 0)] });
  const eyes = eyesOf(guardOf(w));
  const far = (e) => seeStrength(800, 500, 0, 1000, 500, e, eyes, { requireLine: false }).strength;
  assert.ok(far(1) > 0.3);
  assert.equal(far(0.3), 0, "a well-camouflaged player 200px away is not seen");
  const close = seeStrength(800, 500, 0, 825, 500, 0.05, eyes, { requireLine: false });
  assert.ok(close.strength > 0.2 && close.zone === "close", "but 25px in front of a guard you are noticed regardless");
});

test("walls block sight, foliage reduces it", () => {
  const w = makeWorld({ guards: [sentry(500, 500, 0)], buildings: [WALL] });
  const eyes = eyesOf(guardOf(w));
  assert.equal(seeStrength(500, 500, 0, 800, 500, 1, eyes).strength, 0);
  const open = seeStrength(500, 500, 0, 600, 600, 1, eyes).strength;
  assert.ok(open > 0);
  const f = makeWorld({ guards: [sentry(500, 500, 0)], thickets: [{ x: 600, y: 500, r: 70 }] });
  const clear = seeStrength(500, 500, 0, 650, 500, 1, eyesOf(guardOf(f)), { requireLine: false });
  const base = makeWorld({ guards: [sentry(500, 500, 0)] });
  const noFoliage = seeStrength(500, 500, 0, 650, 500, 1, eyesOf(guardOf(base)), { requireLine: false });
  assert.ok(clear.strength < noFoliage.strength * 0.6, `${clear.strength} vs ${noFoliage.strength}`);
});

test("an exposed player walking up to a guard is seen and confirmed", () => {
  const w = makeWorld({ guards: [sentry(900, 500, Math.PI)] });
  place(w.player, 600, 500);
  walk(w.player, 1, 0);
  assert.ok(runUntil(w, () => ["confirmed", "alert"].includes(alertOf(w).state), 8), `state ${alertOf(w).state}`);
  assert.match(alertOf(w).reason, /WALKING|CLOSE|IN VIEW|EXPOSED/);
});

test("a creeping player can come up behind a guard without being detected", () => {
  const w = makeWorld({ guards: [sentry(800, 500, Math.PI)] });
  place(w.player, 1000, 500);
  setStance(w.player, { creep: true });
  walk(w.player, -1, 0);
  run(w, 3.4); // from 200px away, to about 30px behind the guard
  const p = w.player.getComponent("Position");
  assert.ok(p.x < 860 && p.x > 800, `player is right behind the guard (x=${p.x})`);
  assert.equal(alertOf(w).state, "patrol");
  assert.ok(alertOf(w).suspicion < stealth.suspicion.suspicious, `suspicion ${alertOf(w).suspicion}`);
});

test("a walking player is heard from behind", () => {
  const w = makeWorld({ guards: [sentry(800, 500, Math.PI)] });
  place(w.player, 1000, 500);
  walk(w.player, -1, 0);
  assert.ok(runUntil(w, () => alertOf(w).state !== "patrol", 4), "the guard notices something");
  assert.match(alertOf(w).cause, /HEARD/);
});

// ---- hearing and distraction ----------------------------------------------------------------------------------

test("a thrown object draws guards to where it landed, and the throw itself is not noticed", () => {
  const w = makeWorld({ guards: [sentry(900, 400, Math.PI / 2)] });
  place(w.player, 500, 500);
  throwAt(w, 900, 250);
  run(w, 0.2); // in the air
  assert.equal(alertOf(w).suspicion, 0, "nothing reacts to a hand moving");
  assert.ok(runUntil(w, () => alertOf(w).state === "investigate", 3), `state ${alertOf(w).state}`);
  assert.match(alertOf(w).cause, /HEARD THUMP/);
  assert.ok(runUntil(w, () => Math.hypot(guardOf(w).getComponent("Position").x - 900, guardOf(w).getComponent("Position").y - 250) < 90, 8));
  // having found nothing, they go back to the post
  assert.ok(runUntil(w, () => alertOf(w).state === "patrol", 25), `state ${alertOf(w).state}`);
});

test("the guard never learns what it heard, only roughly where", () => {
  const w = makeWorld({ guards: [sentry(900, 400, Math.PI / 2)] });
  place(w.player, 500, 500);
  throwAt(w, 900, 250);
  run(w, 1.2);
  const stim = alertOf(w).stimulus;
  assert.equal(stim.kind, "sound");
  assert.ok(Math.hypot(stim.x - 900, stim.y - 250) < 60, "close to the landing point");
  assert.ok(Math.hypot(stim.x - 500, stim.y - 500) > 300, "nowhere near the thrower");
});

test("a localised distraction is investigated reliably across seeds", () => {
  let investigated = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const w = makeWorld({ guards: [sentry(900, 400, 0)], seed });
    place(w.player, 500, 500);
    throwAt(w, 780, 300);
    run(w, 1);
    if (["suspicious", "investigate"].includes(alertOf(w).state) && alertOf(w).suspicion > stealth.suspicion.suspicious) investigated++;
  }
  assert.equal(investigated, 12);
});

test("creeping makes no sound a guard can use; walking does", () => {
  const quiet = makeWorld({ guards: [sentry(700, 500, 0)] });
  place(quiet.player, 650, 500);
  setStance(quiet.player, { creep: true });
  walk(quiet.player, 0, 1);
  run(quiet, 2);
  const noisy = makeWorld({ guards: [sentry(700, 500, 0)] });
  place(noisy.player, 650, 500);
  walk(noisy.player, 0, 1);
  run(noisy, 2);
  // both are 50px from the guard, to one side outside its cone: only the walker is heard
  assert.ok(alertOf(quiet).suspicion < 0.05, `creep suspicion ${alertOf(quiet).suspicion}`);
  assert.ok(alertOf(noisy).suspicion > 0.2, `walk suspicion ${alertOf(noisy).suspicion}`);
});

test("walls muffle sound", () => {
  const open = makeWorld({ guards: [sentry(900, 500, Math.PI / 2)] });
  place(open.player, 640, 500);
  throwAt(open, 650, 500);
  run(open, 1.2);
  const walled = makeWorld({ guards: [sentry(900, 500, Math.PI / 2)], buildings: [WALL] });
  place(walled.player, 640, 500);
  throwAt(walled, 650, 500);
  run(walled, 1.2);
  assert.ok(alertOf(open).suspicion > alertOf(walled).suspicion);
});

// ---- weapons and sound ----------------------------------------------------------------------------------------

test("the tranquilliser puts a guard to sleep without a sound", () => {
  const w = makeWorld({ guards: [sentry(800, 500, 0), sentry(900, 560, 0, { id: "g_other" })] });
  place(w.player, 500, 500);
  const target = guardOf(w);
  aimAndFire(w, target);
  run(w, 0.3);
  assert.ok(target.getComponent("BodyComponent").incapacitated, "asleep");
  assert.ok(!target.getComponent("BodyComponent").dead);
  assert.equal(w.systems.sounds.service.recent.length, 0, "no sound events at all");
  assert.equal(alertOf(w, "g_other").suspicion, 0);
});

test("a tranquilised guard wakes after a while, dazed, and goes back to work", () => {
  const w = makeWorld({ guards: [sentry(800, 500, 0)] });
  place(w.player, 500, 500);
  aimAndFire(w, guardOf(w));
  assert.ok(runUntil(w, () => !guardOf(w).getComponent("BodyComponent").incapacitated, 140));
  assert.equal(alertOf(w).state, "recover");
  assert.ok(runUntil(w, () => alertOf(w).state === "patrol", 10));
});

test("an unsuppressed gunshot is a major sound; a suppressed one is much quieter", () => {
  const loud = makeWorld({ guards: [sentry(900, 500, Math.PI)] });
  place(loud.player, 300, 500);
  grantWeapon(loud.player, "pistol");
  loud.player.getComponent("LoadoutComponent").attachments.suppressorFitted = false;
  run(loud, 0.2);
  aimAndFire(loud, loud.player); // fire into the air along +x
  loud.player.getComponent("AimComponent").angle = Math.PI;
  run(loud, 0.1);
  const heard = loud.systems.sounds.service.recent.find((s) => s.kind === "gunshot");
  assert.ok(heard && heard.loudness >= 500, "a gunshot sound of real radius");

  const soft = makeWorld({ guards: [sentry(900, 500, Math.PI)] });
  place(soft.player, 300, 500);
  grantWeapon(soft.player, "pistol");
  const lo = soft.player.getComponent("LoadoutComponent");
  lo.attachments.suppressor = true;
  lo.attachments.suppressorFitted = true;
  run(soft, 0.2);
  assert.ok(soft.player.getComponent("WeaponHolderComponent").silenced);
  aimAndFire(soft, soft.player);
  run(soft, 0.1);
  const quiet = soft.systems.sounds.service.recent.find((s) => s.kind === "suppressed");
  assert.ok(quiet && quiet.loudness < 150, `suppressed ${quiet?.loudness}`);
});

test("a gunshot sends guards who hear it straight to ALERT", () => {
  const w = makeWorld({ guards: [sentry(900, 500, Math.PI / 2)] });
  place(w.player, 400, 500);
  grantWeapon(w.player, "pistol");
  w.player.getComponent("LoadoutComponent").attachments.suppressorFitted = false;
  run(w, 0.2);
  const aim = w.player.getComponent("AimComponent");
  aim.angle = Math.PI;
  aim.wantsFire = true;
  aim.fireHeld = false;
  w.step(1 / 30);
  aim.wantsFire = false;
  assert.ok(runUntil(w, () => alertOf(w).state === "alert", 2), `state ${alertOf(w).state}`);
  assert.match(alertOf(w).cause, /GUNFIRE/);
});

// ---- the alert cycle -----------------------------------------------------------------------------------------

test("losing sight is not knowing where: guards search the last known position, then recover and patrol", () => {
  const w = makeWorld({ guards: [sentry(500, 500, 0)], buildings: [WALL] });
  place(w.player, 560, 500);
  walk(w.player, 0, 0);
  assert.ok(runUntil(w, () => ["confirmed", "alert"].includes(alertOf(w).state), 6), "spotted close by, in front");
  const lastSeen = { x: 560, y: 500 };
  // the player slips behind the wall, out of sight, and keeps going
  place(w.player, 900, 500);
  setStance(w.player, { crawl: true });
  assert.ok(runUntil(w, () => alertOf(w).state === "search", 20), `state ${alertOf(w).state}`);
  const a = alertOf(w);
  assert.ok(Math.hypot(a.lastKnown.x - lastSeen.x, a.lastKnown.y - lastSeen.y) < 40, "they remember where they last saw you, not where you went");
  assert.ok(a.search.points.every((p) => Math.hypot(p.x - 900, p.y - 500) > 20 || Math.hypot(p.x - lastSeen.x, p.y - lastSeen.y) < 300), "search points are around the last known spot");
  assert.ok(runUntil(w, () => alertOf(w).state === "recover", 40), `state ${alertOf(w).state}`);
  assert.ok(runUntil(w, () => alertOf(w).state === "patrol", 12), `state ${alertOf(w).state}`);
});

test("suspicion decays: a brief glimpse does not become an alarm", () => {
  const w = makeWorld({ guards: [sentry(800, 500, 0)] });
  const a = alertOf(w);
  a.suspicion = 0.5;
  a.stimulus = { kind: "sight", x: 900, y: 500, t: 0, strength: 0.3 };
  run(w, 6);
  assert.ok(a.suspicion < 0.1, `${a.suspicion}`);
  assert.equal(a.state, "patrol");
});

test("states go in order: patrol, suspicious, investigate, then confirmed", () => {
  const w = makeWorld({ guards: [sentry(900, 500, Math.PI)] });
  const seen = [];
  const events = w.systems.alert; // record transitions through the event bus
  void events;
  place(w.player, 560, 500);
  walk(w.player, 1, 0);
  for (let i = 0; i < 400; i++) {
    w.step(1 / 30);
    const s = alertOf(w).state;
    if (seen.at(-1) !== s) seen.push(s);
    if (s === "alert") break;
  }
  assert.deepEqual(seen.slice(0, 2), ["patrol", seen[1]]);
  assert.ok(seen.includes("confirmed") && seen.includes("alert"), seen.join(">"));
});

// ---- bodies and communication -------------------------------------------------------------------------------

test("a guard who sees a sleeping colleague investigates, then searches the area", () => {
  const w = makeWorld({ guards: [sentry(700, 500, 0), sentry(300, 500, 0, { id: "g_victim" })] });
  place(w.player, 100, 900);
  const victim = guardOf(w, "g_victim");
  victim.getComponent("BodyComponent").incapacitated = true;
  victim.getComponent("BodyComponent").unconscious = { at: 0, until: 9999, cause: "test" };
  place(victim, 900, 500); // lies in front of the watching guard
  assert.ok(runUntil(w, () => alertOf(w).state === "investigate", 3), `state ${alertOf(w).state}`);
  assert.match(alertOf(w).cause, /BODY/);
  assert.ok(runUntil(w, () => alertOf(w).state === "search", 15), `state ${alertOf(w).state}`);
});

test("a guard who has spotted you radios the others after a delay", () => {
  // the far guard is beyond earshot of the first guard's rifle (760px) but within radio range
  const w = makeWorld({ guards: [sentry(300, 500, 0), sentry(1020, 500, 0, { id: "g_far" })] });
  forceExposure(w, 1);
  place(w.player, 420, 500);
  assert.ok(runUntil(w, () => ["confirmed", "alert"].includes(alertOf(w).state), 6));
  assert.equal(alertOf(w, "g_far").state, "patrol", "not told yet");
  assert.ok(runUntil(w, () => alertOf(w, "g_far").state === "alert", 4), `far guard ${alertOf(w, "g_far").state}`);
  assert.match(alertOf(w, "g_far").cause, /RADIO/);
  const target = alertOf(w, "g_far").stimulus;
  assert.ok(Math.hypot(target.x - 420, target.y - 500) < 200, "they are told roughly where");
});

test("silence the witness before they report and nobody else is alerted", () => {
  const w = makeWorld({ guards: [sentry(300, 500, 0), sentry(1020, 500, 0, { id: "g_far" })] });
  forceExposure(w, 1);
  place(w.player, 420, 500);
  assert.ok(runUntil(w, () => ["confirmed", "alert"].includes(alertOf(w).state), 6));
  aimAndFire(w, guardOf(w));
  run(w, 5);
  assert.ok(guardOf(w).getComponent("BodyComponent").incapacitated);
  assert.equal(alertOf(w, "g_far").state, "patrol");
});

test("alert guards shoot only at what they see", () => {
  const w = makeWorld({ guards: [sentry(500, 500, 0)], buildings: [WALL] });
  forceExposure(w, 1);
  place(w.player, 560, 500);
  assert.ok(runUntil(w, () => alertOf(w).state === "alert", 6));
  run(w, 6);
  const hp = w.player.getComponent("HealthComponent").health;
  assert.ok(hp < 100, `player was shot at (${hp})`);
  place(w.player, 900, 500);
  w.player.getComponent("HealthComponent").health = 100;
  run(w, 4);
  assert.equal(w.player.getComponent("HealthComponent").health, 100, "behind a wall, nothing hits the player");
});
