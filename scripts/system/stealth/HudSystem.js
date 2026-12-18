import { System } from "../System.js";
import { ServiceLocator } from "../../services/ServiceLocator.js";
import { GameEvents } from "../../data/stealth/GameEvents.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { weapons, pickups } from "../../data/stealth/Weapons.js";
import { terrainKinds } from "../../data/stealth/Terrain.js";
import { spriteLayers } from "../utils/spriteLayers.js";
import { getMissions } from "../utils/stealth/missions.js";
import { markerPosition } from "./MissionSystem.js";
import { getPlayer, entityManager, now, isAlive, svc } from "../utils/stealth/world.js";
import { slotViews } from "../utils/stealth/loadout.js";
import { clamp } from "../utils/stealth/geometry.js";

const FONT = "Menlo, 'IBM Plex Mono', 'SF Mono', Consolas, monospace";
const W = 1280;
const H = 720;
const LOG_COLORS = { info: "#9aa5b1", good: "#7ed99a", alert: "#ff6b6b", witness: "#f2c14a", combat: "#ffb27a" };

// Camera-fixed HUD: sparse monospace readouts. The stealth panel (bottom centre) says what the detection model says about
// you: stance, how visible you are and why, the ground and the light, how loud you are, and what the guards are doing.
// It reads components; it never decides anything.
export class HudSystem extends System {
  constructor() {
    super();
    this.log = [];
    this.gfx = game.add.graphics(0, 0);
    this.gfx.fixedToCamera = true;
    spriteLayers.debug.add(this.gfx);
    this.fixed = [];
    this.missionTitle = this.text(W / 2, 14, "", 11, "#9aa5b1", 0.5, 0);
    this.objectiveText = this.text(W / 2, 30, "", 18, "#e8edf2", 0.5, 0);
    this.markerLabel = this.text(0, 0, "", 10, "#7ed99a", 0.5, 0.5, false);
    this.logText = this.text(24, 20, "", 11, "#9aa5b1", 0, 0);
    this.logText.lineSpacing = 4;
    this.weaponText = this.text(32, 650, "", 13, "#cfd6dd", 0, 0);
    this.kitText = this.text(32, 672, "", 11, "#9aa5b1", 0, 0);
    this.hintText = this.text(32, 692, "", 10, "#56606c", 0, 0);
    this.stanceText = this.text(W / 2, 612, "", 16, "#e8edf2", 0.5, 0);
    this.statusText = this.text(W / 2, 634, "", 11, "#9aa5b1", 0.5, 0);
    this.detailText = this.text(W / 2, 698, "", 10, "#9aa5b1", 0.5, 0);
    this.reasonText = this.text(W / 2, 92, "", 12, "#f2c14a", 0.5, 0);
    this.healthText = this.text(W - 32, 660, "", 11, "#9aa5b1", 1, 0);
    this.prompt = this.text(W / 2, 560, "", 13, "#e8edf2", 0.5, 0);
    this.precisionText = this.text(W - 32, 690, "", 10, "#8fd3ff", 1, 0);
    this.controlsText = this.text(W / 2, 128, "", 11, "#cfd6dd", 0.5, 0);
    this.overTitle = this.text(W / 2, H / 2 - 60, "", 54, "#e8edf2", 0.5, 0.5);
    this.overBody = this.text(W / 2, H / 2 + 10, "", 15, "#cfd6dd", 0.5, 0);
    this.overBody.lineSpacing = 8;
    this.wheelHint = this.text(32, 708, "", 10, "#56606c", 0, 0);
    this.wheelTexts = [];
    ServiceLocator.resolve("game", "EventSystem").on(GameEvents.LOG, ({ text, kind }) => this.log.push({ text, kind, t: now() }));
  }

  text(x, y, str, size, color, ax, ay, snap = true) {
    const t = game.add.text(x, y, str, { font: `${size}px ${FONT}`, fill: color, stroke: "#05070a", strokeThickness: 3 });
    t.fixedToCamera = true;
    t.cameraOffset.setTo(x, y);
    t.anchor.setTo(ax, ay);
    spriteLayers.debug.add(t);
    if (snap) this.fixed.push({ t, x, y, ax, ay });
    return t;
  }

  // Centred and right-aligned text lands on half pixels, which the canvas then blurs: place it on whole pixels
  snapText() {
    for (const p of this.fixed) {
      p.t.anchor.setTo(0, 0);
      p.t.cameraOffset.setTo(Math.round(p.x - p.t.width * p.ax), Math.round(p.y - p.t.height * p.ay));
    }
  }

  update() {
    this.snapText();
    const player = getPlayer();
    const run = entityManager().getEntityById("run")?.getComponent("RunStateComponent");
    if (!player || !run) return;
    const g = this.gfx;
    g.clear();
    const t = now();

    this.drawMissions(g, player);
    this.drawStealth(g, player, t);
    this.drawGear(g, player);
    this.drawLog(t);
    this.drawPrompt(player);
    this.drawWheel(g, player);

    const health = player.getComponent("HealthComponent");
    const prec = player.getComponent("PrecisionComponent");
    this.bar(g, W - 232, 650, 200, 6, health.health / health.maxHealth, health.health / health.maxHealth < 0.35 ? 0xff5a4a : 0x7ed99a);
    this.healthText.setText(`HEALTH ${Math.max(0, Math.round(health.health))}`);
    this.bar(g, W - 232, 680, 200, 4, prec.energy, prec.active ? 0x8fd3ff : 0x3a5a6a);
    this.precisionText.setText(prec.active ? "BULLET-TIME [Q]" : `BULLET-TIME [Q] ${Math.round(prec.energy * 100)}%`);
    this.controlsText.setText(run.clock < 22 ? "WASD MOVE · SHIFT CREEP · C CRAWL · SPACE HIDE · G THROW · LMB TRANQ · Q BULLET-TIME · E INTERACT · F2 DEBUG" : "");
    this.gameOver(run, g);
  }

  bar(g, x, y, w, h, k, color) {
    g.lineStyle(0);
    g.beginFill(0x05070a, 0.6);
    g.drawRect(x - 1, y - 1, w + 2, h + 2);
    g.endFill();
    g.beginFill(color, 0.95);
    g.drawRect(x, y, w * clamp(k, 0, 1), h);
    g.endFill();
  }

  drawMissions(g, player) {
    const view = getMissions().view();
    const main = view.main;
    this.missionTitle.setText(main ? main.title.toUpperCase() : "");
    const obj = main?.objectives.find((o) => o.status === "active") ?? main?.objectives[main.objectives.length - 1];
    this.objectiveText.setText(obj ? obj.text : "");
    this.markerLabel.visible = false;
    const marker = obj?.status === "active" ? obj.marker : null;
    const at = markerPosition(marker);
    if (!at) return;
    const cam = game.camera;
    const sx = at.x - cam.x;
    const sy = at.y - cam.y;
    const pp = player.getComponent("Position");
    const on = sx > 24 && sx < W - 24 && sy > 24 && sy < H - 24;
    const cx = clamp(sx, 40, W - 40);
    const cy = clamp(sy, 80, H - 90);
    g.lineStyle(2, 0x7ed99a, 0.9);
    if (on) g.drawCircle(sx, sy, 22 + Math.sin(game.time.now / 300) * 3);
    else {
      const a = Math.atan2(sy - H / 2, sx - W / 2);
      g.beginFill(0x7ed99a, 0.9);
      g.drawPolygon([cx + Math.cos(a) * 12, cy + Math.sin(a) * 12, cx + Math.cos(a + 2.5) * 10, cy + Math.sin(a + 2.5) * 10, cx + Math.cos(a - 2.5) * 10, cy + Math.sin(a - 2.5) * 10]);
      g.endFill();
    }
    this.markerLabel.setText(`${Math.round(Math.hypot(at.x - pp.x, at.y - pp.y) / 10)} m`);
    this.markerLabel.cameraOffset.setTo(cx, cy + (on ? -26 : 20));
    this.markerLabel.visible = true;
  }

  // The part of the HUD about detection itself
  drawStealth(g, player, t) {
    const ex = player.getComponent("ExposureComponent");
    const st = player.getComponent("StanceComponent");
    const camo = player.getComponent("CamouflageComponent");
    const pos = player.getComponent("Position");
    const ground = terrainKinds[svc("Terrain").kindAt(pos.x, pos.y)];
    const guards = entityManager().world.filter((e) => e.hasComponent("GuardComponent") && isAlive(e));
    const states = guards.map((e) => e.getComponent("AlertComponent"));
    const worst = (names) => states.find((a) => names.includes(a.state));
    let label = "UNDETECTED";
    let color = "#7ed99a";
    if (worst(["confirmed", "alert"])) [label, color] = ["SPOTTED", "#ff5a4a"];
    else if (worst(["search"])) [label, color] = ["SEARCHING", "#f29a3a"];
    else if (worst(["suspicious", "investigate"])) [label, color] = ["CAUTION", "#f2c14a"];
    else if (worst(["recover"])) [label, color] = ["CLEARING", "#b8c4a8"];

    const x0 = W / 2 - 150;
    const y0 = 656;
    this.stanceText.setText(`${stealth.stances[st.stance].label}${camo.hide > 0.05 ? "  ·  HIDDEN" : st.still > 0.5 ? "  ·  STILL" : ""}`);
    this.stanceText.addColor(color, 0);
    this.statusText.setText(`${label}${label !== "UNDETECTED" ? "" : ""}`);
    this.statusText.addColor(color, 0);
    // visibility bar: how easy you are to see
    const k = ex.value;
    this.bar(g, x0, y0, 300, 8, k / 1.0, k < 0.3 ? 0x7ed99a : k < 0.6 ? 0xc9d96a : k < 0.85 ? 0xf29a3a : 0xff5a4a);
    // the highest suspicion any guard holds
    this.bar(g, x0, y0 + 14, 300, 3, ex.detected / stealth.suspicion.confirmed, 0xf2c14a);
    // visibility 'ticks' for each stance-relevant term, as small marks above the bar
    g.lineStyle(1, 0xffffff, 0.35);
    for (const m of [0.25, 0.5, 0.75]) {
      g.moveTo(x0 + 300 * m, y0 - 3);
      g.lineTo(x0 + 300 * m, y0 + 11);
    }
    const noise = st.moving ? st.noiseNow : 0;
    this.detailText.setText(
      `VISIBILITY ${Math.round(clamp(k, 0, 1.25) * 100)}% · ${ground.label} · LIGHT ${Math.round(ex.lightLevel * 100)}% · CAMO ${Math.round(camo.match * 100)}% · NOISE ${noise > 20 ? Math.round(noise / 10) + " m" : "QUIET"}`,
    );
    // why the most suspicious guard is suspicious
    const hottest = states.filter((a) => a.state !== "patrol" && a.reason).sort((a, b) => b.suspicion - a.suspicion)[0];
    this.reasonText.setText(hottest && label !== "UNDETECTED" && label !== "CLEARING" ? hottest.reason : "");
    void t;
  }

  drawGear(g, player) {
    const holder = player.getComponent("WeaponHolderComponent");
    const loadout = player.getComponent("LoadoutComponent");
    const kit = player.getComponent("ThrowKitComponent");
    const def = weapons[holder.weaponId];
    const ammo = def?.infinite ? "∞" : holder.reload > 0 ? "RELOADING" : `${holder.mag} / ${holder.reserve}`;
    this.weaponText.setText(def ? `${def.name}${holder.silenced ? " (SUPPRESSED)" : ""}  ${ammo}` : "");
    const fitted = loadout.attachments.suppressor ? (loadout.attachments.suppressorFitted ? "SUPPRESSOR FITTED" : "SUPPRESSOR STOWED") + " [X]" : "";
    this.kitText.setText(`[G] THROW ${stealth.throwing.items[kit.items[kit.index]].name} [T]${fitted ? "   " + fitted : ""}`);
  }

  drawLog(t) {
    this.log = this.log.filter((l) => t - l.t < 9).slice(-6);
    this.logText.setText(this.log.map((l) => l.text).join("\n"));
    this.logText.clearColors();
    let i = 0;
    for (const l of this.log) {
      this.logText.addColor(LOG_COLORS[l.kind] ?? LOG_COLORS.info, i);
      i += l.text.length + 1;
    }
  }

  drawPrompt(player) {
    const it = player.getComponent("InteractorComponent");
    const target = it.target;
    if (!target) {
      this.prompt.setText("");
      return;
    }
    const inter = target.getComponent("InteractableComponent");
    const pk = target.getComponent("PickupItemComponent");
    const name = pk ? ` ${pickups[pk.pickup]?.label ?? ""}` : "";
    this.prompt.setText(it.blockedReason ? it.blockedReason : `[E] ${inter.prompt}${name}${inter.holdTime ? ` ${Math.round(it.progress * 100)}%` : ""}`);
    if (inter.holdTime && it.progress > 0) this.bar(this.gfx, W / 2 - 60, 584, 120, 4, it.progress, 0x7ed99a);
  }

  drawWheel(g, entity) {
    const loadout = entity.getComponent("LoadoutComponent");
    const open = !!loadout?.wheelOpen;
    this.wheelTexts.forEach((t) => (t.visible = false));
    this.wheelHint.setText(loadout ? "[TAB] WEAPONS · [X] SUPPRESSOR · [R] RELOAD" : "");
    if (!open) return;
    const slots = slotViews(entity);
    const n = slots.length;
    const cx = W / 2;
    const cy = H / 2;
    const inner = 52;
    const outer = 142;
    g.beginFill(0x05070a, 0.5);
    g.drawRect(0, 0, W, H);
    g.endFill();
    slots.forEach((slot, i) => {
      const mid = -Math.PI / 2 + (i * Math.PI * 2) / n;
      const half = Math.PI / n - 0.03;
      const steps = 10;
      const pts = [];
      for (let k = 0; k <= steps; k++) {
        const a = mid - half + (2 * half * k) / steps;
        pts.push(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
      }
      for (let k = steps; k >= 0; k--) {
        const a = mid - half + (2 * half * k) / steps;
        pts.push(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      }
      const hover = loadout.wheelHover === i;
      g.lineStyle(slot.active ? 2 : 1, slot.active ? 0xf2a33a : 0x56606c, 0.95);
      g.beginFill(hover ? 0x3a4a5c : 0x151a21, hover ? 0.95 : 0.8);
      g.drawPolygon(pts);
      g.endFill();
      g.lineStyle(0);
      const label = this.wheelText(i);
      const mr = (inner + outer) / 2;
      label.setText(`${slot.name}\n${slot.infinite ? "∞" : `${slot.mag} / ${slot.reserve}`}`);
      label.cameraOffset.setTo(Math.round(cx + Math.cos(mid) * mr - label.width / 2), Math.round(cy + Math.sin(mid) * mr - label.height / 2));
      label.clearColors();
      label.addColor(hover ? "#ffffff" : slot.active ? "#f2a33a" : "#9aa5b1", 0);
      label.visible = true;
    });
  }

  wheelText(i) {
    while (this.wheelTexts.length <= i) {
      const t = this.text(0, 0, "", 11, "#9aa5b1", 0, 0, false);
      t.align = "center";
      this.wheelTexts.push(t);
    }
    return this.wheelTexts[i];
  }

  gameOver(run, g) {
    if (run.status === "playing") {
      this.overTitle.setText("");
      this.overBody.setText("");
      return;
    }
    g.beginFill(0x05070a, 0.72);
    g.drawRect(0, 0, W, H);
    g.endFill();
    this.overTitle.setText(run.status === "won" ? "MISSION COMPLETE" : "MISSION FAILED");
    this.overTitle.addColor(run.status === "won" ? "#7ed99a" : "#ff5a5a", 0);
    this.overBody.setText(`${run.reason}\nTIME ${Math.floor(run.clock / 60)}:${String(Math.floor(run.clock % 60)).padStart(2, "0")}\n\nPRESS R TO PLAY AGAIN`);
  }
}
