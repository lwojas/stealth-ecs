// Headless helpers for the stealth simulation tests. A test map is a small flat clearing so every number in a test
// is something the test set up, not something the real map happens to contain.
globalThis.game = {};
globalThis.BasicGame = {};
globalThis.Phaser = {};

const { createStealthWorld } = await import("../scripts/stealth-world.js");
const { spawn } = await import("../scripts/system/utils/stealth/world.js");
export { spawn };

export const FLAT = { id: "test", width: 1600, height: 1000, seed: 7, playerStart: { x: 200, y: 500 }, guards: [], lights: [], pickups: [] };
export const DT = 1 / 30;

// A world on the flat map (or a variation of it), with the briefing card dismissed so the simulation runs
export function makeWorld(overrides = {}) {
  const world = createStealthWorld({ headless: true, seed: 7, map: { ...FLAT, ...overrides } });
  dismissBriefing(world);
  return world;
}

// The opening card is modal and only appears on the first tick: step until it has shown and been dismissed
export function dismissBriefing(world) {
  for (let i = 0; i < 80; i++) {
    world.step(DT);
    world.systems.narrative.continue();
    if (i > 3 && !world.missions.paused && !world.systems.mission.script && !world.systems.mission.queue.length) break;
  }
  world.systems.narrative.message = null;
  world.systems.narrative.messageQueue = [];
}

export function run(world, seconds) {
  for (let i = 0; i < Math.round(seconds / DT); i++) world.step(DT);
}

export function runUntil(world, test, maxSeconds) {
  for (let i = 0; i < Math.round(maxSeconds / DT); i++) {
    if (test()) return true;
    world.step(DT);
  }
  return test();
}

// A guard standing still at (x, y) looking along `look`, as a one-point post
export function sentry(x, y, look = 0, extra = {}) {
  return { id: extra.id ?? "g_test", callsign: extra.callsign ?? "TEST GUARD", mode: "loop", route: [{ x, y, wait: 99, look, sweep: 0 }], ...extra };
}

export const guardOf = (world, id = "g_test") => world.entityManager.getEntityById(id);
export const alertOf = (world, id = "g_test") => guardOf(world, id).getComponent("AlertComponent");
export const place = (entity, x, y) => {
  const p = entity.getComponent("Position");
  p.x = x;
  p.y = y;
};

// Hold the player in a given stance, still or walking in a direction
export function setStance(player, { creep = false, crawl = false, hide = false } = {}) {
  const st = player.getComponent("StanceComponent");
  st.wantCreep = creep;
  st.wantCrawl = crawl;
  st.wantHide = hide;
}

export function walk(player, dx, dy) {
  const move = player.getComponent("MoveComponent");
  move.intentX = dx;
  move.intentY = dy;
}

// Pin the player's visibility, to test what guards do with a sighting without also testing the camouflage
export function forceExposure(world, value = 1) {
  const ex = world.player.getComponent("ExposureComponent");
  world.systems.exposure.update = () => {
    ex.value = value;
  };
}
