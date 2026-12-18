# CANOPY

A top-down jungle stealth prototype (an original tribute to classic infiltration games) on a small 2D ECS engine
(Phaser CE 2 + plain ES modules). It started from the Heist engine; all Heist gameplay was removed.

```
npm install
npm start      # serves the game (ES modules need http)
npm test       # node --test: engine tests + headless stealth simulation
```

## Controls
WASD move · hold SHIFT creep · hold C crawl · hold SPACE hide (while still) · mouse aim · LMB tranq/fire ·
hold G aim a throw, release to throw · T change throwable · Q bullet-time precision · E interact (hold) ·
R reload · X fit/remove suppressor · TAB weapon wheel · F2 debug overlay · R restart after the mission ends.

## The mission
Reach the outpost, copy the data from the intel terminal in the command bunker, reach the landing zone.
A pistol (supply wreck), suppressor (shack), rifle (checkpoint hut) and shotgun (barracks) are lying around.
Three ways into the compound: lit main gate, cut in the west fence, rear gate from the ridge.

## How stealth works (all numbers in `scripts/data/stealth/Stealth.js`)
- **Exposure** (player): stance x motion x terrain camouflage x light x hide, built by `ExposureSystem`.
- **Sight** (guards): directional cone + weaker periphery + close range, line of sight, foliage; strength builds
  suspicion (`GuardSightSystem`, pure maths in `utils/stealth/detection.js`). Exposure shortens how far you are seen.
- **Hearing**: every sound is a radius muffled by walls; guards learn *that* and roughly *where*, never *what*
  (`SoundSystem`, `GuardHearingSystem`). Thrown objects make a deliberate sound only on landing.
- **State machine** (`AlertSystem`, the only writer of state):
  patrol > suspicious > investigate > confirmed > alert > search > recover > patrol.
  Lost sight means going to the last *seen* position then searching around it. Guards radio what they last saw, blurred, after a delay.
- Movers: `PatrolSystem`, `InvestigationSystem`; fire control: `GuardCombatSystem`. Guards shoot only what they see.

## Layout
```
scripts/stealth-world.js     builds services, map, entities, systems; step() is the tick order
scripts/level-stealth.js     Phaser state wrapping the world
scripts/data/stealth/        tuning and data: Stealth, Terrain, Weapons, Lighting, Missions, Prefabs, maps/Outpost
scripts/components/stealth/  data-only components
scripts/system/stealth/      systems (logic is Phaser-free; presentation systems only run when not headless)
scripts/system/utils/stealth/ pure helpers: detection, terrain, nav, illumination, map builder and art
test/                        headless simulation tests
```
Add a component: class in `components/stealth`, register in `services/ComponentClasses.js` (key = class name).
Add a system: construct it in `stealth-world.js` and call it from `step()`; order is execution order.
Use `rng.js`, never `Math.random()`, so tests replay.
