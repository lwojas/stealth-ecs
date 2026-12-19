import { NavGrid } from "./NavGrid.js";
import { TerrainMap } from "./terrain.js";
import { lighting } from "../../../data/stealth/Lighting.js";
import { terrainKinds } from "../../../data/stealth/Terrain.js";
import { random, randRange, withSeed } from "./rng.js";
import { spawn, spawnMany } from "./world.js";

const CELL = 20;
const snap = (v) => Math.round(v / CELL) * CELL;
const snapDown = (v) => Math.floor(v / CELL) * CELL;

// Smooth value noise in 0..1: gentle blobs for the jungle floor. Deterministic from the seed.
function hash(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise2(x, y, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, seed);
  const b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed);
  const d = hash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

// A wall rectangle's four sides, one cell thick
function wallRing(nav, b) {
  nav.blockRect(b.x, b.y, b.w, CELL);
  nav.blockRect(b.x, b.y + b.h - CELL, b.w, CELL);
  nav.blockRect(b.x, b.y, CELL, b.h);
  nav.blockRect(b.x + b.w - CELL, b.y, CELL, b.h);
}

function doorRect(b, door) {
  const w = Math.max(CELL * 2, Math.ceil(door.w / CELL) * CELL);
  const start = snapDown(door.at - w / 2);
  if (door.side === "n") return { x: start, y: b.y, w, h: CELL };
  if (door.side === "s") return { x: start, y: b.y + b.h - CELL, w, h: CELL };
  if (door.side === "w") return { x: b.x, y: start, w: CELL, h: w };
  return { x: b.x + b.w - CELL, y: start, w: CELL, h: w };
}

// The snapped, cell-aligned rectangles of a building and its interior
export function buildingRects(src) {
  const x = snap(src.x);
  const y = snap(src.y);
  const w = Math.max(CELL * 3, snap(src.x + src.w) - x);
  const h = Math.max(CELL * 3, snap(src.y + src.h) - y);
  return { x, y, w, h, interior: { x: x + CELL, y: y + CELL, w: w - CELL * 2, h: h - CELL * 2 } };
}

// Everything about the ground and what blocks movement or sight. Pure data in, pure data out: no Phaser, no ECS,
// so tests and headless runs get the same world the game does.
export function buildWorld(spec) {
  const nav = new NavGrid(spec.width, spec.height, CELL);
  const terrain = new TerrainMap(nav, "grass");
  const seed = spec.seed ?? 1;

  // The jungle floor: grass and undergrowth in soft patches
  for (let cy = 0; cy < nav.rows; cy++) {
    for (let cx = 0; cx < nav.cols; cx++) {
      const n = noise2(cx * 0.06, cy * 0.06, seed) * 0.7 + noise2(cx * 0.18, cy * 0.18, seed + 7) * 0.3;
      terrain.setCell(cx, cy, n < 0.46 ? "grass" : "undergrowth");
    }
  }
  for (const c of spec.clearings ?? []) terrain.fillCircle(c.x, c.y, c.r, c.kind);
  for (const m of spec.mud ?? []) terrain.fillCircle(m.x, m.y, m.r, "mud");
  for (const r of spec.rockPatches ?? []) terrain.fillCircle(r.x, r.y, r.r, "rock");
  for (const th of spec.thickets ?? []) {
    terrain.fillCircle(th.x, th.y, th.r * 0.72, "thicket");
    // lumpy edge: a ring of smaller blobs
    const lumps = 5 + Math.floor(th.r / 25);
    for (let i = 0; i < lumps; i++) {
      const a = (i / lumps) * Math.PI * 2 + hash(i, th.x, seed) * 2;
      const d = th.r * (0.45 + 0.35 * hash(i, th.y, seed + 1));
      terrain.fillCircle(th.x + Math.cos(a) * d, th.y + Math.sin(a) * d, th.r * (0.35 + 0.2 * hash(th.x, i, seed + 2)), "thicket");
    }
  }
  for (const s of spec.streams ?? []) terrain.strokePath(s.points, s.width, "water");
  for (const r of spec.roads ?? []) terrain.strokePath(r.points, r.width, "dirt");
  for (const c of spec.crossings ?? []) terrain.fillRect(c.x, c.y, c.w, c.h, c.kind);
  const comp = spec.compound;
  if (comp) terrain.fillRect(comp.x, comp.y, comp.w, comp.h, comp.ground);
  for (const p of spec.pads ?? []) terrain.fillRect(p.x, p.y, p.w, p.h, p.kind);
  // the yard's own tracks, over the gravel
  if (comp) terrain.strokePath([{ x: 2540, y: 1480 }, { x: 2540, y: 1250 }, { x: 2700, y: 1180 }], 40, "dirt");

  // Fences: low, so they stop movement but not sight; gaps are the ways in
  for (const f of spec.fences ?? []) {
    const len = Math.hypot(f.x2 - f.x1, f.y2 - f.y1);
    for (let d = 0; d <= len; d += CELL / 2) {
      const x = f.x1 + ((f.x2 - f.x1) * d) / len;
      const y = f.y1 + ((f.y2 - f.y1) * d) / len;
      const along = f.x1 === f.x2 ? y : x;
      if ((f.gaps ?? []).some((g) => Math.abs(along - g.at) < g.w / 2)) continue;
      nav.blockLow(snapDown(x) - (f.x1 === f.x2 ? 0 : 0), snapDown(y), CELL, CELL);
    }
  }

  // Buildings
  const buildings = (spec.buildings ?? []).map((src) => {
    const r = buildingRects(src);
    wallRing(nav, r);
    for (const w of src.walls ?? []) nav.blockRect(snap(w.x), snap(w.y), Math.max(CELL, snap(w.w)), Math.max(CELL, snap(w.h)));
    for (const d of src.doors ?? []) {
      const g = doorRect(r, d);
      nav.clearRect(g.x, g.y, g.w, g.h);
    }
    terrain.fillRect(r.x, r.y, r.w, r.h, src.floor ?? "floor");
    return { ...src, ...r };
  });

  for (const c of spec.cover ?? []) nav.blockLow(snap(c.x), snap(c.y), Math.max(CELL, snap(c.w)), Math.max(CELL, snap(c.h)));

  const boulders = (spec.boulders ?? []).map((b) => ({ ...b }));
  for (const b of boulders) {
    for (let cy = nav.cellOf(b.y - b.r); cy <= nav.cellOf(b.y + b.r); cy++) {
      for (let cx = nav.cellOf(b.x - b.r); cx <= nav.cellOf(b.x + b.r); cx++) {
        if (Math.hypot(nav.centerOf(cx) - b.x, nav.centerOf(cy) - b.y) <= b.r) nav.blocked[nav.idx(cx, cy)] = 1;
      }
    }
    terrain.fillCircle(b.x, b.y, b.r + 14, "rock");
  }

  // Trees. A few in the start clearing for cover and shade, plenty in the jungle, none on roads, water or the base.
  const keepClear = [
    ...(spec.guards ?? []).flatMap((g) => g.route),
    ...(spec.pickups ?? []),
    spec.playerStart,
    spec.terminal,
    spec.extraction,
  ].filter(Boolean);
  const trees = withSeed(seed + 99, () => {
    const out = [];
    const bad = new Set(["water", "dirt", "planks", "gravel", "concrete", "floor", "rock", "mud"]);
    for (let tries = 0; tries < 4200 && out.length < 190; tries++) {
      const x = randRange(40, spec.width - 40);
      const y = randRange(40, spec.height - 40);
      const kind = terrain.kindAt(x, y);
      if (bad.has(kind)) continue;
      if (comp && x > comp.x - 30 && x < comp.x + comp.w + 30 && y > comp.y - 30 && y < comp.y + comp.h + 30) continue;
      const inStart = Math.hypot(x - 430, y - 2010) < 400;
      if (inStart && random() > 0.16) continue;
      if (nav.blocked[nav.idx(nav.cellOf(x), nav.cellOf(y))]) continue;
      if (keepClear.some((p) => Math.hypot(p.x - x, p.y - y) < 60)) continue;
      const r = randRange(40, 66);
      if (out.some((t) => Math.hypot(t.x - x, t.y - y) < 92)) continue;
      out.push({ x: snapDown(x) + CELL / 2, y: snapDown(y) + CELL / 2, r });
    }
    return out;
  });
  for (const t of trees) nav.blockLow(t.x - CELL / 2, t.y - CELL / 2, CELL, CELL); // the trunk

  return { nav, terrain, buildings, trees, boulders, lightBase: lightBase(spec, nav, terrain, buildings, trees) };
}

// The level of light before any lamp: open ground, shade under tree crowns, dense jungle, indoors
function lightBase(spec, nav, terrain, buildings, trees) {
  const amb = lighting.ambient;
  const base = new Float32Array(nav.cols * nav.rows).fill(amb.outdoor);
  for (let cy = 0; cy < nav.rows; cy++) {
    for (let cx = 0; cx < nav.cols; cx++) {
      const kind = terrain.kindAt(nav.centerOf(cx), nav.centerOf(cy));
      const i = nav.idx(cx, cy);
      if (kind === "thicket") base[i] = amb.deepJungle * 0.9;
      else if (kind === "undergrowth") base[i] = Math.min(base[i], amb.outdoor * 0.82);
    }
  }
  for (const t of trees) {
    // the crown is raised above the trunk (see mapArt.js), and so is the shade it casts on what is underneath
    const sx = t.x;
    const sy = t.y - t.r * 0.55;
    const sr = t.r * 0.9;
    for (let cy = nav.cellOf(sy - sr); cy <= nav.cellOf(sy + sr); cy++) {
      for (let cx = nav.cellOf(sx - sr); cx <= nav.cellOf(sx + sr); cx++) {
        if (!nav.inBounds(cx, cy)) continue;
        const d = Math.hypot(nav.centerOf(cx) - sx, nav.centerOf(cy) - sy);
        if (d > sr * 0.95) continue;
        const i = nav.idx(cx, cy);
        base[i] = Math.min(base[i], d < sr * 0.6 ? amb.canopy : (amb.canopy + amb.outdoor) / 2);
      }
    }
  }
  for (const b of buildings) nav.eachCell(b.x, b.y, b.w, b.h, (i) => (base[i] = amb.indoor));
  return base;
}

// Entities: the player, guards, lights, pickups, the terminal and the run record. Placement only; what any of
// them does is the systems' business.
export function spawnEntities(spec) {
  return spawnMany(() => {
    const run = spawn("run", {}, "run");
    const player = spawn("player", { Position: { x: spec.playerStart.x, y: spec.playerStart.y } }, "player");
    for (const g of spec.guards ?? []) {
      const first = g.route[0];
      spawn(
        "guard",
        {
          Position: { x: first.x, y: first.y },
          ActorComponent: { role: "soldier", faction: "guard", name: g.callsign, radius: 9 },
          GuardComponent: { callsign: g.callsign, keenness: g.keenness ?? 1 },
          PatrolRouteComponent: { points: g.route, mode: g.mode ?? "loop", home: { x: first.x, y: first.y } },
          MoveComponent: { speed: 54, facing: first.look ?? 0, turnRate: 4 },
          SightComponent: { range: g.range, fov: g.fov, sensitivity: g.sensitivity ?? 1 },
          LabelComponent: { color: "#f2c14a" },
        },
        g.id,
      );
    }
    for (const l of spec.lights ?? []) {
      const def = lighting[l.kind];
      spawn(
        "light",
        {
          Position: { x: l.x, y: l.y },
          LightSourceComponent: {
            kind: l.kind,
            x: l.x,
            y: l.y,
            radius: def.radius,
            intensity: def.intensity,
            falloff: def.falloff,
            color: def.color,
            pools: [{ x: l.x, y: l.y, radius: def.pool.radius, alpha: def.pool.alpha, color: def.color, profile: "soft" }],
          },
        },
        l.id,
      );
    }
    for (const p of spec.pickups ?? []) {
      spawn("pickup", { Position: { x: p.x, y: p.y }, PickupItemComponent: { pickup: p.pickup } }, p.id);
    }
    if (spec.terminal) spawn("terminal", { Position: { x: spec.terminal.x, y: spec.terminal.y } }, "terminal");
    return { run, player };
  });
}

export { terrainKinds };
