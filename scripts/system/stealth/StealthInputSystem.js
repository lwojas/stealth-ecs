import { System } from "../System.js";
import { now, svc, isAlive, getControlled } from "../utils/stealth/world.js";
import { angleTo } from "../utils/stealth/geometry.js";
import { weapons } from "../../data/stealth/Weapons.js";
import { reconcile, slotAtOffset } from "../utils/stealth/loadout.js";
import { startReload } from "./FirearmSystem.js";

// Keyboard + mouse control for the entity tagged InputComponent. This system only writes intent onto components
// (MoveComponent, StanceComponent, AimComponent, ThrowKitComponent, ...); StanceSystem, FirearmSystem, ThrowSystem
// and the rest decide what actually happens.
//
//   WASD move · hold SHIFT creep · hold C crawl · hold SPACE hide (while still)
//   mouse aim · LMB fire · hold G aim a throw, release to throw · T change throwable
//   Q bullet-time precision aim · E interact (hold) · R reload · X fit/remove suppressor
//   TAB (hold) weapon wheel, aim at a slice and release · mouse wheel cycles weapons · F2 debug overlay
export class StealthInputSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, [
      "InputComponent",
      "MoveComponent",
      "AimComponent",
      "WeaponHolderComponent",
      "InteractorComponent",
      "PrecisionComponent",
      "StanceComponent",
      "ThrowKitComponent",
    ]);
    const K = Phaser.KeyCode;
    this.keys = game.input.keyboard.addKeys({
      up: K.W,
      down: K.S,
      left: K.A,
      right: K.D,
      upA: K.UP,
      downA: K.DOWN,
      leftA: K.LEFT,
      rightA: K.RIGHT,
      creep: K.SHIFT,
      crawl: K.C,
      hide: K.SPACEBAR,
      throwKey: K.G,
      cycleThrow: K.T,
      interact: K.E,
      reload: K.R,
      precision: K.Q,
      suppressor: K.X,
      debug: K.F2,
      wheel: K.TAB,
    });
    game.input.keyboard.addKeyCapture([K.TAB, K.SPACEBAR]); // the browser would move focus or scroll
    game.input.mouse.capture = true;
    // Overwritten, not stacked, so a level restart leaves no stale handler
    game.input.mouse.mouseWheelCallback = (event) => {
      this.scroll += Math.sign(event.deltaY || -game.input.mouse.wheelDelta || 0);
    };
    this.scroll = 0;
    game.canvas.oncontextmenu = (e) => e.preventDefault();
    this.prev = {};
  }

  // Edge detection by polling, so restarting the level never leaves stale signal handlers on the shared Phaser keys
  edge(name) {
    const down = this.keys[name].isDown;
    const pressed = down && !this.prev[name];
    this.prev[name] = down;
    return pressed;
  }

  released(name) {
    const down = this.keys[name].isDown;
    const was = this.prevDown?.[name] ?? false;
    this.prevDown ??= {};
    this.prevDown[name] = down;
    return was && !down;
  }

  update() {
    const t = now();
    if (this.edge("debug")) svc("Debug").enabled = !svc("Debug").enabled;
    const k = this.keys;
    const pressed = { precision: this.edge("precision"), reload: this.edge("reload"), suppressor: this.edge("suppressor"), cycle: this.edge("cycleThrow") };
    const throwReleased = this.released("throwKey");
    for (const e of this.entities) {
      const move = e.getComponent("MoveComponent");
      const aim = e.getComponent("AimComponent");
      const holder = e.getComponent("WeaponHolderComponent");
      const interactor = e.getComponent("InteractorComponent");
      const precision = e.getComponent("PrecisionComponent");
      const stance = e.getComponent("StanceComponent");
      const kit = e.getComponent("ThrowKitComponent");
      const loadout = e.getComponent("LoadoutComponent");
      const pos = e.getComponent("Position");
      const pointer = game.input.activePointer;

      if (!isAlive(e)) {
        move.intentX = move.intentY = 0;
        aim.wantsFire = false;
        kit.aiming = false;
        stance.wantCreep = stance.wantCrawl = stance.wantHide = false;
        this.closeWheel(e);
        holder.raised = false;
        continue;
      }

      const left = k.left.isDown || k.leftA.isDown;
      const right = k.right.isDown || k.rightA.isDown;
      const up = k.up.isDown || k.upA.isDown;
      const down = k.down.isDown || k.downA.isDown;
      move.intentX = (right ? 1 : 0) - (left ? 1 : 0);
      move.intentY = (down ? 1 : 0) - (up ? 1 : 0);
      stance.wantCreep = k.creep.isDown;
      stance.wantCrawl = k.crawl.isDown;
      stance.wantHide = k.hide.isDown;

      // Aim at the mouse (world coordinates), and always face the aim point
      aim.angle = angleTo(pos.x, pos.y, pointer.worldX, pointer.worldY);
      move.facing = aim.angle;
      move.desiredFacing = aim.angle;
      move.lockFacing = true;

      // Throwing: hold to aim (the HUD draws the arc), release to throw
      if (pressed.cycle) kit.index = (kit.index + 1) % kit.items.length;
      kit.aiming = k.throwKey.isDown;
      kit.aimX = pointer.worldX;
      kit.aimY = pointer.worldY;
      if (throwReleased) kit.wantsThrow = true;

      const wheel = this.wheel(e, pointer);
      const lmb = pointer.leftButton.isDown;
      const def = weapons[holder.weaponId];
      holder.raised = !!def && !def.nonlethal && (lmb || t < holder.raisedUntil || precision.active);
      aim.wantsFire = lmb && !!def && !wheel && !kit.aiming;
      if (aim.wantsFire && def && !def.nonlethal) holder.raisedUntil = t + 1.2;

      if (pressed.reload && def) startReload(holder);
      if (pressed.suppressor) loadout.wantsToggleSuppressor = true;
      interactor.holding = k.interact.isDown;
      if (pressed.precision) {
        if (precision.active) precision.active = false;
        else if (precision.energy > 0.15) precision.active = true;
      }
    }
  }

  // Weapon wheel: hold Tab, point at a slice and release to switch. The mouse wheel steps through the slots.
  wheel(e, pointer) {
    const loadout = reconcile(e);
    if (!loadout) return false;
    const open = this.keys.wheel.isDown;
    const n = loadout.slots.length;
    if (open) {
      loadout.wheelHover = slotAtOffset(n, pointer.x - game.width / 2, pointer.y - game.height / 2) ?? loadout.active;
    } else if (loadout.wheelOpen && loadout.wheelHover !== null) {
      loadout.wantsSlot = loadout.wheelHover;
    }
    if (!open && this.scroll) loadout.wantsSlot = (loadout.active + Math.sign(this.scroll) + n) % n;
    this.scroll = 0;
    loadout.wheelOpen = open;
    if (!open) loadout.wheelHover = null;
    return open;
  }

  closeWheel(e) {
    const loadout = e.getComponent("LoadoutComponent");
    if (!loadout) return;
    loadout.wheelOpen = false;
    loadout.wheelHover = null;
    this.scroll = 0;
  }
}
void getControlled;
