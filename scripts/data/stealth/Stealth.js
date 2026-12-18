// Every stealth number in one place. Systems read these; nothing here knows about any system.
//
// The detection model, end to end (see utils/stealth/detection.js):
//
//   exposure (player) = stance x motion x terrain camouflage x light x hide      -> ExposureSystem
//   strength (per guard) = range falloff x angle x line of sight x foliage       -> detection.js
//   suspicion += strength x detectRate x dt;  decays when nothing is sensed      -> GuardSightSystem
//   suspicion crosses thresholds -> alert state changes                          -> AlertSystem
//
// A smaller exposure shortens how far a guard can see you (`visibleRange = sight.range * exposure`)
// but never to zero: `closeRange` is the distance at which anyone in front of you notices you anyway.

export const stealth = {
  // ---- player stances. `speed` px/s, `noise` footstep radius px, `exposure` visibility multiplier (1 = fully visible)
  stances: {
    normal: { speed: 112, noise: 190, exposure: 1.0, stepInterval: 0.36, label: "WALK" },
    creep: { speed: 52, noise: 12, exposure: 0.62, stepInterval: 0.6, label: "CREEP" },
    crawl: { speed: 26, noise: 5, exposure: 0.3, stepInterval: 0.8, label: "CRAWL" },
  },
  // standing still is the best camouflage there is; it ramps in over `settle` seconds, and is lost at once on moving
  stationary: { exposure: 0.55, settle: 0.7 },

  // ---- camouflage suit. `match` is how well the suit has taken on the ground under you (0..1)
  camo: {
    effectiveness: 0.8, // how much of the terrain's concealment the suit delivers at full match (0 = suit does nothing)
    adaptStill: 1.4, // match gained per second standing still
    adaptMoving: 0.35, // ... moving normally (creep and crawl scale this by their own exposure)
    changePenalty: 0.45, // match lost the moment the terrain under you changes
    floor: 0.35, // match never starts below this: the suit is always a little better than nothing
  },

  // ---- hide: hold the key while still. Greatly reduces exposure; any movement breaks it.
  hide: { exposure: 0.16, settle: 0.9, breakRate: 3.5, minTerrainCamo: 0.45 },
  // hiding only works where the ground gives some cover: on bare open ground it is just crouching

  // ---- light. exposureFactor = darkFloor + (1 - darkFloor) * lightLevel^lightCurve
  light: { darkFloor: 0.3, curve: 0.8 },

  exposureMin: 0.03,
  exposureMax: 1.25,

  // ---- guard vision (per-guard values on SightComponent override these)
  sight: {
    range: 380, // px at exposure 1
    fov: (100 * Math.PI) / 180, // focused cone, full width
    peripheralFov: (165 * Math.PI) / 180, // wider, weaker cone
    peripheralRange: 0.4, // fraction of the focused range the periphery reaches
    closeRange: 38, // px: inside this (and in front, within the periphery) you are noticed whatever your exposure
    closeStrength: 0.65,
    alertRangeBonus: 1.25, // guards that know something is wrong see further and wider
    alertFovBonus: 1.2,
    detectRate: 1.7, // suspicion per second at strength 1
    confirmStrength: 0.3, // below this a guard is only suspicious of what they see, never certain
    foliageOpacityPerCell: 0.55, // each 20px of dense foliage on the line removes this much of the strength
  },

  // ---- suspicion and state transitions
  suspicion: {
    decayPatrol: 0.22, // per second when nothing is sensed
    decayAlert: 0.1,
    suspicious: 0.28, // PATROL -> SUSPICIOUS
    investigate: 0.62, // SUSPICIOUS -> INVESTIGATE
    confirmed: 1.0, // needs a clear sighting too (sight.confirmStrength)
    max: 1.3,
    calmBelow: 0.1, // SUSPICIOUS -> back to patrol
  },

  // ---- per-state behaviour. times in seconds, speeds in px/s
  states: {
    patrol: { speed: 54 },
    suspicious: { speed: 0, dwell: 2.6, turnRate: 3.2 }, // stands and stares at the stimulus
    investigate: { speed: 78, lookTime: 4.5, lookSweep: 1.1, arriveDist: 22, giveUp: 40 },
    confirmed: { speed: 0, reaction: 0.55 }, // the "!" beat before they act
    alert: { speed: 108, loseSightTime: 3.0, arriveDist: 28, fireRange: 360, fireDelay: 0.8, shootCooldown: 0.9, accuracy: 0.075, damage: 9 },
    search: { speed: 82, duration: 26, points: 5, minRadius: 70, maxRadius: 230, lookTime: 2.6 },
    recover: { speed: 54, pause: 3.0 },
  },
  radio: { delay: 1.4, range: 760, shout: 230, fuzz: 70 }, // a confirmed guard tells the others roughly where

  // ---- hearing. suspicion += heardFraction x weight (x sensitivity). `fuzz` = how wrong the guard is about where it came from.
  sounds: {
    footstep: { weight: 0.34, fuzz: 34, investigates: false, label: "FOOTSTEP" },
    thump: { weight: 1.5, fuzz: 8, investigates: true, label: "THUMP" }, // a thrown object landing: deliberate, localised, near-certain
    gunshot: { weight: 1.7, fuzz: 28, investigates: true, alerts: true, label: "GUNSHOT" },
    suppressed: { weight: 0.55, fuzz: 40, investigates: false, label: "SUPPRESSED" }, // quiet, but not nothing
    scuffle: { weight: 0.9, fuzz: 26, investigates: true, label: "SCUFFLE" },
    splash: { weight: 0.45, fuzz: 30, investigates: false, label: "SPLASH" },
    wall: 0.45, // loudness multiplier per wall crossed
    minHeard: 0.06, // below this fraction the guard heard nothing
    investigateFloor: 0.14, // a sound that investigates always drives suspicion at least to INVESTIGATE when heard at least this well
  },

  // ---- bodies: guards who see someone out cold or dead
  bodies: { noticeRange: 300, suspicion: 0.75, searchRadius: 200, wakeSeconds: [80, 110] },

  // ---- the player
  player: { health: 100, regenDelay: 9, regenPerSecond: 5, radius: 9 },

  // ---- thrown distractions
  throwing: {
    maxRange: 420,
    flightSpeed: 560,
    cooldown: 0.5,
    items: {
      stone: { name: "STONE", noise: 330, kind: "thump", color: "#8c8a82" },
      magazine: { name: "MAGAZINE", noise: 230, kind: "thump", color: "#b9a46a" },
    },
  },

  // ---- guards waking after a tranquilliser; how long a tranq'd guard sleeps is bodies.wakeSeconds
  tranq: { stealthKillNoise: 0 },

  debug: { toggleKey: "F2" },
};
