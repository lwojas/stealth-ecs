import { GameEvents } from "../../../data/stealth/GameEvents.js";
import { weapons } from "../../../data/stealth/Weapons.js";
import { stealth } from "../../../data/stealth/Stealth.js";
import { now, emit, log, isAlive } from "./world.js";
import { stopMoving } from "./pathing.js";
import { randRange } from "./rng.js";

// Putting someone to sleep and waking them again. `body.incapacitated` is what makes isAlive() false, so
// perception, AI, movement and firing already treat a sleeper as out of it. Nothing here decides what a
// guard does about a sleeping colleague: that is the guards' perception systems finding the body.

export function knockOut(target, shooter, weaponId) {
  const body = target.getComponent("BodyComponent");
  if (!body || body.dead || body.incapacitated || target.hasComponent("PlayerComponent")) return false;
  const t = now();
  const [lo, hi] = weapons[weaponId]?.sleepSeconds ?? stealth.bodies.wakeSeconds;
  body.incapacitated = true;
  body.unconscious = { at: t, until: t + randRange(lo, hi), cause: weaponId, byId: shooter?.id ?? null };
  body.lastDamagedAt = t;
  const move = target.getComponent("MoveComponent");
  if (move) {
    move.vx = move.vy = 0;
    move.intentX = move.intentY = 0;
  }
  stopMoving(target);
  const holder = target.getComponent("WeaponHolderComponent");
  if (holder) holder.raised = false;
  const aim = target.getComponent("AimComponent");
  if (aim) aim.wantsFire = false;
  emit(GameEvents.KNOCKED_OUT, { targetId: target.id, shooterId: shooter?.id ?? null, cause: weaponId });
  if (shooter?.hasComponent("PlayerComponent")) log(`${target.getComponent("ActorComponent")?.name ?? "Guard"} tranquilised`, "good");
  return true;
}

// A sleeper comes round groggy: they go to RECOVER (a short daze) rather than straight to patrol, with no
// memory of what put them down.
export function wake(target) {
  const body = target.getComponent("BodyComponent");
  if (!body?.unconscious || body.dead) return false;
  body.incapacitated = false;
  body.unconscious = null;
  body.recoveringUntil = now() + 3;
  const alert = target.getComponent("AlertComponent");
  if (alert) {
    alert.state = "recover";
    alert.since = now();
    alert.suspicion = 0.2;
    alert.stimulus = null;
    alert.lastKnown = null;
    alert.search = null;
    alert.sees = false;
    alert.cause = "woke up";
  }
  emit(GameEvents.WOKE, { targetId: target.id });
  void isAlive;
  return true;
}
