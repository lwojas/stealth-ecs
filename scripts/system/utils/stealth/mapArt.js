import { terrainKinds } from "../../../data/stealth/Terrain.js";
import { palette } from "../../../data/stealth/VisualStyle.js";
import { canvas, seeded, shade, alpha } from "./paint.js";
import { noise2 } from "./mapBuilder.js";

// Paints the world: the ground from the terrain grid, then structures and props, and separately the foliage that
// is drawn over people (tree crowns, thickets). Everything is procedural and deterministic from the map seed.
// Pure presentation: nothing in gameplay reads these pixels; they are drawn from the same grid gameplay reads.

const CELL = 20;
const INK = palette.ink;

function detail(ctx, kind, x, y, rnd, base) {
  switch (kind) {
    case "grass":
    case "undergrowth":
      for (let i = 0; i < (kind === "grass" ? 4 : 5); i++) {
        const px = x + rnd() * CELL;
        const py = y + rnd() * CELL;
        ctx.strokeStyle = rnd() > 0.5 ? shade(base, 0.16) : shade(base, -0.22);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + (rnd() - 0.5) * 3, py - 3 - rnd() * 3);
        ctx.stroke();
      }
      if (kind === "undergrowth" && rnd() > 0.5) {
        ctx.fillStyle = shade(base, -0.18);
        ctx.beginPath();
        ctx.ellipse(x + rnd() * CELL, y + rnd() * CELL, 4 + rnd() * 3, 2.5 + rnd() * 2, rnd() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case "thicket":
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = shade(base, rnd() * 0.3 - 0.2);
        ctx.beginPath();
        ctx.ellipse(x + rnd() * CELL, y + rnd() * CELL, 4 + rnd() * 4, 3 + rnd() * 3, rnd() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case "dirt":
    case "mud":
    case "gravel":
    case "rock":
      for (let i = 0; i < (kind === "gravel" ? 7 : 3); i++) {
        ctx.fillStyle = rnd() > 0.5 ? shade(base, 0.14) : shade(base, -0.2);
        const s = 1 + rnd() * (kind === "gravel" ? 1.8 : 1.2);
        ctx.fillRect(x + rnd() * CELL, y + rnd() * CELL, s, s);
      }
      break;
    case "water":
      ctx.strokeStyle = alpha("#bfe3ea", 0.22);
      ctx.lineWidth = 1;
      ctx.beginPath();
      const px = x + rnd() * CELL;
      const py = y + rnd() * CELL;
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + 5, py - 2, px + 10, py);
      ctx.stroke();
      break;
    case "planks":
      ctx.strokeStyle = shade(base, -0.4);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y + 10);
      ctx.lineTo(x + CELL, y + 10);
      ctx.stroke();
      break;
    case "concrete":
    case "floor":
      ctx.strokeStyle = shade(base, -0.18);
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, CELL, CELL);
      break;
  }
}

export function paintGround(spec, built) {
  const { nav, terrain, buildings, trees, boulders } = built;
  const c = canvas(spec.width, spec.height);
  const ctx = c.getContext("2d");
  const rnd = seeded(spec.seed ?? 1);

  for (let cy = 0; cy < nav.rows; cy++) {
    for (let cx = 0; cx < nav.cols; cx++) {
      const x = cx * CELL;
      const y = cy * CELL;
      const kind = terrain.kindAt(x + 10, y + 10);
      const base = terrainKinds[kind].color;
      const n = noise2(cx * 0.7, cy * 0.7, 3) - 0.5;
      ctx.fillStyle = shade(base, n * 0.16);
      ctx.fillRect(x, y, CELL, CELL);
      detail(ctx, kind, x, y, rnd, base);
    }
  }
  // Soften the seams between kinds with blobs of each side's colour spilled over the border
  for (let cy = 0; cy < nav.rows; cy++) {
    for (let cx = 0; cx < nav.cols; cx++) {
      const kind = terrain.kindAt(cx * CELL + 10, cy * CELL + 10);
      if (["floor", "concrete", "planks"].includes(kind)) continue;
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const other = terrain.kindAt((cx + dx) * CELL + 10, (cy + dy) * CELL + 10);
        if (other === kind || ["floor", "concrete", "planks"].includes(other)) continue;
        for (let i = 0; i < 4; i++) {
          const along = rnd() * CELL;
          const px = (cx + dx) * CELL + (dx ? 0 : along) + (dx ? (rnd() - 0.6) * 8 : 0);
          const py = (cy + dy) * CELL + (dy ? 0 : along) + (dy ? (rnd() - 0.6) * 8 : 0);
          ctx.fillStyle = alpha(terrainKinds[kind].color, 0.9);
          ctx.beginPath();
          ctx.ellipse(px, py, 3 + rnd() * 5, 3 + rnd() * 5, rnd() * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  for (const b of boulders) paintBoulder(ctx, b, rnd);
  for (const c2 of spec.cover ?? []) paintCover(ctx, c2, rnd);
  for (const f of spec.fences ?? []) paintFence(ctx, f);
  for (const b of buildings) paintBuilding(ctx, b, nav);
  for (const p of spec.props ?? []) paintProp(ctx, p);
  for (const t of trees) paintTrunk(ctx, t);
  paintCompoundSigns(ctx, spec);
  return c;
}

function paintBoulder(ctx, b, rnd) {
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(b.x + 3, b.y + 5, b.r + 3, b.r * 0.9 + 2, 0, 0, Math.PI * 2);
  ctx.globalAlpha = 0.35;
  ctx.fill();
  ctx.globalAlpha = 1;
  const g = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.4, 2, b.x, b.y, b.r + 2);
  g.addColorStop(0, "#a8a79c");
  g.addColorStop(0.6, "#77766c");
  g.addColorStop(1, "#4d4c46");
  ctx.fillStyle = g;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, b.r, b.r * 0.92, rnd() * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(b.x - b.r * 0.2, b.y - b.r * 0.1);
  ctx.lineTo(b.x + b.r * 0.2, b.y + b.r * 0.35);
  ctx.stroke();
}

function box(ctx, x, y, w, h, fill, line = 1.4) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fillRect(x, y, w, 3);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fillRect(x, y + h - 3, w, 3);
  ctx.strokeStyle = INK;
  ctx.lineWidth = line;
  ctx.strokeRect(x, y, w, h);
}

function paintCover(ctx, c, rnd) {
  const x = Math.round(c.x / CELL) * CELL;
  const y = Math.round(c.y / CELL) * CELL;
  const w = Math.max(CELL, Math.round(c.w / CELL) * CELL);
  const h = Math.max(CELL, Math.round(c.h / CELL) * CELL);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fillRect(x + 3, y + 5, w, h);
  switch (c.kind) {
    case "sandbags":
      for (let i = 0; i < Math.floor(w / 14); i++) {
        for (let r = 0; r < Math.max(1, Math.floor(h / 11)); r++) {
          ctx.fillStyle = shade("#a8946a", rnd() * 0.2 - 0.1);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(x + 7 + i * 14 + (r % 2) * 5, y + 6 + r * 10, 7.5, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      break;
    case "truck":
      box(ctx, x, y, w, h, "#4d5a3a");
      box(ctx, x + w - 28, y + 3, 25, h - 6, "#3a4430");
      ctx.fillStyle = "#a9c2a0";
      ctx.fillRect(x + w - 8, y + 6, 4, h - 12);
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      for (let i = 0; i < 4; i++) ctx.fillRect(x + 6 + i * 16, y + 4, 2, h - 8);
      break;
    case "crates":
      box(ctx, x, y, w, h, "#7a5c3a");
      ctx.strokeStyle = shade("#7a5c3a", -0.45);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + 3);
      ctx.lineTo(x + w - 3, y + h - 3);
      ctx.moveTo(x + w - 3, y + 3);
      ctx.lineTo(x + 3, y + h - 3);
      ctx.stroke();
      break;
    case "barrels":
      ctx.fillStyle = "#4a5a6a";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      for (const [ox, oy] of [[11, 11], [29, 14]]) {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.2)";
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = INK;
      }
      break;
    case "tent":
      box(ctx, x, y, w, h, "#5a6048");
      ctx.strokeStyle = shade("#5a6048", -0.4);
      ctx.beginPath();
      ctx.moveTo(x, y + h / 2);
      ctx.lineTo(x + w, y + h / 2);
      ctx.stroke();
      break;
    case "log":
      ctx.fillStyle = "#6a4a30";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect?.(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();
      break;
    default:
      box(ctx, x, y, w, h, "#6a6a62");
  }
  ctx.restore();
}

function paintFence(ctx, f) {
  const len = Math.hypot(f.x2 - f.x1, f.y2 - f.y1);
  const ux = (f.x2 - f.x1) / len;
  const uy = (f.y2 - f.y1) / len;
  const gaps = f.gaps ?? [];
  const inGap = (d) => {
    const along = f.x1 === f.x2 ? f.y1 + uy * d : f.x1 + ux * d;
    return gaps.some((g) => Math.abs(along - g.at) < g.w / 2);
  };
  ctx.lineCap = "butt";
  for (let d = 0; d < len; d += 4) {
    if (inGap(d)) continue;
    const x = f.x1 + ux * d;
    const y = f.y1 + uy * d;
    ctx.fillStyle = "rgba(20,24,24,0.55)";
    ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
    if (d % 40 === 0) {
      ctx.fillStyle = "#2a2d2a";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
      ctx.strokeRect(x - 2.5, y - 2.5, 5, 5);
    }
  }
  ctx.strokeStyle = "rgba(180,190,185,0.35)";
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 3]);
  let drawing = false;
  for (let d = 0; d <= len; d += 4) {
    const x = f.x1 + ux * d;
    const y = f.y1 + uy * d;
    if (inGap(d)) {
      drawing = false;
      continue;
    }
    if (!drawing) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      drawing = true;
    } else {
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
  }
  ctx.setLineDash([]);
}

function paintBuilding(ctx, b, nav) {
  // walls: every blocked cell inside the building's footprint
  for (let cy = nav.cellOf(b.y); cy <= nav.cellOf(b.y + b.h - 1); cy++) {
    for (let cx = nav.cellOf(b.x); cx <= nav.cellOf(b.x + b.w - 1); cx++) {
      if (nav.blocked[nav.idx(cx, cy)] !== 1) continue;
      const x = cx * CELL;
      const y = cy * CELL;
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(x + 3, y + 5, CELL, CELL);
      ctx.fillStyle = "#4a4e46";
      ctx.fillRect(x, y, CELL, CELL);
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(x, y, CELL, 3);
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(x, y + CELL - 4, CELL, 4);
    }
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.strokeRect(b.x + CELL, b.y + CELL, b.w - CELL * 2, b.h - CELL * 2);
}

function paintProp(ctx, p) {
  if (p.kind === "wreck") {
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.fillRect(p.x - 18, p.y - 8, 40, 28);
    box(ctx, p.x - 22, p.y - 14, 36, 26, "#5a5f4a");
    ctx.strokeStyle = shade("#5a5f4a", -0.5);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(p.x - 20, p.y - 12);
    ctx.lineTo(p.x + 10, p.y + 8);
    ctx.stroke();
    ctx.fillStyle = alpha("#c9c8b6", 0.7);
    ctx.beginPath();
    ctx.ellipse(p.x + 26, p.y + 6, 20, 11, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === "floodpole") {
    ctx.fillStyle = "#2a2d2a";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function paintTrunk(ctx, t) {
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(t.x + 3, t.y + 4, 8, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#4a3624";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(t.x, t.y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function paintCompoundSigns(ctx, spec) {
  // lamp posts / flood poles for every floodlight, and the helipad marking at the landing zone
  for (const l of spec.lights ?? []) {
    if (l.kind !== "floodlight") continue;
    ctx.fillStyle = "#2a2d2a";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(l.x, l.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffeec0";
    ctx.beginPath();
    ctx.arc(l.x, l.y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  const lz = spec.extraction;
  if (lz) {
    ctx.strokeStyle = "rgba(240,235,200,0.75)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(lz.x, lz.y, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = "bold 40px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(240,235,200,0.75)";
    ctx.fillText("H", lz.x, lz.y + 2);
  }
  const campfire = (spec.lights ?? []).find((l) => l.kind === "campfire");
  if (campfire) {
    ctx.fillStyle = "#2a2018";
    ctx.beginPath();
    ctx.arc(campfire.x, campfire.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f2a33a";
    ctx.beginPath();
    ctx.arc(campfire.x, campfire.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.arc(campfire.x, campfire.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// What is drawn over people: tree crowns and thicket foliage, translucent so you can still see yourself under them
export function paintCanopy(spec, built) {
  const { nav, terrain, trees } = built;
  const c = canvas(spec.width, spec.height);
  const ctx = c.getContext("2d");
  const rnd = seeded((spec.seed ?? 1) + 5);
  const greens = ["#1f3a1f", "#2c4a26", "#35592c", "#3f6a33"];
  for (const t of trees) {
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(t.x + 4, t.y + 6, t.r * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.58;
    const lobes = 7 + Math.floor(t.r / 14);
    for (let i = 0; i < lobes; i++) {
      const a = (i / lobes) * Math.PI * 2 + rnd();
      const d = t.r * (0.35 + rnd() * 0.45);
      ctx.fillStyle = greens[Math.floor(rnd() * greens.length)];
      ctx.beginPath();
      ctx.arc(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, t.r * (0.34 + rnd() * 0.2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = greens[2];
    ctx.beginPath();
    ctx.arc(t.x - 4, t.y - 4, t.r * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Thicket: leafy clumps over every thicket cell
  ctx.globalAlpha = 0.62;
  for (let cy = 0; cy < nav.rows; cy++) {
    for (let cx = 0; cx < nav.cols; cx++) {
      if (terrain.kindAt(cx * CELL + 10, cy * CELL + 10) !== "thicket") continue;
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = greens[Math.floor(rnd() * greens.length)];
        ctx.beginPath();
        ctx.ellipse(cx * CELL + rnd() * CELL, cy * CELL + rnd() * CELL, 6 + rnd() * 6, 5 + rnd() * 5, rnd() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
  return c;
}
