import { pickups } from "../../../data/stealth/Weapons.js";
import { weapons } from "../../../data/stealth/Weapons.js";
import { getMissions } from "./missions.js";
import { despawn, log } from "./world.js";
import { addAmmo, grantWeapon } from "./loadout.js";

// What the interact key does, by the name an InteractableComponent carries. A handler gets (actor, target entity).
export const interactionActions = {
  // Weapons, attachments and ammo lying in the world. Taking one is instant and quiet.
  pickup(actor, target) {
    const def = pickups[target.getComponent("PickupItemComponent").pickup];
    const loadout = actor.getComponent("LoadoutComponent");
    if (!def) return;
    if (def.kind === "weapon") {
      grantWeapon(actor, def.weaponId, def.ammo);
      log(`Picked up ${def.label}`, "good");
    } else if (def.kind === "attachment") {
      loadout.attachments[def.attachment] = true;
      log(`Picked up ${def.label} — [X] to fit or remove`, "good");
    } else if (def.kind === "ammo") {
      addAmmo(actor, def.weaponId, def.amount);
      log(`Picked up ${def.label}`, "good");
    }
    despawn(target);
  },

  // The intel terminal: completes an `interact` objective naming it
  use_terminal(actor, target) {
    getMissions().report({ type: "interact", targetId: target.id });
    target.getComponent("InteractableComponent").enabled = false;
    log("Data copied", "good");
  },
};

// A reason the interaction cannot happen right now, or null
export const interactionGuards = {
  pickup(actor, target) {
    const def = pickups[target.getComponent("PickupItemComponent").pickup];
    const loadout = actor.getComponent("LoadoutComponent");
    if (def?.kind === "attachment" && loadout.attachments[def.attachment]) return "ALREADY CARRYING";
    if (def?.kind === "ammo" && !loadout.slots.some((s) => s.weaponId === def.weaponId)) return "NO WEAPON FOR THIS";
    void weapons;
    return null;
  },
};
