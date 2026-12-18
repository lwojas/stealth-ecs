import { outpost } from "./maps/Outpost.js";

// Mission definitions and narrative speakers: pure data. The mission manager runs them; nothing here knows
// about the codec or any one character, so a later mission is more entries here and nothing else.
//
// A mission: { id, title, description, type, category: "main" | "side", giver, objectives, onStart, onComplete }
// An objective: { id, type, target?, current?, text?, optional?, targetId?, marker? }
//   type      "reach" completes inside the marker's radius; "interact" completes when something reports it
//             (the intel terminal does, through interactions.js); any other type is completed by whatever reports it
//   marker    { x, y, radius } shown by the HUD as a guide
// Scripts (onStart / onComplete) are lists of steps run in order by MissionSystem:
//   { message: {...} }  { card: {...} }  { delay: seconds }  { start: missionId }  { call: (missions) => {} }

export const speakers = {
  command: { name: "COMMAND", color: "#7ed99a" },
  support: { name: "SUPPORT", color: "#8fd3ff" },
};

export const missionDefs = {
  infiltrate: {
    id: "infiltrate",
    title: "Operation Canopy",
    description: "Get into the facility.",
    type: "infiltration",
    category: "main",
    giver: "command",
    objectives: [
      {
        id: "reach_perimeter",
        type: "reach",
        targetId: "perimeter",
        text: "Reach the outpost perimeter",
        marker: { type: "location", x: outpost.perimeterMarker.x, y: outpost.perimeterMarker.y, radius: outpost.perimeterMarker.r },
      },
    ],
    onStart: [
      {
        card: {
          speaker: "command",
          title: "OPERATION CANOPY",
          text: "A hostile outpost holds the data we need.\nNo alarms. No bodies you can't hide.\n\nWalk and they hear you. Creep and they don't.\nStay in the green.",
          dismiss: "button",
        },
      },
      { message: { speaker: "command", text: "Get into the facility. Locate the target.", duration: 4200 }, wait: false },
      { message: { speaker: "support", text: "Guards only see what's in front of them. Keep to the foliage — and throw something if you need them looking the other way.", duration: 6500 }, wait: false },
    ],
    onComplete: [
      { message: { speaker: "command", text: "You're at the fence. The data terminal is in the command bunker, east side of the yard.", duration: 5200 }, wait: false },
      { start: "locate_target" },
    ],
  },

  locate_target: {
    id: "locate_target",
    title: "Locate the Target",
    description: "Copy the data from the command bunker.",
    type: "infiltration",
    category: "main",
    giver: "command",
    objectives: [
      {
        id: "copy_data",
        type: "interact",
        targetId: "terminal",
        text: "Copy the data from the intel terminal",
        marker: { type: "location", x: outpost.terminal.x, y: outpost.terminal.y, radius: 40 },
      },
    ],
    onComplete: [
      { message: { speaker: "command", text: "Data received. Get out. The LZ is on the ridge, north of the compound.", duration: 5200 }, wait: false },
      { start: "extract" },
    ],
  },

  extract: {
    id: "extract",
    title: "Extraction",
    description: "Reach the landing zone.",
    type: "infiltration",
    category: "main",
    giver: "command",
    objectives: [
      {
        id: "reach_lz",
        type: "reach",
        targetId: "lz",
        text: "Reach the landing zone",
        marker: { type: "location", x: outpost.extraction.x, y: outpost.extraction.y, radius: outpost.extraction.r },
      },
    ],
    onComplete: [
      {
        card: {
          speaker: "command",
          title: "MISSION COMPLETE",
          text: "The data is out.\n\nAnother outpost goes quiet.",
          dismiss: "button",
        },
      },
    ],
  },
};
