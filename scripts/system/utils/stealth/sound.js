import { GameEvents } from "../../../data/stealth/GameEvents.js";
import { emit } from "./world.js";

// Anything that makes a sound the simulation can hear goes through here. `loudness` is the radius in px the
// sound carries before walls muffle it; `kind` is a key of data/stealth/Stealth.js `sounds`. Guards learn that
// they heard something and roughly where; never what caused it.
export function makeSound(x, y, loudness, kind, sourceId = null) {
  if (loudness <= 0) return;
  emit(GameEvents.NOISE, { x, y, loudness, kind, sourceId });
}
