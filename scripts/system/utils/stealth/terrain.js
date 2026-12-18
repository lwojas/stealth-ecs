import { terrainKinds, terrainOrder, defaultTerrain } from "../../../data/stealth/Terrain.js";

// The ground under everything: one kind per nav cell. Registered as the "Terrain" service.
// Stealth reads it for camouflage (concealment), footstep loudness (noise) and sightlines (opacity).
export class TerrainMap {
  constructor(nav, base = defaultTerrain) {
    this.nav = nav;
    this.cols = nav.cols;
    this.rows = nav.rows;
    this.cell = nav.cell;
    this.grid = new Uint8Array(this.cols * this.rows).fill(terrainOrder.indexOf(base));
  }

  setCell(cx, cy, kind) {
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return;
    this.grid[cy * this.cols + cx] = terrainOrder.indexOf(kind);
  }

  fillRect(x, y, w, h, kind) {
    const id = terrainOrder.indexOf(kind);
    this.nav.eachCell(x, y, w, h, (i) => (this.grid[i] = id));
  }

  fillCircle(x, y, r, kind) {
    const id = terrainOrder.indexOf(kind);
    const c = this.cell;
    for (let cy = Math.floor((y - r) / c); cy <= Math.floor((y + r) / c); cy++) {
      for (let cx = Math.floor((x - r) / c); cx <= Math.floor((x + r) / c); cx++) {
        if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) continue;
        if (Math.hypot(this.nav.centerOf(cx) - x, this.nav.centerOf(cy) - y) <= r) this.grid[cy * this.cols + cx] = id;
      }
    }
  }

  // A thick line, for roads and streams
  strokePath(points, width, kind) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, Math.ceil(len / (this.cell / 2)));
      for (let s = 0; s <= steps; s++) this.fillCircle(a.x + ((b.x - a.x) * s) / steps, a.y + ((b.y - a.y) * s) / steps, width / 2, kind);
    }
  }

  kindAt(x, y) {
    const cx = Math.floor(x / this.cell);
    const cy = Math.floor(y / this.cell);
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return defaultTerrain;
    return terrainOrder[this.grid[cy * this.cols + cx]];
  }

  defAt(x, y) {
    return terrainKinds[this.kindAt(x, y)];
  }

  // How much of what is seen along the line survives the foliage between: 1 clear .. 0 hidden. The last
  // `skipEnd` px (the ground the target stands in) do not count, or a bush would hide you from inside itself twice.
  clarityAlong(x0, y0, x1, y1, perCell, skipEnd = 14) {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const usable = d - skipEnd;
    if (usable <= 0) return 1;
    const step = this.cell / 2;
    const n = Math.max(1, Math.ceil(usable / step));
    let seen = 1;
    for (let i = 0; i < n; i++) {
      const t = (((i + 0.5) / n) * usable) / d;
      const opacity = this.defAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t).opacity;
      if (opacity > 0) seen *= 1 - Math.min(0.98, opacity * perCell * (usable / n / this.cell));
    }
    return seen;
  }
}
