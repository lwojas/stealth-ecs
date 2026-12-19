import { System } from "../System.js";
import { spriteLayers } from "../utils/spriteLayers.js";
import { clamp } from "../utils/stealth/geometry.js";
import { now } from "../utils/stealth/world.js";

const rgb = (c, k = 1) => ((Math.round(clamp(c.r * k, 0, 255)) << 16) | (Math.round(clamp(c.g * k, 0, 255)) << 8) | Math.round(clamp(c.b * k, 0, 255))) >>> 0;
const INK = 0x05070a;
const SKIN = 0xd9ae88;
const BANDANA = 0xc8402e;
const BANDANA_DARK = 0x8a2a1f;
const STRIDE_LEN = 30; // px travelled per full limb cycle
const CRAWL_LEN = 22;

// Draws the player as the camouflage suit: an ink outline with the suit taking on the colour of the ground. It is the
// visual twin of ExposureSystem: how solid the suit is follows how exposed you are, so a still, well-hidden player is
// mostly outline, and one walking across open ground is a solid figure. The head (skin, red bandana with trailing
// tails) stays clear so you can always find yourself. Limbs animate from distance travelled: arms and legs swing
// when walking and creeping, and in a crawl the elbows and knees alternate while the body snakes along.
// Pure presentation; it reads the components and writes nothing back.
export class CamoRenderSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["PlayerComponent", "CamouflageComponent", "ExposureComponent", "StanceComponent", "MoveComponent", "Position"]);
    this.gfx = game.add.graphics(0, 0);
    spriteLayers.fg3.add(this.gfx);
    this.specks = Array.from({ length: 12 }, (_, i) => ({ a: i * 2.4, r: 0.2 + ((i * 37) % 10) / 14, s: 0.8 + ((i * 53) % 10) / 9 }));
    this.phase = 0;
    this.last = null;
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
      const crawl = st.stance === "crawl";

      // limb cycle follows distance travelled, so feet and hands never skate
      if (this.last) this.phase += Math.hypot(pos.x - this.last.x, pos.y - this.last.y) / (crawl ? CRAWL_LEN : STRIDE_LEN) * Math.PI * 2;
      this.last = { x: pos.x, y: pos.y };
      const swing = Math.sin(this.phase);
      const moving = move.moving;

      const f = move.facing;
      const cos = Math.cos(f);
      const sin = Math.sin(f);
      // body-space (x forward, y to the right) to world
      const P = (x, y) => [pos.x + x * cos - y * sin, pos.y + x * sin + y * cos];
      const fill = clamp(0.55 + 0.45 * ex.value, 0.55, 1);
      const suit = (k = 1) => rgb(camo.color, k);

      const limb = (x1, y1, x2, y2, w, color, k = 1) => {
        const [ax, ay] = P(x1, y1);
        const [bx, by] = P(x2, y2);
        g.lineStyle(w + 2.4, INK, 0.95);
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
        g.lineStyle(w, color, fill * k);
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
      };
      const blob = (rx, ry, ox, oy, color, a = 1) => {
        const [cx, cy] = P(ox, oy);
        g.lineStyle(2.2, INK, 0.95);
        g.beginFill(color, a);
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
      const hand = (x, y) => blob(2.3, 2.3, x, y, SKIN);

      // the bandana: a band round the head and two tails that stream behind and flutter
      const bandana = (hx, hy, r) => {
        const flutter = Math.sin(t * 9 + this.phase) * (moving ? 2.4 : 0.8);
        blob(r + 0.4, r + 0.4, hx, hy, 0x1c1814); // hair under the band
        const [ax, ay] = P(hx - r * 0.2, hy - r);
        const [bx, by] = P(hx - r * 0.2, hy + r);
        g.lineStyle(4, INK, 1);
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
        g.lineStyle(2.4, BANDANA, 1);
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
        for (const [dy, len] of [[-1.4, 9], [1.4, 7]]) {
          const [sx, sy] = P(hx - r * 0.2, hy + dy);
          const [ex2, ey2] = P(hx - r * 0.2 - len, hy + dy * 2.6 + flutter * Math.sign(dy));
          g.lineStyle(4.2, INK, 1);
          g.moveTo(sx, sy);
          g.lineTo(ex2, ey2);
          g.lineStyle(2.2, BANDANA_DARK, 1);
          g.moveTo(sx, sy);
          g.lineTo(ex2, ey2);
        }
      };

      // contact shadow
      g.lineStyle(0);
      g.beginFill(0x000000, 0.28);
      // an ellipse in body space, so it turns with the player; the light offset stays in world space
      const rx = crawl ? 22 : 13;
      const ry = crawl ? 10 : 15;
      const shadow = [];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const lx = Math.cos(a) * rx - (crawl ? 4 : 0);
        const ly = Math.sin(a) * ry;
        shadow.push(pos.x + 2 + lx * cos - ly * sin, pos.y + 4 + lx * sin + ly * cos);
      }
      g.drawPolygon(shadow);
      g.endFill();

      if (crawl) {
        // Prone: the body snakes along, elbows and knees alternate, head up and forward with the bandana trailing.
        const wig = (moving ? 1 : 0.25) * Math.sin(this.phase);
        const k = swing * (moving ? 1 : 0.2);
        // legs trail behind, knees bending alternately
        limb(-8, 2 + wig, -15 - 3 * k, 5 + 2 * k, 4.4, suit(0.75));
        limb(-8, -2 + wig, -15 + 3 * k, -5 - 2 * k, 4.4, suit(0.75));
        limb(-15 - 3 * k, 5 + 2 * k, -20 - 3 * k, 4 + 3 * k, 3.6, suit(0.6));
        limb(-15 + 3 * k, -5 - 2 * k, -20 + 3 * k, -4 - 3 * k, 3.6, suit(0.6));
        // torso, in two segments that sway against each other
        blob(7.5, 5.6, -3, wig * 1.4, suit(0.95));
        blob(6, 5.4, 5, -wig * 0.8, suit(1.05));
        // right arm forward holding the tranq pistol, left arm pulling: elbow out, hand forward and back
        limb(5, 5, 11, 7, 3.6, suit());
        limb(11, 7, 17, 4.5, 3.2, suit());
        hand(18, 4.5);
        limb(5, -5, 9 + 4 * k, -9, 3.6, suit());
        limb(9 + 4 * k, -9, 14 + 5 * k, -5 - 2 * k, 3.2, suit());
        hand(15 + 5 * k, -5 - 2 * k);
        // head, lifted
        blob(5.2, 5.2, 11, -wig * 0.6, SKIN);
        bandana(11, -wig * 0.6, 5.2);
      } else {
        const amp = moving ? (st.stance === "creep" ? 3.2 : 5) : 0;
        const bob = moving ? Math.abs(swing) * 0.6 : 0;
        // legs: feet swing fore and aft
        limb(0, 3, amp * swing, 3.6, 4.6, suit(0.7));
        limb(0, -3, -amp * swing, -3.6, 4.6, suit(0.7));
        blob(2.8, 2.4, amp * swing + 1.5, 3.6, 0x14180f);
        blob(2.8, 2.4, -amp * swing + 1.5, -3.6, 0x14180f);
        // off arm swings opposite the legs; gun arm stays out front
        limb(0, -7, 3 - amp * 0.7 * swing, -10, 4, suit(0.9));
        hand(4 - amp * 0.7 * swing, -10.4);
        // torso: shoulders wider than the waist, with a darker chest rig stripe
        blob(5.8, 10, -1 + bob * 0.3, 0, suit(0.95));
        blob(3.4, 6.4, -1.5, 0, suit(0.7), 0.9 * fill);
        // gun arm out front, the tranq pistol in the hand
        limb(1, 7.5, 10, 4.2, 4, suit(0.9));
        hand(11, 4.2);
        const [px, py] = P(11, 4.2);
        const [qx, qy] = P(20, 4.2);
        g.lineStyle(4.4, INK, 1);
        g.moveTo(px, py);
        g.lineTo(qx, qy);
        g.lineStyle(2, 0x59616b, 1);
        g.moveTo(px, py);
        g.lineTo(qx, qy);
        // head over the shoulders
        blob(5.4, 5.4, 2.5, 0, SKIN);
        bandana(2.5, 0, 5.4);
      }

      // suit speckle: a mottled pattern of lighter and darker ground colour on the body
      g.lineStyle(0);
      for (const s of this.specks) {
        const [sx, sy] = crawl ? P(-6 + Math.cos(s.a) * 7 * s.r, Math.sin(s.a) * 4 * s.r) : P(-1 + Math.cos(s.a) * 3.4 * s.r, Math.sin(s.a) * 7 * s.r);
        g.beginFill(rgb(camo.color, s.a % 2 > 1 ? 1.35 : 0.6), 0.6 * fill);
        g.drawCircle(sx, sy, s.s * 1.5);
        g.endFill();
      }
    }
  }
}
