// "Operation Canopy": a jungle infiltration. Everything about the place is data; mapBuilder.js turns it into
// the nav grid, the ground, the lights and the entities, and mapArt.js paints it.
//
// Shape of the map (x right, y down, px; the nav grid is 20px):
//   SW  the landing zone and a large clearing with nobody in it: room to learn creeping, crawling, hiding and
//       throwing before anything can see you. A pistol lies in a crashed supply drop, a suppressor in a shack.
//   mid a road, a checkpoint with a rifle in its hut, a patrol on the road, a roaming jungle patrol, a stream
//       with a ford (loud) and a bridge (guarded), and an outcrop to watch from.
//   NE  the outpost: fenced yard, barracks (shotgun), mess, motor pool, generator, and the command bunker
//       with the intel terminal. Three ways in: the lit main gate, a cut in the west fence, and the rear gate
//       from the ridge. The extraction clearing is beyond the north ridge.
// Angles are radians: 0 east, PI/2 south, PI west, -PI/2 north.

const P = Math.PI;

export const outpost = {
  id: "outpost",
  width: 3200,
  height: 2400,
  seed: 4242,
  playerStart: { x: 320, y: 2060 },
  ambientDeepJungle: true,

  // Ground, painted in order over a noise-mixed jungle base
  clearings: [{ x: 430, y: 2010, r: 400, kind: "grass" }],
  roads: [
    { width: 44, points: [{ x: 90, y: 2120 }, { x: 700, y: 2010 }, { x: 1100, y: 1810 }, { x: 1470, y: 1700 }, { x: 1900, y: 1560 }, { x: 2300, y: 1500 }, { x: 2540, y: 1490 }] },
    { width: 40, points: [{ x: 1000, y: 1000 }, { x: 1470, y: 1020 }, { x: 1800, y: 900 }, { x: 2150, y: 1070 }] },
    { width: 36, points: [{ x: 2730, y: 700 }, { x: 2840, y: 520 }, { x: 2900, y: 380 }, { x: 2900, y: 270 }] },
    { width: 30, points: [{ x: 1100, y: 1810 }, { x: 960, y: 1500 }, { x: 1000, y: 1000 }] },
  ],
  streams: [{ width: 96, points: [{ x: 1500, y: -20 }, { x: 1460, y: 500 }, { x: 1520, y: 1000 }, { x: 1400, y: 1500 }, { x: 1470, y: 1900 }, { x: 1420, y: 2420 }] }],
  // The bridge and the ford are crossings: planks over the water, and a shallow bed of gravel
  crossings: [
    { x: 1440, y: 990, w: 150, h: 60, kind: "planks" },
    { x: 1420, y: 1670, w: 120, h: 60, kind: "gravel" },
  ],
  mud: [{ x: 1380, y: 1250, r: 90 }, { x: 1520, y: 760, r: 70 }, { x: 1300, y: 2150, r: 100 }, { x: 760, y: 1500, r: 60 }],
  rockPatches: [{ x: 760, y: 1880, r: 100 }, { x: 2860, y: 520, r: 90 }, { x: 1750, y: 420, r: 110 }, { x: 600, y: 700, r: 120 }],
  // Dense foliage you can lie up in. Several are in the starting area on purpose.
  thickets: [
    { x: 560, y: 2210, r: 80 }, { x: 250, y: 1840, r: 70 }, { x: 640, y: 1700, r: 90 }, { x: 900, y: 2090, r: 70 },
    { x: 760, y: 2260, r: 90 }, { x: 1020, y: 1930, r: 60 }, { x: 1180, y: 1480, r: 100 }, { x: 860, y: 1230, r: 110 },
    { x: 1250, y: 1160, r: 80 }, { x: 1080, y: 1650, r: 60 }, { x: 1650, y: 1380, r: 100 }, { x: 1800, y: 1740, r: 90 },
    { x: 1950, y: 1330, r: 80 }, { x: 2050, y: 1180, r: 70 }, { x: 2010, y: 900, r: 80 }, { x: 1700, y: 700, r: 100 },
    { x: 2300, y: 560, r: 90 }, { x: 2560, y: 520, r: 80 }, { x: 2980, y: 620, r: 70 }, { x: 2700, y: 1640, r: 100 },
    { x: 2200, y: 1700, r: 90 }, { x: 1900, y: 2050, r: 100 }, { x: 2500, y: 2000, r: 120 }, { x: 600, y: 1100, r: 100 },
    { x: 380, y: 1500, r: 100 }, { x: 300, y: 1000, r: 90 }, { x: 3050, y: 1700, r: 80 }, { x: 2860, y: 330, r: 70 },
    { x: 2400, y: 330, r: 100 }, { x: 2980, y: 250, r: 60 }, { x: 1150, y: 600, r: 100 }, { x: 800, y: 400, r: 110 },
  ],

  // The outpost
  compound: { x: 2150, y: 700, w: 900, h: 780, ground: "gravel" },
  pads: [{ x: 2230, y: 1130, w: 380, h: 240, kind: "concrete" }, { x: 2480, y: 1440, w: 140, h: 60, kind: "concrete" }],
  // Fences stop movement but not sight. `gaps` are openings: the gate, a cut in the west fence, the rear gate.
  fences: [
    { x1: 2150, y1: 700, x2: 3050, y2: 700, gaps: [{ at: 2700, w: 60 }] },
    { x1: 3050, y1: 700, x2: 3050, y2: 1480 },
    { x1: 3050, y1: 1480, x2: 2150, y2: 1480, gaps: [{ at: 2540, w: 80 }] },
    { x1: 2150, y1: 1480, x2: 2150, y2: 700, gaps: [{ at: 1070, w: 56 }] },
  ],
  // Buildings: walls block sight and movement. Doors are gaps in a wall. `rooms` are interior partitions.
  buildings: [
    { id: "shack", name: "SHACK", x: 540, y: 1740, w: 130, h: 96, doors: [{ side: "e", at: 1790, w: 40 }], floor: "planks" },
    { id: "hut", name: "CHECKPOINT HUT", x: 1130, y: 1560, w: 150, h: 100, doors: [{ side: "s", at: 1180, w: 40 }], floor: "planks" },
    {
      id: "barracks", name: "BARRACKS", x: 2260, y: 780, w: 320, h: 180, doors: [{ side: "s", at: 2420, w: 40 }], floor: "floor",
      walls: [{ x: 2410, y: 800, w: 20, h: 100 }],
    },
    { id: "mess", name: "MESS", x: 2650, y: 790, w: 220, h: 140, doors: [{ side: "w", at: 870, w: 40 }], floor: "floor" },
    {
      id: "hq", name: "COMMAND BUNKER", x: 2740, y: 1020, w: 290, h: 230, doors: [{ side: "w", at: 1120, w: 40 }, { side: "n", at: 2880, w: 40 }], floor: "concrete",
      walls: [{ x: 2880, y: 1040, w: 20, h: 80 }],
    },
    { id: "generator", name: "GENERATOR", x: 2200, y: 1230, w: 120, h: 100, doors: [{ side: "e", at: 1280, w: 40 }], floor: "concrete" },
  ],
  // Low cover: stops movement, not sight (sandbags, trucks, crates). Drawn by mapArt from `kind`.
  cover: [
    { kind: "sandbags", x: 2400, y: 1500, w: 80, h: 22 }, { kind: "sandbags", x: 2610, y: 1500, w: 80, h: 22 },
    { kind: "truck", x: 2330, y: 1390, w: 110, h: 46 }, { kind: "truck", x: 2470, y: 1390, w: 110, h: 46 },
    { kind: "crates", x: 2900, y: 1330, w: 70, h: 50 }, { kind: "crates", x: 2980, y: 1340, w: 40, h: 40 },
    { kind: "crates", x: 2190, y: 800, w: 50, h: 40 }, { kind: "barrels", x: 2600, y: 1180, w: 40, h: 40 },
    { kind: "tent", x: 1000, y: 1640, w: 90, h: 60 }, { kind: "log", x: 700, y: 2200, w: 90, h: 18 },
  ],
  boulders: [
    { x: 800, y: 1900, r: 34 }, { x: 850, y: 1936, r: 26 }, { x: 770, y: 1940, r: 24 }, { x: 830, y: 1860, r: 22 },
    { x: 180, y: 1700, r: 30 }, { x: 460, y: 1600, r: 26 }, { x: 1230, y: 2060, r: 30 }, { x: 1700, y: 1960, r: 26 },
    { x: 2790, y: 540, r: 30 }, { x: 2830, y: 590, r: 24 }, { x: 2640, y: 440, r: 28 }, { x: 2160, y: 560, r: 30 },
    { x: 1800, y: 380, r: 30 }, { x: 640, y: 760, r: 34 }, { x: 540, y: 660, r: 26 },
  ],

  // Lights. level 0..1 is gameplay illumination; the pool is the visual glow.
  lights: [
    { id: "flood_gate_w", kind: "floodlight", x: 2475, y: 1445 }, { id: "flood_gate_e", kind: "floodlight", x: 2645, y: 1445 },
    { id: "flood_hq_w", kind: "floodlight", x: 2725, y: 1090 }, { id: "flood_hq_n", kind: "floodlight", x: 2890, y: 1005 },
    { id: "flood_barracks", kind: "floodlight", x: 2420, y: 985 }, { id: "flood_gen", kind: "floodlight", x: 2330, y: 1290 },
    { id: "flood_yard", kind: "floodlight", x: 2800, y: 1380 },
    { id: "lamp_hq", kind: "lamp", x: 2900, y: 1140 }, { id: "lamp_barracks", kind: "lamp", x: 2500, y: 870 },
    { id: "lamp_mess", kind: "lamp", x: 2760, y: 860 }, { id: "lamp_hut", kind: "lamp", x: 1200, y: 1610 },
    { id: "fire_checkpoint", kind: "campfire", x: 1030, y: 1735 },
  ],

  // Things to pick up (ids from data/stealth/Weapons.js `pickups`)
  pickups: [
    { id: "pk_pistol", pickup: "pistol", x: 700, y: 2230 }, // in the wreck of a supply drop, in the foliage
    { id: "pk_suppressor", pickup: "suppressor", x: 600, y: 1810 }, // in the shack
    { id: "pk_rifle", pickup: "rifle", x: 1190, y: 1620 }, // in the checkpoint hut
    { id: "pk_shotgun", pickup: "shotgun", x: 2520, y: 850 }, // in the barracks
    { id: "pk_ammo_pistol", pickup: "ammo_pistol", x: 2600, y: 1400 },
  ],
  props: [{ kind: "wreck", x: 700, y: 2230 }, { kind: "floodpole", x: 2475, y: 1445 }],

  terminal: { x: 2975, y: 1170 },
  extraction: { x: 2900, y: 270, r: 80 },
  perimeterMarker: { x: 2120, y: 1070, r: 120 },

  // Guards. `route` points: { x, y, wait (s), look (radians), sweep (half-arc radians) }.
  // A one-point route is a sentry post. Names are only for the debug overlay and the log.
  guards: [
    { id: "g_road", callsign: "GUARD 1", mode: "pingpong", route: [{ x: 980, y: 1850, wait: 3, look: -0.3, sweep: 0.5 }, { x: 1330, y: 1730, wait: 4, look: 0, sweep: 0.6 }] },
    { id: "g_camp", callsign: "GUARD 2", mode: "loop", route: [{ x: 1050, y: 1700, wait: 7, look: 2.5, sweep: 0.8 }] },
    { id: "g_jungle", callsign: "GUARD 3", mode: "loop", route: [{ x: 900, y: 1320, wait: 2, look: -1.2, sweep: 0.6 }, { x: 1150, y: 1130, wait: 3, look: 0.4, sweep: 0.7 }, { x: 1300, y: 1330, wait: 2, look: 1.4, sweep: 0.6 }, { x: 1050, y: 1440, wait: 3, look: 3, sweep: 0.7 }] },
    { id: "g_ford", callsign: "GUARD 4", mode: "pingpong", route: [{ x: 1330, y: 1640, wait: 3, look: 0, sweep: 0.5 }, { x: 1640, y: 1610, wait: 3, look: P, sweep: 0.5 }] },
    { id: "g_bridge", callsign: "GUARD 5", mode: "loop", route: [{ x: 1370, y: 1020, wait: 6, look: 0, sweep: 0.9 }] },
    { id: "g_bridge2", callsign: "GUARD 6", mode: "pingpong", route: [{ x: 1700, y: 920, wait: 2.5, look: 0.3, sweep: 0.5 }, { x: 1980, y: 1010, wait: 3, look: 0.6, sweep: 0.5 }] },
    { id: "g_gate_w", callsign: "GUARD 7", mode: "loop", route: [{ x: 2490, y: 1425, wait: 6, look: P / 2, sweep: 0.9 }] },
    { id: "g_gate_e", callsign: "GUARD 8", mode: "loop", route: [{ x: 2630, y: 1425, wait: 6, look: P / 2 - 0.3, sweep: 0.8 }] },
    { id: "g_yard", callsign: "GUARD 9", mode: "loop", route: [{ x: 2300, y: 1170, wait: 2, look: 0, sweep: 0.6 }, { x: 2580, y: 1170, wait: 2.5, look: P / 2, sweep: 0.6 }, { x: 2580, y: 1340, wait: 2, look: P, sweep: 0.6 }, { x: 2330, y: 1340, wait: 3, look: -P / 2, sweep: 0.6 }] },
    { id: "g_barracks", callsign: "GUARD 10", mode: "pingpong", route: [{ x: 2330, y: 890, wait: 4, look: 0, sweep: 0.7 }, { x: 2520, y: 870, wait: 4, look: P, sweep: 0.7 }] },
    { id: "g_hq_door", callsign: "GUARD 11", mode: "loop", route: [{ x: 2705, y: 1150, wait: 5, look: 0, sweep: 0.6 }] },
    { id: "g_hq_in", callsign: "GUARD 12", mode: "pingpong", route: [{ x: 2800, y: 1190, wait: 4, look: 0, sweep: 0.7 }, { x: 2960, y: 1080, wait: 4, look: P / 2, sweep: 0.7 }] },
    { id: "g_fence", callsign: "GUARD 13", mode: "pingpong", route: [{ x: 2070, y: 800, wait: 3, look: P / 2, sweep: 0.5 }, { x: 2070, y: 1380, wait: 3, look: -P / 2, sweep: 0.5 }] },
    { id: "g_ridge", callsign: "GUARD 14", mode: "pingpong", route: [{ x: 2660, y: 600, wait: 3, look: -0.8, sweep: 0.6 }, { x: 2920, y: 430, wait: 4, look: -P / 2, sweep: 0.6 }] },
    { id: "g_mess", callsign: "GUARD 15", mode: "loop", route: [{ x: 2760, y: 860, wait: 8, look: P, sweep: 1 }] },
  ],
};
