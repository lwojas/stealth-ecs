// The visual baseline. Every procedural sprite and map tile is painted from these tokens.
// Rules of the style: ink outline on everything, three tones per surface (lit, base, shade), people shaded
// symmetrically (they rotate), and a muted jungle palette where colour is saved for things that matter:
// guard state markers, lights, pickups and the objective.
export const palette = {
  ink: "#05070a",
  wall: "#2a2d2a",
  wallLight: "#4a4e48",
  amber: "#f2a33a",
  alert: "#ff5a4a",
  caution: "#f2c14a",
  calm: "#7ed99a",
};

export const style = {
  outline: 1.4,
  light: { x: -0.6, y: -0.8 },
  ambientDim: 0.0, // the world's darkness is the light grid's job (LightLevelFxSystem), not baked into sprites
  shadow: { dx: 2, dy: 3, alpha: 0.38 },
  tone: { lit: 0.16, shade: -0.28, deep: -0.45 },
  facade: { height: 28, inset: 4, block: 20, tall: { height: 40, block: 40 } },
};

// Clothing per role. `legs` are trousers, `shoe` the footwear, `hat` an optional helmet and `accent` a vest panel.
export const roleColors = {
  player: { body: "#3a4a38", trim: "#56694f", legs: "#2c3829", shoe: "#14180f", skin: "#d2a984", hair: "#17120e" },
  soldier: { body: "#5a5a3c", trim: "#7a7a52", legs: "#3e3e2a", shoe: "#15140e", skin: "#d2a984", hair: "#101216", hat: "#4a4c34", accent: "#8a3a2e" },
  officer: { body: "#6a4a3a", trim: "#8a6a52", legs: "#3e3226", shoe: "#15110c", skin: "#c99a74", hair: "#141010", hat: "#52382a", accent: "#d6b24a" },
};

// Walk cycle: pixels travelled per animation frame, and the frame order
// (0 = both feet together, 1 = left foot forward, 2 = right foot forward)
export const walk = { stride: 9, cycle: [1, 0, 2, 0] };

// Muzzle tracers and impacts (FxSystem)
export const tracer = { lethal: 0xffe9a8, tranq: 0x7fe3a8, life: 0.09 };
