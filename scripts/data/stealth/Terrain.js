// Ground kinds. The world is a grid of these (utils/stealth/terrain.js). Everything that cares about the
// ground reads it from here: the camouflage suit, footstep noise, sightlines through foliage, and the art.
//
//   concealment  0..1  how much cover the ground gives someone wearing the suit (see data/Stealth.js camo)
//   opacity      0..1  sight lost per 20px cell of this ground that a line of sight passes through
//   noise        x     multiplier on footstep loudness
//   speed        x     multiplier on walking speed
//   color              what the suit shows when it matches this ground, and the base of the painted tile
export const terrainKinds = {
  grass: { label: "GRASS", concealment: 0.4, opacity: 0, noise: 0.85, speed: 1, color: "#59713a" },
  undergrowth: { label: "UNDERGROWTH", concealment: 0.62, opacity: 0.08, noise: 0.8, speed: 0.92, color: "#3d5a2c" },
  thicket: { label: "THICKET", concealment: 0.82, opacity: 0.55, noise: 0.9, speed: 0.72, color: "#2c4a26" },
  dirt: { label: "DIRT", concealment: 0.18, opacity: 0, noise: 1.15, speed: 1, color: "#8a7352" },
  mud: { label: "MUD", concealment: 0.42, opacity: 0, noise: 0.6, speed: 0.78, color: "#5e4a33" },
  rock: { label: "ROCK", concealment: 0.3, opacity: 0, noise: 1.25, speed: 1, color: "#77766c" },
  gravel: { label: "GRAVEL", concealment: 0.08, opacity: 0, noise: 1.55, speed: 1, color: "#8f8c82" },
  concrete: { label: "CONCRETE", concealment: 0.05, opacity: 0, noise: 1.1, speed: 1, color: "#8c8f8a" },
  planks: { label: "PLANKS", concealment: 0.06, opacity: 0, noise: 1.35, speed: 1, color: "#7a5c3a" },
  water: { label: "WATER", concealment: 0.14, opacity: 0, noise: 1.7, speed: 0.8, color: "#3f6f78", splash: true },
  floor: { label: "FLOOR", concealment: 0.04, opacity: 0, noise: 1.05, speed: 1, color: "#6a6a62" },
};

export const terrainOrder = Object.keys(terrainKinds); // a kind's index is its id in the grid
export const defaultTerrain = "grass";
