import { stealth } from "../../../data/stealth/Stealth.js";
import { now } from "./world.js";

// What the perception systems tell a guard. They add to suspicion and offer a stimulus (the best clue about where
// something is); AlertSystem is the only thing that turns that into a state change.

// Add suspicion, capped. Returns the new value.
export function raiseSuspicion(alert, amount) {
  alert.suspicion = Math.min(stealth.suspicion.max, alert.suspicion + amount);
  return alert.suspicion;
}

// Offer a clue. A fresher or stronger one replaces what the guard held; a weaker, older one is ignored.
// Sight (exact) always beats sound (fuzzy) from the same moment.
const rank = { sight: 3, body: 2, sound: 1, radio: 1 };

export function offerStimulus(alert, stimulus) {
  const t = now();
  const s = { t, strength: 0.5, ...stimulus };
  const cur = alert.stimulus;
  const take =
    !cur ||
    t - cur.t > 2.5 ||
    rank[s.kind] > rank[cur.kind] ||
    (rank[s.kind] === rank[cur.kind] && s.strength >= cur.strength * 0.6);
  if (take) alert.stimulus = s;
  return take;
}
