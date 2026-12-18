import { test } from "node:test";
import assert from "node:assert/strict";
import "./helpers.js";
import { createStealthWorld } from "../scripts/stealth-world.js";
import { outpost } from "../scripts/data/stealth/maps/Outpost.js";
import { stealth } from "../scripts/data/stealth/Stealth.js";
import { DT, dismissBriefing, run, runUntil, place } from "./helpers.js";

const open = () => {
  const world = createStealthWorld({ headless: true, seed: 3, map: { ...outpost, guards: [] } });
  dismissBriefing(world);
  return world;
};
const reachable = (nav, from, to) => nav.findPath(from.x, from.y, to.x, to.y, { radius: 8, maxNodes: nav.cols * nav.rows }).length > 0;

test("every guard's route, every pickup, the terminal and the extraction are reachable from the start", () => {
  const w = createStealthWorld({ headless: true, seed: 3 });
  const start = outpost.playerStart;
  const targets = [
    ...outpost.guards.flatMap((g) => g.route.map((p) => ({ ...p, what: g.id }))),
    ...outpost.pickups.map((p) => ({ ...p, what: p.id })),
    { ...outpost.terminal, what: "terminal" },
    { ...outpost.extraction, what: "extraction" },
  ];
  for (const t of targets) assert.ok(reachable(w.nav, start, t), `${t.what} at ${t.x},${t.y} is reachable`);
});

test("the start area is large and nobody in it can see or hear you", () => {
  const start = outpost.playerStart;
  let nearest = Infinity;
  for (const g of outpost.guards) for (const p of g.route) nearest = Math.min(nearest, Math.hypot(p.x - start.x, p.y - start.y));
  assert.ok(nearest > 650, `nearest patrol point is ${Math.round(nearest)}px from the start`);
  // a clearing of at least 300px radius with no guard route inside it
  const inClearing = outpost.guards.flatMap((g) => g.route).filter((p) => Math.hypot(p.x - 430, p.y - 2010) < 400);
  assert.equal(inClearing.length, 0);
  assert.ok(nearest > stealth.sight.range * 1.5);
});

test("there are three ways into the compound and a pistol, suppressor, rifle and shotgun to find", () => {
  const w = createStealthWorld({ headless: true, seed: 3, map: { ...outpost, guards: [] } });
  const nav = w.nav;
  const through = [{ x: 2540, y: 1490 }, { x: 2150, y: 1070 }, { x: 2700, y: 700 }];
  for (const gap of through) assert.ok(nav.findPath(gap.x, gap.y + (gap.y === 1490 ? 60 : 0), 2600, 1200, { radius: 8 }).length > 0 || reachable(nav, gap, { x: 2600, y: 1200 }), `a way in at ${gap.x},${gap.y}`);
  const ids = outpost.pickups.map((p) => p.pickup);
  for (const need of ["pistol", "suppressor", "rifle", "shotgun"]) assert.ok(ids.includes(need), need);
});

test("the mission plays through: perimeter, then the intel terminal, then extraction", () => {
  const w = open();
  assert.equal(w.missions.activeMain().id, "infiltrate");
  place(w.player, outpost.perimeterMarker.x, outpost.perimeterMarker.y);
  run(w, 0.3);
  assert.ok(runUntil(w, () => w.missions.activeMain()?.id === "locate_target", 3), "reaching the fence starts the next objective");

  place(w.player, outpost.terminal.x - 20, outpost.terminal.y);
  const interactor = w.player.getComponent("InteractorComponent");
  interactor.holding = true;
  assert.ok(runUntil(w, () => w.missions.activeMain()?.id === "extract", 5), `copying the data takes a few seconds (${w.missions.activeMain()?.id})`);

  interactor.holding = false;
  place(w.player, outpost.extraction.x, outpost.extraction.y);
  assert.ok(runUntil(w, () => w.run().status === "won" || w.missions.paused, 4));
  // the closing card is dismissed by the player
  for (let i = 0; i < 40 && w.run().status === "playing"; i++) {
    w.step(DT);
    w.systems.narrative.continue();
  }
  assert.equal(w.run().status, "won");
});

test("picking up a weapon adds it to the loadout; the tranquilliser stays in slot 0", () => {
  const w = open();
  const rifle = outpost.pickups.find((p) => p.pickup === "rifle");
  place(w.player, rifle.x, rifle.y);
  const interactor = w.player.getComponent("InteractorComponent");
  interactor.holding = true;
  run(w, 0.5);
  const loadout = w.player.getComponent("LoadoutComponent");
  assert.equal(loadout.slots[0].weaponId, "tranq_pistol");
  assert.ok(loadout.slots.some((s) => s.weaponId === "rifle"));
});

test("a patrol keeps walking its route", () => {
  const w = createStealthWorld({ headless: true, seed: 3, map: { ...outpost, guards: [outpost.guards[0]] } });
  dismissBriefing(w);
  const g = w.entityManager.getEntityById(outpost.guards[0].id);
  const p0 = { x: g.getComponent("Position").x, y: g.getComponent("Position").y };
  let farthest = 0;
  for (let s = 0; s < 25; s++) {
    run(w, 1);
    const p = g.getComponent("Position");
    farthest = Math.max(farthest, Math.hypot(p.x - p0.x, p.y - p0.y));
  }
  assert.ok(farthest > 250, `walked out to the far end of its route (${Math.round(farthest)}px)`);
  assert.equal(g.getComponent("AlertComponent").state, "patrol");
});

test("all guards run the full simulation for a minute without errors and stay on patrol with nobody near", () => {
  const w = createStealthWorld({ headless: true, seed: 3 });
  dismissBriefing(w);
  run(w, 60);
  const states = w.entityManager.world.filter((e) => e.hasComponent("GuardComponent")).map((e) => e.getComponent("AlertComponent").state);
  assert.ok(states.every((s) => s === "patrol"), states.join(","));
});
