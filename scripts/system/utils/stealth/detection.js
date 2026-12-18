import { stealth } from "../../../data/stealth/Stealth.js";
import { angleDiff, angleTo, clamp, dist } from "./geometry.js";
import { nav, svc } from "./world.js";

// The visual half of the detection model, as pure functions of positions, a facing and an exposure.
// No state and no ECS reads beyond the guard's own eyes, so tests and the debug overlay ask the same question.

// What a guard's eyes can do right now. `alerted` guards see further and wider (they know something is wrong).
export function eyesOf(guard, alerted = false) {
  const cfg = stealth.sight;
  const sight = guard.getComponent("SightComponent");
  const range = (sight.range ?? cfg.range) * (alerted ? cfg.alertRangeBonus : 1);
  const fov = (sight.fov ?? cfg.fov) * (alerted ? cfg.alertFovBonus : 1);
  return { range, fov: Math.min(fov, Math.PI * 1.1), peripheralFov: Math.min(cfg.peripheralFov * (alerted ? cfg.alertFovBonus : 1), Math.PI * 1.45) };
}

// How well this observer sees a point, 0..1. Zero outside the cone and range, and behind walls.
//   exposure   how visible the thing is (ExposureComponent.value); shortens the range it can be seen from
//   returns    { strength, d, off, zone: "focus" | "peripheral" | "close" | null, blocked: "wall" | "foliage" | null }
export function seeStrength(x, y, facing, tx, ty, exposure, eyes, { requireLine = true } = {}) {
  const cfg = stealth.sight;
  const d = dist(x, y, tx, ty);
  const off = d > 2 ? Math.abs(angleDiff(facing, angleTo(x, y, tx, ty))) : 0;
  const e = clamp(exposure, stealth.exposureMin, stealth.exposureMax);

  let zone = null;
  let reach = 0;
  let weight = 0;
  if (off <= eyes.fov / 2) {
    zone = "focus";
    reach = eyes.range * e;
    weight = 1;
  } else if (off <= eyes.peripheralFov / 2) {
    // fades from the edge of the focused cone to the edge of the periphery
    const t = (off - eyes.fov / 2) / Math.max(0.001, eyes.peripheralFov / 2 - eyes.fov / 2);
    zone = "peripheral";
    reach = eyes.range * e * (1 + (cfg.peripheralRange - 1) * t);
    weight = 0.75 - 0.5 * t;
  }
  const close = off <= eyes.peripheralFov / 2 && d <= cfg.closeRange;
  let strength = zone && d < reach ? Math.pow(1 - d / reach, 0.9) * weight : 0;
  if (close) {
    // being right in front of someone is noticed whatever the camouflage says, though a good one helps
    const near = cfg.closeStrength * clamp(0.5 + e, 0.5, 1) * (1 - 0.4 * (d / cfg.closeRange));
    if (near > strength) {
      strength = near;
      zone = "close";
    }
  }
  if (strength <= 0) return { strength: 0, d, off, zone: null, blocked: null };
  if (requireLine && !nav().lineClear(x, y, tx, ty)) return { strength: 0, d, off, zone, blocked: "wall" };
  const clarity = svc("Terrain").clarityAlong(x, y, tx, ty, cfg.foliageOpacityPerCell);
  return { strength: strength * clarity, d, off, zone, blocked: clarity < 0.5 ? "foliage" : null };
}

// How well a listener hears a sound at (x, y) of this loudness: 0..1, or 0 when inaudible. Walls muffle it.
export function hearStrength(lx, ly, sx, sy, loudness, sensitivity = 1) {
  const d = dist(lx, ly, sx, sy);
  if (loudness <= 0) return { heard: 0, d, walls: 0 };
  const walls = nav().wallsAlong(lx, ly, sx, sy);
  const effective = loudness * sensitivity * Math.pow(stealth.sounds.wall, walls);
  if (d >= effective) return { heard: 0, d, walls };
  return { heard: 1 - d / effective, d, walls };
}
