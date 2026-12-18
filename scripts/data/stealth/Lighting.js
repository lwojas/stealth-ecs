// Light tuning. A light is an entity with LightSourceComponent; gameplay reads the Illumination grid
// (utils/stealth/illumination.js) and the screen shows the same numbers (LightLevelFxSystem, LightFxSystem).
// Level 0 is dark, 1 is fully lit. A light adds intensity * (1 - d / radius) ** falloff to the cells it reaches.
export const lighting = {
  // The base level before any lamp: open ground at dusk, under canopy, inside a building
  ambient: { outdoor: 0.66, canopy: 0.3, indoor: 0.38, deepJungle: 0.4 },

  floodlight: { radius: 230, intensity: 0.8, falloff: 0.9, color: "255,236,190", pool: { radius: 210, alpha: 0.32 } },
  lamp: { radius: 130, intensity: 0.65, falloff: 1.0, color: "255,210,140", pool: { radius: 120, alpha: 0.26 } },
  campfire: { radius: 150, intensity: 0.7, falloff: 1.1, color: "255,160,80", pool: { radius: 140, alpha: 0.3 } },

  // The darkness overlay: alpha = (1 - level) * strength, tinted cool so shade reads as shade
  overlay: { strength: 0.62, color: "10,22,26" },

  fade: 12,
};
