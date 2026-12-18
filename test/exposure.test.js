import { test } from "node:test";
import assert from "node:assert/strict";
import { makeWorld, run, setStance, walk, place } from "./helpers.js";

// The exposure model: one number built from explicit terms, so the relationships between stances and ground are testable.

function exposureAfter(world, seconds, { creep, crawl, hide, moving } = {}) {
  setStance(world.player, { creep, crawl, hide });
  walk(world.player, moving ? 1 : 0, 0);
  run(world, seconds);
  return world.player.getComponent("ExposureComponent");
}

test("walking is more exposed than creeping, which is more exposed than crawling", () => {
  const w = makeWorld();
  place(w.player, 400, 500);
  const walking = exposureAfter(w, 1, { moving: true }).value;
  const creeping = exposureAfter(w, 1, { creep: true, moving: true }).value;
  const crawling = exposureAfter(w, 1, { crawl: true, moving: true }).value;
  assert.ok(walking > creeping, `walk ${walking} > creep ${creeping}`);
  assert.ok(creeping > crawling, `creep ${creeping} > crawl ${crawling}`);
});

test("standing still is the strongest camouflage for a stance", () => {
  const w = makeWorld();
  place(w.player, 400, 500);
  const moving = exposureAfter(w, 1, { moving: true }).value;
  walk(w.player, 0, 0);
  run(w, 1.5);
  const still = w.player.getComponent("ExposureComponent").value;
  assert.ok(still < moving * 0.7, `still ${still} should be well under moving ${moving}`);
});

test("foliage conceals more than bare ground, and the suit needs time to match it", () => {
  const w = makeWorld({ thickets: [{ x: 800, y: 500, r: 120 }], roads: [{ width: 60, points: [{ x: 100, y: 800 }, { x: 1500, y: 800 }] }] });
  place(w.player, 800, 500);
  const inThicket = exposureAfter(w, 3).value;
  place(w.player, 800, 800);
  const onDirt = exposureAfter(w, 3).value;
  assert.ok(inThicket < onDirt * 0.75, `thicket ${inThicket} should be well below dirt ${onDirt}`);
});

test("hiding greatly reduces exposure but is broken by moving", () => {
  const w = makeWorld({ thickets: [{ x: 800, y: 500, r: 120 }] });
  place(w.player, 800, 500);
  const plain = exposureAfter(w, 3).value;
  const hidden = exposureAfter(w, 3, { hide: true }).value;
  assert.ok(hidden < plain * 0.5, `hidden ${hidden} vs still ${plain}`);
  const camo = w.player.getComponent("CamouflageComponent");
  assert.ok(camo.hide > 0.9);
  exposureAfter(w, 0.6, { hide: true, moving: true });
  assert.ok(camo.hide < 0.2, `moving breaks hide (${camo.hide})`);
});

test("hide does nothing useful on bare ground", () => {
  const w = makeWorld({ roads: [{ width: 120, points: [{ x: 100, y: 500 }, { x: 1500, y: 500 }] }] });
  place(w.player, 800, 500);
  exposureAfter(w, 3, { hide: true });
  assert.ok(w.player.getComponent("CamouflageComponent").hide < 0.55);
});

test("light matters: a lamp raises exposure, shade lowers it", () => {
  const lit = makeWorld({ lights: [{ id: "lamp", kind: "floodlight", x: 800, y: 500 }] });
  place(lit.player, 800, 540);
  const bright = exposureAfter(lit, 3).value;
  const dark = makeWorld();
  place(dark.player, 800, 540);
  const ambient = exposureAfter(dark, 3).value;
  assert.ok(bright > ambient, `lit ${bright} > ambient ${ambient}`);
  const il = lit.player.getComponent("ExposureComponent");
  assert.ok(il.lightLevel > 0.9);
});

test("shooting out a light makes the player harder to see", () => {
  const w = makeWorld({ lights: [{ id: "lamp", kind: "floodlight", x: 800, y: 500 }] });
  place(w.player, 800, 540);
  const before = exposureAfter(w, 2).value;
  const light = w.entityManager.getEntityById("lamp");
  w.systems.lighting.illumination.destroy(light);
  const after = exposureAfter(w, 2).value;
  assert.ok(after < before, `${after} < ${before}`);
});
