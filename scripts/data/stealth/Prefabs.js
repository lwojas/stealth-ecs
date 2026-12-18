import { stealth } from "./Stealth.js";

// Entity types. Same format as SharedData.js: each type maps component class names to constructor data. The map
// spawner (utils/stealth/mapBuilder.js) layers placement and per-guard routes on top at spawn time.
export const stealthDefaults = {
  player: {
    Position: { x: 0, y: 0 },
    // The sprite exists so the camera has something to follow; the suit is drawn by CamoRenderSystem (alpha 0 here)
    SpriteComponent: { spriteKey: "pawn_player", layer: "fg3" },
    PlayerComponent: "",
    InputComponent: "",
    CameraFollowComponent: "",
    ActorComponent: { role: "player", faction: "player", name: "YOU", radius: stealth.player.radius },
    MoveComponent: { speed: stealth.stances.normal.speed },
    HealthComponent: { health: stealth.player.health },
    BodyComponent: {},
    // The tranquilliser is slot 0 and never runs out
    WeaponHolderComponent: { weaponId: "tranq_pistol", mag: 99, reserve: 0 },
    AimComponent: {},
    LoadoutComponent: { slots: [{ weaponId: "tranq_pistol", mag: 99, reserve: 0 }], active: 0 },
    InteractorComponent: {},
    PrecisionComponent: {},
    StanceComponent: {},
    ExposureComponent: {},
    CamouflageComponent: {},
    ThrowKitComponent: {},
  },

  guard: {
    Position: { x: 0, y: 0 },
    SpriteComponent: { spriteKey: "pawn_soldier", layer: "fg2" },
    ActorComponent: { role: "soldier", faction: "guard", name: "GUARD", radius: 9 },
    GuardComponent: {},
    AlertComponent: {},
    SightComponent: {},
    HearingComponent: {},
    PatrolRouteComponent: {},
    PathFollowComponent: {},
    MoveComponent: { speed: stealth.states.patrol.speed, turnRate: 4 },
    HealthComponent: { health: 60 },
    BodyComponent: {},
    WeaponHolderComponent: { weaponId: "guard_rifle", mag: 99, reserve: 0 },
    AimComponent: { spreadMult: 2.5 },
    LabelComponent: { color: "#f2c14a" },
  },

  thrown: {
    Position: { x: 0, y: 0 },
    ThrownComponent: {},
  },

  pickup: {
    Position: { x: 0, y: 0 },
    SpriteComponent: { spriteKey: "pickup_box", layer: "fg0" },
    PickupItemComponent: {},
    InteractableComponent: { action: "pickup", prompt: "PICK UP", range: 34 },
  },

  light: {
    Position: { x: 0, y: 0 },
    LightSourceComponent: {},
    HittableComponent: { radius: 7, kind: "light" },
  },

  terminal: {
    Position: { x: 0, y: 0 },
    SpriteComponent: { spriteKey: "terminal", layer: "fg0" },
    InteractableComponent: { action: "use_terminal", prompt: "COPY DATA", range: 48, holdTime: 2.5 },
    ObjectiveMarkerComponent: { kind: "target", label: "INTEL TERMINAL" },
  },

  run: { RunStateComponent: {} },
};

// Headless runs (tests, simulations) have no Phaser: sprites are stripped from every prefab
export function stripSprites(defaults) {
  const out = {};
  for (const [type, comps] of Object.entries(defaults)) {
    const { SpriteComponent, ...rest } = comps;
    void SpriteComponent;
    out[type] = rest;
  }
  return out;
}
