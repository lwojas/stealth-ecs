import { stealth } from "../../../data/stealth/Stealth.js";

// Words for why a guard noticed something, so the player can learn from it. These read the same terms the
// detection model used (ExposureComponent) rather than inventing a story.

export function sightReason(zone, ex) {
  if (zone === "close") return "TOO CLOSE";
  const parts = [];
  if (ex.stance >= 0.99 && ex.motion >= 0.99) parts.push("WALKING");
  else if (ex.motion >= 0.99) parts.push("MOVING");
  if (ex.terrain > 0.78) parts.push("EXPOSED GROUND");
  if (ex.light > 0.82) parts.push("WELL LIT");
  if (!parts.length) parts.push("IN VIEW");
  return parts.join(" · ");
}

export function soundReason(kind) {
  const label = stealth.sounds[kind]?.label ?? "NOISE";
  return `HEARD ${label}`;
}
