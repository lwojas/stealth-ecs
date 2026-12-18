import { System } from "../System.js";
import { spriteLayers } from "../utils/spriteLayers.js";
import { stealth } from "../../data/stealth/Stealth.js";
import { getPlayer, isAlive } from "../utils/stealth/world.js";
import { ThrowSystem } from "./ThrowSystem.js";

const hex = (s) => parseInt(s.slice(1), 16);

// What a thrown object looks like in the air (lifted by its arc and spinning, with a shadow on the ground), and the
// aiming preview while the throw key is held: the line it will take, where it will land, and a ring showing how far
// the noise will carry from there. Pure presentation.
export class ThrowFxSystem extends System {
  constructor() {
    super();
    this.entities = this.entityManager.registerSystem(this, ["ThrownComponent", "Position"]);
    this.gfx = game.add.graphics(0, 0);
    spriteLayers.fg4.add(this.gfx);
  }

  update() {
    const g = this.gfx;
    g.clear();
    for (const e of this.entities) {
      const th = e.getComponent("ThrownComponent");
      const at = e.getComponent("Position");
      const item = stealth.throwing.items[th.itemId];
      const lift = th.height;
      g.beginFill(0x000000, 0.28 * (1 - Math.min(0.7, lift / (th.arc * 2))));
      g.drawEllipse(at.x, at.y, 5, 3);
      g.endFill();
      const a = th.age * 16;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      g.lineStyle(1.2, 0x05070a, 1);
      g.beginFill(hex(item.color), 1);
      if (th.itemId === "magazine") {
        g.drawPolygon([[-6, -4], [6, -4], [6, 4], [-6, 4]].flatMap(([px, py]) => [at.x + px * cos - py * sin, at.y - lift + px * sin + py * cos]));
      } else {
        g.drawCircle(at.x, at.y - lift, 6);
      }
      g.endFill();
    }
    this.aimPreview(g);
  }

  aimPreview(g) {
    const player = getPlayer();
    const kit = player?.getComponent("ThrowKitComponent");
    if (!kit?.aiming || !isAlive(player)) return;
    const from = player.getComponent("Position");
    const to = ThrowSystem.landing(from.x, from.y, kit.aimX, kit.aimY, stealth.throwing.maxRange);
    const item = stealth.throwing.items[kit.items[kit.index]];
    const d = Math.hypot(to.x - from.x, to.y - from.y);
    g.lineStyle(1.4, 0xe8edf2, 0.5);
    for (let s = 0; s < d; s += 14) {
      const k0 = s / d;
      const k1 = Math.min(1, (s + 7) / d);
      g.moveTo(from.x + (to.x - from.x) * k0, from.y + (to.y - from.y) * k0);
      g.lineTo(from.x + (to.x - from.x) * k1, from.y + (to.y - from.y) * k1);
    }
    g.lineStyle(1.6, 0xffe9a8, 0.8);
    g.drawCircle(to.x, to.y, 10);
    g.lineStyle(1, 0xffe9a8, 0.25);
    g.drawCircle(to.x, to.y, item.noise * 2);
  }
}
