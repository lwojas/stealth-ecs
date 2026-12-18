import { System } from "../System.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { terrainKinds } from "../../data/stealth/Terrain.js";
import { spriteLayers } from "../utils/spriteLayers.js";
import { eyesOf } from "../utils/stealth/detection.js";
import { getPlayer, isAlive, now, svc, nav } from "../utils/stealth/world.js";

const FONT = "10px Menlo, 'IBM Plex Mono', monospace";

// Developer overlay (F2). Everything the stealth tuning depends on, drawn from the live components:
//   guards     vision cone (focus + periphery, full range) · state, suspicion, why · hearing radius for the player's
//              current footsteps · patrol target · investigation target · search points
//   sounds     every recent sound as a ring of its real radius, with its kind
//   player     exposure and each term of it, light level, terrain, camouflage match, hide
// Presentation only; it reads components and never writes them.
export class DebugOverlaySystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["GuardComponent", "AlertComponent", "SightComponent", "MoveComponent", "Position"]);
    this.gfx = game.add.graphics(0, 0);
    spriteLayers.debug.add(this.gfx);
    this.texts = [];
    this.used = 0;
    this.panel = this.makeText();
    this.panel.fixedToCamera = true;
    this.panel.cameraOffset.setTo(24, 92);
  }

  makeText() {
    const t = game.add.text(0, 0, "", { font: FONT, fill: "#e8edf2", stroke: "#05070a", strokeThickness: 3 });
    spriteLayers.debug.add(t);
    return t;
  }

  text(str, x, y, color = "#e8edf2", ax = 0.5) {
    let t = this.texts[this.used++];
    if (!t) {
      t = this.makeText();
      this.texts.push(t);
    }
    t.setText(str);
    t.addColor(color, 0);
    t.anchor.setTo(ax, 0);
    t.position.setTo(Math.round(x), Math.round(y));
    t.visible = true;
  }

  update() {
    this.texts.forEach((t) => (t.visible = false));
    this.used = 0;
    const g = this.gfx;
    g.clear();
    if (!svc("Debug").enabled) {
      this.panel.visible = false;
      return;
    }
    const player = getPlayer();
    const t = now();
    const view = game.camera.view;
    const ex = player?.getComponent("ExposureComponent");
    const pp = player?.getComponent("Position");

    for (const ev of svc("Sounds").recent) {
      const age = t - ev.t;
      g.lineStyle(1, 0xffe9a8, 0.55 * (1 - age / 4));
      g.drawCircle(ev.x, ev.y, ev.loudness * 2);
      this.text(`${ev.kind} ${Math.round(ev.loudness)}`, ev.x, ev.y - 6, "#ffe9a8");
    }

    for (const gd of this.entities) {
      const pos = gd.getComponent("Position");
      if (pos.x < view.x - 400 || pos.x > view.right + 400 || pos.y < view.y - 400 || pos.y > view.bottom + 400) continue;
      const a = gd.getComponent("AlertComponent");
      const sight = gd.getComponent("SightComponent");
      const move = gd.getComponent("MoveComponent");
      const hearing = gd.getComponent("HearingComponent");
      const route = gd.getComponent("PatrolRouteComponent");
      const alive = isAlive(gd);

      if (alive) {
        const eyes = eyesOf(gd, ["confirmed", "alert", "search"].includes(a.state));
        // the full, unreduced vision range and the periphery: where this guard could ever see something fully exposed
        g.lineStyle(1, 0x8fd3ff, 0.4);
        g.arc(pos.x, pos.y, eyes.range, move.facing - eyes.fov / 2, move.facing + eyes.fov / 2);
        g.moveTo(pos.x, pos.y);
        g.lineTo(pos.x + Math.cos(move.facing - eyes.fov / 2) * eyes.range, pos.y + Math.sin(move.facing - eyes.fov / 2) * eyes.range);
        g.moveTo(pos.x, pos.y);
        g.lineTo(pos.x + Math.cos(move.facing + eyes.fov / 2) * eyes.range, pos.y + Math.sin(move.facing + eyes.fov / 2) * eyes.range);
        g.lineStyle(1, 0x8fd3ff, 0.18);
        g.arc(pos.x, pos.y, eyes.range * stealth.sight.peripheralRange, move.facing - eyes.peripheralFov / 2, move.facing + eyes.peripheralFov / 2);
        g.lineStyle(1, 0xf2c14a, 0.35);
        g.drawCircle(pos.x, pos.y, stealth.sight.closeRange * 2);
        if (pp && ex) {
          // how far this guard would hear the player's footsteps right now
          const ground = terrainKinds[svc("Terrain").kindAt(pp.x, pp.y)];
          const st = player.getComponent("StanceComponent");
          const step = stealth.stances[st.stance].noise * ground.noise * hearing.sensitivity;
          g.lineStyle(1, 0xb08fff, 0.3);
          g.drawCircle(pos.x, pos.y, step * 2);
        }
        // targets
        g.lineStyle(1, 0x7ed99a, 0.5);
        if (a.state === "patrol" && route.points.length) {
          const p = route.points[route.index];
          g.moveTo(pos.x, pos.y);
          g.lineTo(p.x, p.y);
          g.drawCircle(p.x, p.y, 8);
          for (const q of route.points) {
            g.lineStyle(1, 0x7ed99a, 0.2);
            g.drawCircle(q.x, q.y, 5);
          }
        }
        if (a.stimulus && a.state !== "patrol") {
          g.lineStyle(1.5, 0xf29a3a, 0.8);
          g.moveTo(pos.x, pos.y);
          g.lineTo(a.stimulus.x, a.stimulus.y);
          g.moveTo(a.stimulus.x - 6, a.stimulus.y - 6);
          g.lineTo(a.stimulus.x + 6, a.stimulus.y + 6);
          g.moveTo(a.stimulus.x + 6, a.stimulus.y - 6);
          g.lineTo(a.stimulus.x - 6, a.stimulus.y + 6);
        }
        if (a.lastKnown && (a.state === "alert" || a.state === "search" || a.state === "confirmed")) {
          g.lineStyle(1.5, 0xff4a3a, 0.8);
          g.drawCircle(a.lastKnown.x, a.lastKnown.y, 16);
        }
        if (a.search) {
          g.lineStyle(1, 0xf29a3a, 0.6);
          a.search.points.forEach((p, i) => {
            g.drawCircle(p.x, p.y, i === a.search.index % a.search.points.length ? 12 : 6);
          });
        }
      }
      const cause = a.cause ? ` · ${a.cause}` : "";
      this.text(`${alive ? a.state.toUpperCase() : "OUT"} ${a.suspicion.toFixed(2)}${cause}`, pos.x, pos.y + 14, alive ? "#e8edf2" : "#8fd3ff");
      if (alive) this.text(`see ${sight.seeing.toFixed(2)}${sight.seesPlayer ? " *" : ""} · ${t - a.since < 99 ? (t - a.since).toFixed(0) : ""}s`, pos.x, pos.y + 26, "#9aa5b1");
    }

    if (pp && ex) {
      const ground = terrainKinds[svc("Terrain").kindAt(pp.x, pp.y)];
      const camo = player.getComponent("CamouflageComponent");
      const st = player.getComponent("StanceComponent");
      this.panel.visible = true;
      this.panel.fixedToCamera = true;
      this.panel.setText(
        [
          `EXPOSURE ${ex.value.toFixed(2)}   (1.00 = fully visible)`,
          `  stance   ${ex.stance.toFixed(2)}  (${st.stance})`,
          `  motion   ${ex.motion.toFixed(2)}  (still ${st.still.toFixed(1)}s)`,
          `  terrain  ${ex.terrain.toFixed(2)}  (${ground.label}, concealment ${ground.concealment})`,
          `  light    ${ex.light.toFixed(2)}  (level ${ex.lightLevel.toFixed(2)})`,
          `  hide     ${ex.hide.toFixed(2)}  (${(camo.hide * 100).toFixed(0)}%)`,
          `CAMO match ${camo.match.toFixed(2)}   seen by ${ex.seenBy.length}   max suspicion ${ex.detected.toFixed(2)}`,
          `pos ${Math.round(pp.x)},${Math.round(pp.y)}   sounds ${svc("Sounds").recent.length}   nav ${nav().cols}x${nav().rows}`,
        ].join("\n"),
      );
      g.lineStyle(1, 0xffffff, 0.3);
      g.drawCircle(pp.x, pp.y, stealth.sight.closeRange * 2);
    }
  }
}
