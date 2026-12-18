// Weapon definitions, shared by the player and by guards through WeaponHolderComponent.weaponId.
//   noise        loudness (propagation radius px) of one shot; the SHOT also emits `silencedNoise` instead when suppressed
//   nonlethal    "dart": a hit puts the target to sleep instead of hurting it (utils/stealth/nonlethal.js)
//   infinite     never runs dry, never reloads (the prototype's tranquilliser)
//   suppressible a suppressor can be fitted
//   regions      damage multiplier by body region (precision aiming picks the region; free aim picks at random)
export const SILENCED_NOISE_FACTOR = 0.16; // a suppressed shot is quiet, not silent

export const bodyRegions = {
  head: { label: "HEAD", damage: 2.4 },
  torso: { label: "TORSO", damage: 1 },
  hands: { label: "HANDS", damage: 0.55 },
  legs: { label: "LEGS", damage: 0.75 },
};

// Where an unaimed shot lands, by weight
export const freeAimRegionOdds = [
  { region: "torso", weight: 0.62 },
  { region: "legs", weight: 0.16 },
  { region: "hands", weight: 0.1 },
  { region: "head", weight: 0.12 },
];

export const weapons = {
  tranq_pistol: {
    name: "TRANQ PISTOL",
    nonlethal: "dart",
    damage: 0,
    pellets: 1,
    cooldown: 0.5,
    auto: false,
    magSize: 99,
    infinite: true,
    spread: 0.018,
    range: 520,
    noise: 0, // a heavily suppressed dart pistol: no gunshot at all
    sleepSeconds: [80, 110],
    muzzle: { forward: 14, side: 5 },
    reload: 0,
  },
  pistol: {
    name: "PISTOL",
    damage: 34,
    pellets: 1,
    cooldown: 0.28,
    auto: false,
    magSize: 12,
    spread: 0.03,
    range: 560,
    noise: 620,
    reload: 1.1,
    suppressible: true,
  },
  rifle: {
    name: "ASSAULT RIFLE",
    damage: 26,
    pellets: 1,
    cooldown: 0.11,
    auto: true,
    magSize: 30,
    spread: 0.06,
    range: 680,
    noise: 820,
    reload: 1.7,
    suppressible: true,
  },
  shotgun: {
    name: "SHOTGUN",
    damage: 20,
    pellets: 8,
    cooldown: 0.85,
    auto: false,
    magSize: 6,
    spread: 0.13,
    range: 330,
    noise: 760,
    reload: 2,
    suppressible: false,
  },
  // What guards carry
  guard_rifle: {
    name: "GUARD RIFLE",
    damage: 9,
    pellets: 1,
    cooldown: 0.9,
    auto: false,
    magSize: 99,
    infinite: true,
    spread: 0.075,
    range: 520,
    noise: 760,
    reload: 0,
  },
};

// Pickups the map places by id (kind: weapon | attachment | ammo)
export const pickups = {
  pistol: { kind: "weapon", weaponId: "pistol", ammo: 24, label: "PISTOL" },
  rifle: { kind: "weapon", weaponId: "rifle", ammo: 60, label: "ASSAULT RIFLE" },
  shotgun: { kind: "weapon", weaponId: "shotgun", ammo: 18, label: "SHOTGUN" },
  suppressor: { kind: "attachment", attachment: "suppressor", label: "SUPPRESSOR" },
  ammo_pistol: { kind: "ammo", weaponId: "pistol", amount: 12, label: "PISTOL AMMO" },
  ammo_rifle: { kind: "ammo", weaponId: "rifle", amount: 30, label: "RIFLE AMMO" },
};
