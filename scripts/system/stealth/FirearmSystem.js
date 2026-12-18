import { System } from "../System.js";
import { GameEvents } from "../../data/stealth/GameEvents.js";
import { weapons, freeAimRegionOdds, SILENCED_NOISE_FACTOR } from "../../data/stealth/Weapons.js";
import { now, nav, emit, entityManager, isAlive, svc, log } from "../utils/stealth/world.js";
import { applyDamage } from "../utils/stealth/combat.js";
import { knockOut } from "../utils/stealth/nonlethal.js";
import { makeSound } from "../utils/stealth/sound.js";
import { pointSegment, dist } from "../utils/stealth/geometry.js";
import { random, pickWeighted } from "../utils/stealth/rng.js";

export function startReload(holder) {
  const def = weapons[holder.weaponId];
  if (!def || def.infinite || holder.reload > 0 || holder.reserve <= 0 || holder.mag >= def.magSize) return;
  holder.reload = def.reload;
}

// One firearm implementation for everyone: the player and the guards drive it through AimComponent.wantsFire +
// WeaponHolderComponent. What a shot does depends only on the weapon's data:
//   nonlethal "dart"  puts the target to sleep, and makes no sound at all
//   a suppressed shot is quiet but not silent; an unsuppressed one carries a long way
//   a hit on a light puts it out, which is a stealth tool of its own
export class FirearmSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["WeaponHolderComponent", "AimComponent", "Position", "ActorComponent"]);
  }

  update(dt) {
    const t = now();
    for (const shooter of this.entities) {
      const holder = shooter.getComponent("WeaponHolderComponent");
      const aim = shooter.getComponent("AimComponent");
      holder.cooldown = Math.max(0, holder.cooldown - dt);
      if (holder.reload > 0) {
        holder.reload -= dt;
        if (holder.reload <= 0) this.finishReload(holder);
      }
      const def = weapons[holder.weaponId];
      // Only the player needs a fresh click per shot; guard fire is paced by cooldown
      const isPlayer = shooter.hasComponent("PlayerComponent");
      const wants = aim.wantsFire && (def?.auto || !isPlayer || !aim.fireHeld);
      aim.fireHeld = aim.wantsFire;
      if (!def || !wants || !isAlive(shooter)) continue;
      if (holder.reload > 0 || holder.cooldown > 0) continue;
      if (!def.infinite && holder.mag <= 0) {
        this.startReload(holder);
        continue;
      }
      this.fire(shooter, holder, aim, def, t);
    }
  }

  startReload(holder) {
    startReload(holder);
  }

  finishReload(holder) {
    const def = weapons[holder.weaponId];
    if (!def) return;
    const take = Math.min(def.magSize - holder.mag, holder.reserve);
    holder.mag += take;
    holder.reserve -= take;
  }

  fire(shooter, holder, aim, def, t) {
    if (!def.infinite) holder.mag--;
    holder.cooldown = def.cooldown;
    if (!def.nonlethal) {
      holder.raised = true;
      holder.raisedUntil = t + 1.6;
    }
    const pos = shooter.getComponent("Position");
    const body = shooter.getComponent("BodyComponent");
    if (body) body.lastCombatAt = t;

    const precision = aim.forcedTargetId ? 0.25 : 1;
    // The muzzle is ahead of the shooter, but never on the far side of a wall they are standing against
    const m = def.muzzle ?? { forward: 14, side: 0 };
    const reachX = pos.x + Math.cos(aim.angle) * m.forward - Math.sin(aim.angle) * m.side;
    const reachY = pos.y + Math.sin(aim.angle) * m.forward + Math.cos(aim.angle) * m.side;
    const muzzleClear = nav().lineClear(pos.x, pos.y, reachX, reachY);
    const muzzleX = muzzleClear ? reachX : pos.x;
    const muzzleY = muzzleClear ? reachY : pos.y;
    for (let i = 0; i < def.pellets; i++) {
      const angle = aim.angle + (random() - 0.5) * 2 * def.spread * aim.spreadMult * precision;
      this.trace(shooter, muzzleX, muzzleY, angle, def, aim, holder);
    }
    const silenced = holder.silenced || !!def.nonlethal;
    emit(GameEvents.SHOT, { shooterId: shooter.id, x: muzzleX, y: muzzleY, angle: aim.angle, weaponId: holder.weaponId, silenced });
    const loudness = def.noise * (holder.silenced ? SILENCED_NOISE_FACTOR : 1);
    // A dart pistol makes no noise at all; a suppressed gun makes a little; a bare one makes a lot
    makeSound(pos.x, pos.y, loudness, def.nonlethal ? "suppressed" : holder.silenced ? "suppressed" : "gunshot", shooter.id);
  }

  // Hitscan: the ray ends at the first wall or body
  trace(shooter, x, y, angle, def, aim, holder) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    if (nav().isBlockedAt(x, y)) {
      const at = shooter.getComponent("Position");
      x = at.x;
      y = at.y;
    }
    const reach = nav().rayHit(x, y, dx, dy, def.range);
    let endX = x + dx * reach;
    let endY = y + dy * reach;
    const shooterIsPlayer = shooter.hasComponent("PlayerComponent");
    let best = null;
    let bestT = Infinity;
    for (const e of entityManager().world) {
      if (e === shooter) continue;
      const hit = e.getComponent("HittableComponent");
      const actor = e.getComponent("ActorComponent");
      if (!hit && !actor) continue;
      if (actor && !isAlive(e)) continue; // a body is not a target
      if (actor && !shooterIsPlayer && actor.faction === "guard") continue; // guards do not shoot each other
      if (hit?.kind === "light" && e.getComponent("LightSourceComponent").destroyed) continue;
      const ep = e.getComponent("Position");
      if (!ep) continue;
      const radius = (hit?.radius ?? actor.radius) + 2;
      const seg = pointSegment(ep.x, ep.y, x, y, endX, endY);
      if (seg.dist <= radius && seg.t < bestT) {
        bestT = seg.t;
        best = e;
      }
    }
    if (best) {
      const at = dist(x, y, endX, endY) * bestT;
      endX = x + dx * at;
      endY = y + dy * at;
      this.applyHit(shooter, best, def, aim, holder);
    }
    emit("G_TRACER", { x1: x, y1: y, x2: endX, y2: endY, hit: !!best, style: def.nonlethal ?? null });
  }

  applyHit(shooter, target, def, aim, holder) {
    const hittable = target.getComponent("HittableComponent");
    if (target.hasComponent("ActorComponent")) {
      let region;
      if (aim.forcedTargetId === target.id && aim.forcedRegion && random() < 0.92) region = aim.forcedRegion;
      else region = pickWeighted(freeAimRegionOdds).region;
      if (def.nonlethal) knockOut(target, shooter, holder.weaponId);
      else applyDamage(target, shooter, region, def.damage);
    } else if (hittable?.kind === "light" && !def.nonlethal) {
      svc("Illumination").destroy(target);
      const p = target.getComponent("Position");
      makeSound(p.x, p.y, holder.silenced ? 70 : 150, "scuffle", shooter.id);
      if (shooter.hasComponent("PlayerComponent")) log("Light shot out", "combat");
    }
  }
}
