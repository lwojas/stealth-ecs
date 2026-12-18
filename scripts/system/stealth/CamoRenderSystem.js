import { System } from "../System.js";
import { spriteLayers } from "../utils/spriteLayers.js";
import { clamp } from "../utils/stealth/geometry.js";
import { isAlive, now } from "../utils/stealth/world.js";

const rgb = (c, k = 1) => ((Math.round(c.r * k) << 16) | (Math.round(c.g * k) << 8) | Math.round(c.b * k)) >>> 0;

// Draws the player as the camouflage suit: an ink outline with the inside taking on the colour of the ground. It is
// the visual twin of ExposureSystem: how solid the fill is follows how exposed you are, so a still, well-hidden
// player is mostly outline, and one walking across open ground is a solid figure. Speckle in the fill is fixed
// per body so it does not shimmer. Pure presentation; it reads the components and writes nothing back.
export class CamoRenderSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["PlayerComponent", "CamouflageComponent", "ExposureComponent", "StanceComponent", "MoveComponent", "Position"]);
    this.gfx = game.add.graphics(0, 0);
    spriteLayers.fg3.add(this.gfx);
    this.specks = Array.from({ length: 14 }, (_, i) => ({ a: i * 2.4, r: 0.15 + ((i * 37) % 10) / 14, s: 0.8 + ((i * 53) % 10) / 9 }));
  }

  update() {
    const g = this.gfx;
    g.clear();
    for (const e of this.entities) {
      const pos = e.getComponent("Position");
      const move = e.getComponent("MoveComponent");
      const camo = e.getComponent("CamouflageComponent");
      const ex = e.getComponent("ExposureComponent");
      const st = e.getComponent("StanceComponent");
      const t = now();
      const f = move.facing;
      const cos = Math.cos(f);
      const sin = Math.sin(f);
      // body-space (x forward, y to the right) to world
      const P = (x, y) => [pos.x + x * cos - y * sin, pos.y + x * sin + y * cos];
      const crawl = st.stance === "crawl";
      const alive = isAlive(e);
      const fill = clamp(0.4 + 0.6 * ex.value, 0.4, 1);
      const breathe = camo.hide > 0.5 ? 0.5 + 0.5 * Math.sin(t * 2.2) : 0;

      // contact shadow
      g.beginFill(0x000000, 0.28);
      g.drawEllipse(pos.x + 2, pos.y + 4, crawl ? 20 : 15, crawl ? 9 : 12);
      g.endFill();

      const shape = (rx, ry, ox, oy, k, a) => {
        const [cx, cy] = P(ox, oy);
        g.lineStyle(2.2, 0x05070a, 0.95);
        g.beginFill(rgb(camo.color, k), a * fill);
        // rotated ellipse as a polygon
        const pts = [];
        for (let i = 0; i < 20; i++) {
          const ang = (i / 20) * Math.PI * 2;
          const lx = Math.cos(ang) * rx;
          const ly = Math.sin(ang) * ry;
          pts.push(cx + lx * cos - ly * sin, cy + lx * sin + ly * cos);
        }
        g.drawPolygon(pts);
        g.endFill();
      };

      if (crawl) {
        // flat on the ground: long and narrow, head forward
        shape(12, 6.5, -2, 0, 0.9, 0.95);
        shape(5, 4.8, 9, 0, 1.05, 1);
      } else {
        // arms forward (holding the tranq pistol), then shoulders, then head
        const [ax, ay] = P(7, 6);
        const [bx, by] = P(16, 4.5);
        g.lineStyle(4, 0x05070a, 0.7 + 0.3 * fill);
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
        g.lineStyle(2.4, rgb(camo.color, 0.9), fill);
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
        shape(6.2, st.stance === "creep" ? 9 : 10.4, -1, 0, 0.9, 0.95);
        shape(5.2, 5.2, 2.5, 0, 1.08, 1);
      }

      // suit speckle: a mottled pattern of lighter and darker ground colour inside the shape
      g.lineStyle(0);
      for (const s of this.specks) {
        const [sx, sy] = P(Math.cos(s.a) * 5 * s.r * (crawl ? 2 : 1), Math.sin(s.a) * 8 * s.r * (crawl ? 0.6 : 1));
        g.beginFill(rgb(camo.color, s.a % 2 > 1 ? 1.3 : 0.65), 0.55 * fill);
        g.drawCircle(sx, sy, s.s * (crawl ? 1.3 : 1.7));
        g.endFill();
      }
      if (!alive) g.alpha = 0.5;
    }
  }
}
