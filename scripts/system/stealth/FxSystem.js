import { System } from "../System.js";
import { ServiceLocator } from "../../services/ServiceLocator.js";
import { spriteLayers } from "../utils/spriteLayers.js";
import { tracer } from "../../data/stealth/VisualStyle.js";
import { getPlayer, now, svc } from "../utils/stealth/world.js";

const RING_LIFE = 0.7;

// Short-lived effects: shot tracers and the rings sounds make. A ring is drawn for sounds the player makes (so you can
// see how far a footstep, a thrown stone or a gunshot carries), expanding to the sound's real radius. The ring is the
// same number guards hear against, only before walls muffle it. Pure presentation.
export class FxSystem extends System {
  constructor() {
    super();
    this.gfx = game.add.graphics(0, 0);
    spriteLayers.fg5.add(this.gfx);
    this.tracers = [];
    this.rings = [];
    ServiceLocator.resolve("game", "EventSystem").on("G_TRACER", (t) => this.tracers.push({ ...t, born: now() }));
  }

  update() {
    const t = now();
    const g = this.gfx;
    g.clear();
    const player = getPlayer();
    for (const ev of svc("Sounds").fresh) {
      // sounds from the player are shown; guards' own gunfire too (loud things are worth seeing)
      if (ev.sourceId !== player?.id && ev.loudness < 300) continue;
      if (ev.loudness < 30) continue;
      this.rings.push({ x: ev.x, y: ev.y, r: ev.loudness, born: t, kind: ev.kind });
    }
    this.rings = this.rings.filter((r) => t - r.born < RING_LIFE);
    for (const r of this.rings) {
      const k = (t - r.born) / RING_LIFE;
      const loud = r.kind === "gunshot" || r.kind === "thump";
      g.lineStyle(loud ? 2 : 1.2, loud ? 0xffe9a8 : 0xdfe8e0, (1 - k) * (loud ? 0.5 : 0.22));
      g.drawCircle(r.x, r.y, 2 * r.r * (0.12 + 0.88 * Math.sqrt(k)));
    }
    this.tracers = this.tracers.filter((tr) => t - tr.born < tracer.life);
    for (const tr of this.tracers) {
      const a = 1 - (t - tr.born) / tracer.life;
      g.lineStyle(tr.style ? 1.4 : 1.8, tr.style ? tracer.tranq : tracer.lethal, a);
      g.moveTo(tr.x1, tr.y1);
      g.lineTo(tr.x2, tr.y2);
      if (tr.hit) {
        g.lineStyle(0);
        g.beginFill(tr.style ? tracer.tranq : 0xffffff, a * 0.8);
        g.drawCircle(tr.x2, tr.y2, 5 * a + 2);
        g.endFill();
      }
    }
  }
}
