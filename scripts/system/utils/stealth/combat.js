import { GameEvents } from "../../../data/stealth/GameEvents.js";
import { bodyRegions } from "../../../data/stealth/Weapons.js";
import { now, emit, entityManager } from "./world.js";
import { stopMoving } from "./pathing.js";

// Damage and death. A body that is dead stays in the world as a corpse (BodyComponent.dead); anything
// iterating actors must check isAlive().

export function applyDamage(target, shooter, region, damage) {
  const health = target.getComponent("HealthComponent");
  const body = target.getComponent("BodyComponent");
  if (!health || !body || body.dead) return false;
  const amount = damage * (bodyRegions[region]?.damage ?? 1);
  health.health -= amount;
  body.lastDamagedAt = now();
  emit(GameEvents.HIT, { targetId: target.id, shooterId: shooter?.id ?? null, region, damage: amount });
  if (health.health <= 0) kill(target, shooter);
  return true;
}

export function kill(target, shooter) {
  const body = target.getComponent("BodyComponent");
  if (!body || body.dead) return;
  body.dead = true;
  body.incapacitated = true;
  body.unconscious = null;
  body.killedById = shooter?.id ?? null;
  const move = target.getComponent("MoveComponent");
  if (move) move.vx = move.vy = move.intentX = move.intentY = 0;
  stopMoving(target);
  const holder = target.getComponent("WeaponHolderComponent");
  if (holder) holder.raised = false;
  emit(GameEvents.KILLED, { targetId: target.id, shooterId: shooter?.id ?? null });
  if (target.hasComponent("PlayerComponent")) endRun("dead", "YOU WERE KILLED");
}

export function endRun(status, reason) {
  const run = entityManager().getEntityById("run")?.getComponent("RunStateComponent");
  if (!run || run.status !== "playing") return;
  run.status = status;
  run.reason = reason;
  emit(GameEvents.GAME_OVER, { reason });
}
