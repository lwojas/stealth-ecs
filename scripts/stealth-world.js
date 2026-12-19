import { ServiceLocator } from "./services/ServiceLocator.js";
import { EventBus } from "./services/EventBus.js";
import { EntityManager } from "./services/EntityManager.js";
import { PrefabFactory } from "./services/PrefabFactory.js";
import { stealthDefaults, stripSprites } from "./data/stealth/Prefabs.js";
import { GameEvents } from "./data/stealth/GameEvents.js";
import { missionDefs } from "./data/stealth/Missions.js";
import { outpost } from "./data/stealth/maps/Outpost.js";
import { runConfig } from "./data/stealth/RunConfig.js";
import { seedRandom } from "./system/utils/stealth/rng.js";
import { buildWorld, spawnEntities } from "./system/utils/stealth/mapBuilder.js";
import { paintCanopy, paintGround } from "./system/utils/stealth/mapArt.js";
import { generateTextures } from "./system/utils/stealth/textures.js";
import { MissionManager } from "./system/utils/stealth/missions.js";
import { endRun } from "./system/utils/stealth/combat.js";
import { spriteLayers } from "./system/utils/spriteLayers.js";
import { LightingSystem } from "./system/stealth/LightingSystem.js";
import { SoundSystem } from "./system/stealth/SoundSystem.js";
import { StanceSystem } from "./system/stealth/StanceSystem.js";
import { ExposureSystem } from "./system/stealth/ExposureSystem.js";
import { GuardSightSystem } from "./system/stealth/GuardSightSystem.js";
import { GuardHearingSystem } from "./system/stealth/GuardHearingSystem.js";
import { AlertSystem } from "./system/stealth/AlertSystem.js";
import { CommunicationSystem } from "./system/stealth/CommunicationSystem.js";
import { PatrolSystem } from "./system/stealth/PatrolSystem.js";
import { InvestigationSystem } from "./system/stealth/InvestigationSystem.js";
import { GuardCombatSystem } from "./system/stealth/GuardCombatSystem.js";
import { PathFollowSystem } from "./system/stealth/PathFollowSystem.js";
import { ThrowSystem } from "./system/stealth/ThrowSystem.js";
import { ThrownSystem } from "./system/stealth/ThrownSystem.js";
import { FirearmSystem } from "./system/stealth/FirearmSystem.js";
import { MovementSystem } from "./system/stealth/MovementSystem.js";
import { UnconsciousSystem } from "./system/stealth/UnconsciousSystem.js";
import { LoadoutSystem } from "./system/stealth/LoadoutSystem.js";
import { InteractionSystem } from "./system/stealth/InteractionSystem.js";
import { MissionSystem } from "./system/stealth/MissionSystem.js";
import { NarrativeSystem } from "./system/stealth/NarrativeSystem.js";
import { RunSystem } from "./system/stealth/RunSystem.js";
import { ActorSpriteSystem } from "./system/stealth/ActorSpriteSystem.js";
import { StealthInputSystem } from "./system/stealth/StealthInputSystem.js";
import { PrecisionSystem } from "./system/stealth/PrecisionSystem.js";
import { CamoRenderSystem } from "./system/stealth/CamoRenderSystem.js";
import { LightFxSystem } from "./system/stealth/LightFxSystem.js";
import { LightLevelFxSystem } from "./system/stealth/LightLevelFxSystem.js";
import { AlertFxSystem } from "./system/stealth/AlertFxSystem.js";
import { ThrowFxSystem } from "./system/stealth/ThrowFxSystem.js";
import { FxSystem } from "./system/stealth/FxSystem.js";
import { MistFxSystem } from "./system/stealth/MistFxSystem.js";
import { HudSystem } from "./system/stealth/HudSystem.js";
import { NarrativeView } from "./system/stealth/NarrativeView.js";
import { DebugOverlaySystem } from "./system/stealth/DebugOverlaySystem.js";

// Builds the whole simulation: services, the map, entities and systems. With { headless: true } nothing touches
// Phaser, so tests can run the full see -> suspect -> investigate -> search loop in Node. The presentation systems
// (input, HUD, fx) only touch Phaser when constructed.
export function createStealthWorld({ headless = false, seed = runConfig.seed, map = outpost } = {}) {
  seedRandom(seed);
  new EventBus("game");
  const entityManager = new EntityManager();
  const clock = { now: 0, dt: 0, realDt: 0, scale: 1, headless };
  const reg = (name, value) => ServiceLocator.register("game", name, value);
  reg("Clock", clock);
  reg("Debug", { enabled: false });
  const missions = new MissionManager(missionDefs);
  reg("Missions", missions);
  const built = buildWorld(map);
  reg("NavGrid", built.nav);
  reg("Terrain", built.terrain);
  reg("Prefabs", new PrefabFactory(entityManager, headless ? stripSprites(stealthDefaults) : stealthDefaults, { entities: [] }));

  if (!headless) {
    generateTextures(game.width, game.height);
    game.cache.addImage("world_ground", "", paintGround(map, built));
    game.cache.addImage("world_canopy", "", paintCanopy(map, built));
    spriteLayers.bg0.add(game.add.sprite(0, 0, "world_ground"));
  }

  const { player } = spawnEntities(map);

  const systems = {
    loadout: new LoadoutSystem(),
    lighting: new LightingSystem(built.lightBase),
    sounds: new SoundSystem(),
    stance: new StanceSystem(),
    exposure: new ExposureSystem(),
    throwing: new ThrowSystem(),
    sight: new GuardSightSystem(),
    hearing: new GuardHearingSystem(),
    alert: new AlertSystem(),
    comms: new CommunicationSystem(),
    patrol: new PatrolSystem(),
    investigation: new InvestigationSystem(),
    guardCombat: new GuardCombatSystem(),
    pathFollow: new PathFollowSystem(),
    thrown: new ThrownSystem(),
    firearm: new FirearmSystem(),
    movement: new MovementSystem(),
    unconscious: new UnconsciousSystem(),
    interaction: new InteractionSystem(),
    run: new RunSystem(),
    mission: new MissionSystem(missions),
    narrative: new NarrativeSystem(),
    actorSprite: new ActorSpriteSystem(),
  };

  if (!headless) {
    systems.input = new StealthInputSystem();
    systems.precision = new PrecisionSystem();
    systems.lightFx = new LightFxSystem();
    systems.lightLevelFx = new LightLevelFxSystem(map.width, map.height);
    systems.camo = new CamoRenderSystem();
    systems.alertFx = new AlertFxSystem();
    systems.throwFx = new ThrowFxSystem();
    systems.fx = new FxSystem();
    systems.mistFx = new MistFxSystem();
    systems.hud = new HudSystem();
    systems.narrativeView = new NarrativeView(systems.narrative);
    systems.debug = new DebugOverlaySystem();

    // Foliage and the screen vignette are drawn over everything that stands on the ground
    spriteLayers.fg4.add(game.add.sprite(0, 0, "world_canopy"));
    const vignette = game.add.sprite(0, 0, "vignette");
    vignette.fixedToCamera = true;
    spriteLayers.lighting.add(vignette);
  }

  const run = () => entityManager.getEntityById("run").getComponent("RunStateComponent");
  ServiceLocator.resolve("game", "EventSystem").on(GameEvents.MISSION_COMPLETED, ({ id }) => {
    if (id === "extract") endRun("won", "THE DATA IS OUT");
  });
  missions.start("infiltrate");

  // One simulation tick. System order is execution order.
  function step(realDt) {
    clock.realDt = realDt;
    // A deliberate progression pause (a briefing card) stops the simulation clock
    const paused = missions.paused;
    clock.dt = paused ? 0 : realDt * clock.scale;
    clock.now += clock.dt;
    const dt = clock.dt;
    const s = systems;
    if (run().status === "playing") {
      s.mission.update(realDt);
      s.narrative.update(realDt);
    }
    if (run().status === "playing" && !paused) {
      s.input?.update();
      s.precision?.update(realDt);
      s.loadout.update();
      s.lighting.update();
      s.stance.update(dt);
      s.exposure.update(dt);
      s.throwing.update();
      s.sounds.update(); // collects what was made last tick; guards hear it this tick
      s.sight.update(dt);
      s.hearing.update();
      s.alert.update(dt);
      s.comms.update();
      s.patrol.update();
      s.investigation.update();
      s.guardCombat.update();
      s.pathFollow.update();
      s.thrown.update(dt);
      s.firearm.update(dt);
      s.movement.update(dt);
      s.unconscious.update();
      s.interaction.update(dt);
      s.run.update(dt, realDt);
    } else if (paused) {
      s.input?.update(); // keys still need polling so edges are not lost behind a card
    }
    s.actorSprite.update();
    s.lightFx?.update(dt);
    s.lightLevelFx?.update(realDt);
    s.camo?.update();
    s.alertFx?.update();
    s.throwFx?.update();
    s.fx?.update();
    s.mistFx?.update(realDt);
    s.hud?.update();
    s.narrativeView?.update();
    s.debug?.update();
  }

  return { entityManager, systems, clock, player, missions, step, layout: map, nav: built.nav, terrain: built.terrain, built, run };
}
