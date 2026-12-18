// Event names used on the "game" EventSystem. Systems announce facts; others decide what they mean.
export const GameEvents = {
  // loudness is the propagation radius in world px (before wall muffling). Anything that draws or
  // reasons about how far a sound carries reads it from here.
  NOISE: "G_NOISE", // { x, y, loudness, kind, sourceId }
  SHOT: "G_SHOT_FIRED", // { shooterId, x, y, angle, weaponId, silenced }
  AUDIO: "G_AUDIO", // { sound, x, y, sourceId }: a cue for the audio layer; never heard by the simulation
  HIT: "G_ACTOR_HIT", // { targetId, shooterId, region, damage }
  KILLED: "G_ACTOR_KILLED", // { targetId, shooterId }
  KNOCKED_OUT: "G_ACTOR_KNOCKED_OUT", // { targetId, shooterId, cause }: put to sleep, not hurt
  WOKE: "G_ACTOR_WOKE", // { targetId }
  THROWN: "G_OBJECT_THROWN", // { itemId, from, to, ownerId }
  GUARD_STATE: "G_GUARD_STATE", // { guardId, from, to, cause }: a guard changed alert state
  LOG: "G_LOG", // { text, kind }
  // Mission lifecycle (emitted by the mission manager, observed by HUD / progression)
  MISSION_STARTED: "G_MISSION_STARTED", // { id, category, giver }
  OBJECTIVE_STARTED: "G_OBJECTIVE_STARTED", // { missionId, objectiveId }
  OBJECTIVE_PROGRESS: "G_OBJECTIVE_PROGRESS", // { missionId, objectiveId, current, target }
  OBJECTIVE_COMPLETED: "G_OBJECTIVE_COMPLETED", // { missionId, objectiveId }
  MISSION_COMPLETED: "G_MISSION_COMPLETED", // { id, category, giver }
  MISSION_FAILED: "G_MISSION_FAILED", // { id, category, giver }
  MISSION_CANCELLED: "G_MISSION_CANCELLED", // { id, category, giver }
  // Narrative presentation: requests in, dismissals out. Presentation never touches mission state.
  NARRATIVE_MESSAGE: "G_NARRATIVE_MESSAGE_REQUESTED", // { id, speaker, text, icon, duration, dismiss, queue }
  NARRATIVE_CARD: "G_NARRATIVE_CARD_REQUESTED", // { id, image, title, text, speaker, dismiss, duration }
  NARRATIVE_DISMISSED: "G_NARRATIVE_DISMISSED", // { id, kind: "message" | "card", reason }
  GAME_OVER: "G_GAME_OVER", // { reason }
};
