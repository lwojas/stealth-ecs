import { System } from "../System.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { spriteLayers } from "../utils/spriteLayers.js";
import { eyesOf } from "../utils/stealth/detection.js";
import { clamp } from "../utils/stealth/geometry.js";
import { getPlayer, isAlive, nav } from "../utils/stealth/world.js";

const STATE_LOOK = {
  patrol: { color: 0x7ed99a, alpha: 0.11, mark: "", css: "#7ed99a" },
  suspicious: { color: 0xf2c14a, alpha: 0.17, mark: "?", css: "#f2c14a" },
  investigate: { color: 0xf29a3a, alpha: 0.18, mark: "?", css: "#f29a3a" },
  confirmed: { color: 0xff4a3a, alpha: 0.22, mark: "!", css: "#ff4a3a" },
  alert: { color: 0xff4a3a, alpha: 0.2, mark: "!", css: "#ff4a3a" },
  search: { color: 0xf29a3a, alpha: 0.17, mark: "?", css: "#f29a3a" },
  recover: { color: 0xb8c4a8, alpha: 0.09, mark: "", css: "#b8c4a8" },
};
const RAYS = 22;

// What the player sees of guard perception: each guard's vision cone (as long as they could see *you* right now, at your
// current exposure, and cut short by walls), a "?" or "!" over their head, and a meter that fills as they become sure.
// None of this feeds back into the simulation. It is the guard's AlertComponent and SightComponent made visible, so
// it is always honest: a cone that is short because you are well hidden really is short.
export class AlertFxSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["GuardComponent", "AlertComponent", "SightComponent", "MoveComponent", "Position"]);
    this.cones = game.add.graphics(0, 0);
    spriteLayers.bg4.add(this.cones);
    this.bars = game.add.graphics(0, 0);
    spriteLayers.fg5.add(this.bars);
  }

  update() {
    const player = getPlayer();
    const exposure = player && isAlive(player) ? player.getComponent("ExposureComponent").value : 1;
    const view = game.camera.view;
    this.cones.clear();
    this.bars.clear();
    for (const g of this.entities) {
      const pos = g.getComponent("Position");
      const alert = g.getComponent("AlertComponent");
      let marker = g.stealthMarker;
      if (!marker) {
        marker = game.add.text(0, 0, "", { font: "bold 20px Menlo, monospace", fill: "#fff", stroke: "#05070a", strokeThickness: 4 });
        marker.anchor.setTo(0.5, 1);
        spriteLayers.fg5.add(marker);
        g.stealthMarker = marker;
      }
      const alive = isAlive(g);
      const asleep = !alive && !g.getComponent("BodyComponent").dead;
      if (!alive) {
        marker.setText(asleep ? "z z" : "");
        marker.addColor("#8fd3ff", 0);
        marker.fontSize = 12;
        marker.position.setTo(pos.x, pos.y - 16);
        continue;
      }
      if (pos.x < view.x - 300 || pos.x > view.right + 300 || pos.y < view.y - 300 || pos.y > view.bottom + 300) {
        marker.setText("");
        continue;
      }
      const look = STATE_LOOK[alert.state];
      this.drawCone(g, look, exposure, alert.state);
      marker.setText(look.mark);
      marker.addColor(look.css, 0);
      marker.fontSize = alert.state === "confirmed" || alert.state === "alert" ? 26 : 20;
      const bob = alert.state === "confirmed" ? Math.sin(game.time.now / 40) * 1.5 : 0;
      marker.position.setTo(pos.x, pos.y - 20 + bob);
      if (alert.suspicion > 0.04 && ["patrol", "suspicious", "investigate", "recover"].includes(alert.state)) {
        const k = clamp(alert.suspicion / stealth.suspicion.confirmed, 0, 1);
        this.bars.lineStyle(1, 0x05070a, 0.9);
        this.bars.beginFill(0x05070a, 0.55);
        this.bars.drawRect(pos.x - 13, pos.y - 17, 26, 4);
        this.bars.endFill();
        this.bars.lineStyle(0);
        this.bars.beginFill(k < 0.4 ? 0xf2c14a : k < 0.75 ? 0xf29a3a : 0xff4a3a, 0.95);
        this.bars.drawRect(pos.x - 12, pos.y - 16, 24 * k, 2);
        this.bars.endFill();
      }
    }
  }

  drawCone(g, look, exposure, state) {
    const pos = g.getComponent("Position");
    const move = g.getComponent("MoveComponent");
    const eyes = eyesOf(g, state === "confirmed" || state === "alert" || state === "search");
    const reach = eyes.range * clamp(exposure, 0.1, 1.2);
    const n = nav();
    const wedge = (half, range, alpha) => {
      const pts = [pos.x, pos.y];
      for (let i = 0; i <= RAYS; i++) {
        const a = move.facing - half + (2 * half * i) / RAYS;
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        const d = Math.min(range, n.rayHit(pos.x, pos.y, dx, dy, range));
        pts.push(pos.x + dx * d, pos.y + dy * d);
      }
      this.cones.lineStyle(0);
      this.cones.beginFill(look.color, alpha);
      this.cones.drawPolygon(pts);
      this.cones.endFill();
      this.cones.lineStyle(1, look.color, alpha * 2.4);
      this.cones.moveTo(pos.x, pos.y);
      this.cones.lineTo(pts[2], pts[3]);
      this.cones.moveTo(pos.x, pos.y);
      this.cones.lineTo(pts[pts.length - 2], pts[pts.length - 1]);
    };
    wedge(eyes.peripheralFov / 2, reach * stealth.sight.peripheralRange + stealth.sight.closeRange, look.alpha * 0.45);
    wedge(eyes.fov / 2, reach, look.alpha);
  }
}
