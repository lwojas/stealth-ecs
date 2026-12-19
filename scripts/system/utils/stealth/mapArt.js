import { terrainKinds } from "../../../data/stealth/Terrain.js";
import { palette } from "../../../data/stealth/VisualStyle.js";
import { canvas, seeded, shade, alpha } from "./paint.js";
import { noise2 } from "./mapBuilder.js";

// Paints the world: the ground from the terrain grid, then structures and props, and separately the foliage that
// is drawn over people (tree crowns, thickets). Everything is procedural and deterministic from the map seed.
// Pure presentation: nothing in gameplay reads these pixels; they are drawn from the same grid gameplay reads.

const CELL = 20;
const INK = palette.ink;

// A three-blade tuft, inked: the flat, readable grass mark the characters' style calls for
function tuft(ctx, x, y, base, rnd, big = 1) {
  const h = (3 + rnd() * 2) * big;
  ctx.lineCap = "round";
  for (const [dx, lean, k] of [[-1.8, -1.4, -0.3], [0, 0.2, 0.18], [1.8, 1.4, -0.3]]) {
    ctx.strokeStyle = shade(base, -0.28); // a darker green of the ground itself, not ink
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x + dx, y);
    ctx.lineTo(x + dx + lean, y - h);
    ctx.stroke();
    ctx.strokeStyle = shade(base, k > 0 ? 0.1 : 0.03);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x + dx, y);
    ctx.lineTo(x + dx + lean, y - h);
    ctx.stroke();
  }
  ctx.lineCap = "butt";
}

function leaf(ctx, x, y, ang, len, fill, line = alpha(INK, 0.28)) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = fill;
  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-len, 0);
  ctx.quadraticCurveTo(0, -len * 0.55, len, 0);
  ctx.quadraticCurveTo(0, len * 0.55, -len, 0);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function detail(ctx, kind, x, y, rnd, base) {
  switch (kind) {
    case "grass":
      for (let i = 0; i < 2; i++) if (rnd() > 0.6) tuft(ctx, x + 4 + rnd() * 12, y + 8 + rnd() * 10, base, rnd);
      break;
    case "undergrowth":
      if (rnd() > 0.45) tuft(ctx, x + 4 + rnd() * 12, y + 8 + rnd() * 10, shade(base, -0.05), rnd, 1.2);
      if (rnd() > 0.75) leaf(ctx, x + 5 + rnd() * 10, y + 5 + rnd() * 10, rnd() * 3, 4.5, shade(base, 0.06), shade(base, -0.3));
      break;
    case "thicket":
      break; // the bushes themselves are drawn over the top (paintCanopy)
    case "dirt":
    case "mud":
    case "gravel":
    case "rock":
      for (let i = 0; i < (kind === "gravel" ? 4 : 2); i++) {
        const s = 1.4 + rnd() * (kind === "gravel" ? 1.8 : 1.2);
        const px = x + rnd() * (CELL - 3);
        const py = y + rnd() * (CELL - 3);
        ctx.fillStyle = shade(base, -0.3);
        ctx.fillRect(px - 0.5, py - 0.5, s + 1, s + 1);
        ctx.fillStyle = rnd() > 0.5 ? shade(base, 0.12) : shade(base, -0.1);
        ctx.fillRect(px, py, s, s);
      }
      break;
    case "water":
      ctx.strokeStyle = alpha("#d6f0f2", 0.5);
      ctx.lineWidth = 1.2;
      if (rnd() > 0.45) {
        const px = x + 2 + rnd() * 8;
        const py = y + 4 + rnd() * 12;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(px + 4, py - 2.5, px + 8, py);
        ctx.stroke();
      }
      break;
    case "planks":
      ctx.strokeStyle = shade(base, -0.5);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y + 10);
      ctx.lineTo(x + CELL, y + 10);
      ctx.stroke();
      break;
    case "concrete":
    case "floor":
      ctx.strokeStyle = shade(base, -0.22);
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
      const n = Math.round((noise2(cx * 0.5, cy * 0.5, 3) - 0.5) * 5) / 5; // a few flat steps, not a smooth wash
      ctx.fillStyle = shade(base, n * 0.14);
      ctx.fillRect(x, y, CELL, CELL);
      detail(ctx, kind, x, y, rnd, base);
    }
  }
  // Inked edges where the ground changes character (a path, a stream bank, a patch of mud or rock)
  const edgy = new Set(["dirt", "mud", "rock", "water", "gravel"]);
  ctx.lineCap = "butt";
  for (let cy = 0; cy < nav.rows; cy++) {
    for (let cx = 0; cx < nav.cols; cx++) {
      const kind = terrain.kindAt(cx * CELL + 10, cy * CELL + 10);
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const other = terrain.kindAt((cx + dx) * CELL + 10, (cy + dy) * CELL + 10);
        if (other === kind || !edgy.has(kind) || ["floor", "concrete", "planks", "thicket"].includes(other)) continue;
        if (edgy.has(other) && kind !== "water" && other !== "water") continue;
        const x = cx * CELL;
        const y = cy * CELL;
        ctx.strokeStyle = alpha(INK, kind === "water" ? 0.55 : 0.4);
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (dx === 1) { ctx.moveTo(x + CELL - 1, y); ctx.lineTo(x + CELL - 1, y + CELL); }
        if (dx === -1) { ctx.moveTo(x + 1, y); ctx.lineTo(x + 1, y + CELL); }
        if (dy === 1) { ctx.moveTo(x, y + CELL - 1); ctx.lineTo(x + CELL, y + CELL - 1); }
        if (dy === -1) { ctx.moveTo(x, y + 1); ctx.lineTo(x + CELL, y + 1); }
        ctx.stroke();
      }
    }
  }

  for (const b of boulders) paintBoulder(ctx, b, rnd);
  for (const c2 of spec.cover ?? []) paintCover(ctx, c2, rnd);
  for (const f of spec.fences ?? []) paintFence(ctx, f);
  for (const b of buildings) paintBuilding(ctx, b, nav);
  for (const p of spec.props ?? []) paintProp(ctx, p);
  for (const t of trees) {
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath();
    ctx.ellipse(t.x + t.r * 0.3, t.y + t.r * 0.12, t.r * 0.8, t.r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  paintCompoundSigns(ctx, spec);
  return c;
}

function paintBoulder(ctx, b, rnd) {
  const lift = b.r * 0.38; // steep view: a block you see the south face of
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(b.x + 4, b.y + lift + 4, b.r + 4, b.r * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  // south face
  ctx.fillStyle = "#4f4e48";
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + lift, b.r, b.r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // lit top, offset north, with a faceted outline
  const pts = [];
  const n = 9;
  const seed = rnd() * 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = b.r * (0.86 + 0.14 * Math.sin(a * 3 + seed));
    pts.push([b.x + Math.cos(a) * rr, b.y - lift * 0.2 + Math.sin(a) * rr * 0.82]);
  }
  ctx.fillStyle = "#8d8c80";
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#b3b2a4"; // the lit upper-left facet
  ctx.beginPath();
  ctx.moveTo(pts[5][0], pts[5][1]);
  ctx.lineTo(pts[6][0], pts[6][1]);
  ctx.lineTo(pts[7][0], pts[7][1]);
  ctx.lineTo(pts[8][0], pts[8][1]);
  ctx.lineTo(b.x - b.r * 0.1, b.y - b.r * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(b.x + b.r * 0.1, b.y - b.r * 0.1);
  ctx.lineTo(b.x + b.r * 0.4, b.y + b.r * 0.35);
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

// ---- foliage: drawn like the characters and buildings: ink outline, three tones lit from the top-left, and a steep
// view in which a tall thing shows its south face. A tree is a trunk you see the base of, with the crown raised
// above it (north on screen) as a cluster of scalloped, outlined leaf masses. Bushes are the same, smaller.

const LEAF = { dark: "#1d3a22", base: "#2f5a2c", mid: "#3d7035", lit: "#5a9444" };

// One foliage mass from overlapping lobes: all lobes stroked in ink first, then filled, so the lobes read as one
// outlined silhouette; then shaded by clipping to that silhouette (dark underside, lit top-left), then leaf marks.
function foliageMass(ctx, cx, cy, r, rnd, lobes, tones = LEAF, outline = 3.2) {
  const parts = [];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + rnd() * 0.6;
    const d = r * (0.38 + rnd() * 0.22);
    parts.push({ x: cx + Math.cos(a) * d * 1.08, y: cy + Math.sin(a) * d * 0.78, r: r * (0.42 + rnd() * 0.14) });
  }
  parts.push({ x: cx, y: cy, r: r * 0.62 });
  const path = () => {
    for (const p of parts) {
      ctx.moveTo(p.x + p.r, p.y);
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    }
  };
  ctx.lineJoin = "round";
  ctx.strokeStyle = outline < 3 ? alpha(INK, 0.55) : INK;
  ctx.lineWidth = outline;
  ctx.beginPath();
  path();
  ctx.stroke();
  ctx.fillStyle = tones.base;
  ctx.beginPath();
  path();
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  path();
  ctx.clip();
  // shade: the underside and right edge, then a lit cap towards the light
  ctx.fillStyle = tones.dark;
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.32, cy + r * 0.5, r * 1.1, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = tones.base;
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.05, cy + r * 0.12, r * 0.92, r * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = tones.mid;
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.18, cy - r * 0.2, r * 0.68, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // leaves: pointed clusters, lit ones towards the top-left, dark ones low and right
  for (let i = 0; i < Math.round(r * 0.9); i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * r * 0.85;
    const lx = cx + Math.cos(a) * d;
    const ly = cy + Math.sin(a) * d * 0.85;
    const litness = (-(lx - cx) - (ly - cy)) / (r * 1.4);
    leaf(ctx, lx, ly, -1.2 + rnd() * 2.4 - (litness > 0 ? 0.4 : -0.4), 2.6 + rnd() * 2.2, litness > 0.1 ? tones.lit : litness > -0.25 ? tones.mid : tones.dark, alpha(tones.dark, 0.5));
  }
  // clump seams: a few inked arcs that split the mass into leaf clusters
  ctx.strokeStyle = alpha(tones.dark, 0.55);
  ctx.lineWidth = 1.3;
  for (const p of parts.slice(0, 3)) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 0.92, 0.3, 1.9);
    ctx.stroke();
  }
  ctx.restore();
}

function stamp(target, source, x, y, a = 1) {
  target.globalAlpha = a;
  target.drawImage(source, Math.round(x), Math.round(y));
  target.globalAlpha = 1;
}

function treeSprite(t, rnd) {
  const R = t.r;
  const crownR = R * 0.82;
  const w = Math.ceil(R * 2.6);
  const h = Math.ceil(R * 3.2);
  const c = canvas(w, h);
  const ctx = c.getContext("2d");
  const cx = w / 2;
  const baseY = h - 14; // where the trunk meets the ground
  const crownY = baseY - R * 1.0;
  // trunk: a cylinder seen from above and in front. Its foot is the near half of an ellipse lying on the ground,
  // so the base curves towards the viewer instead of ending in a flat line; the roots flare out along that curve.
  const tw = 5.5 + R * 0.06;
  const top = crownY + crownR * 0.2;
  const foot = (rx) => rx * 0.46; // vertical radius of a ground-plane ellipse of half-width rx
  const fx = tw + 6; // the flare at the foot
  ctx.fillStyle = "rgba(0,0,0,0.28)"; // contact shadow where it meets the ground
  ctx.beginPath();
  ctx.ellipse(cx + 3, baseY + 2, fx + 4, foot(fx + 4), 0, 0, Math.PI * 2);
  ctx.fill();
  const trunk = () => {
    ctx.beginPath();
    ctx.moveTo(cx - tw, top);
    ctx.lineTo(cx + tw, top);
    ctx.quadraticCurveTo(cx + tw + 1, baseY - 8, cx + fx, baseY); // right flare
    ctx.ellipse(cx, baseY, fx, foot(fx), 0, 0, Math.PI, false); // the rounded foot: right to left along the front
    ctx.quadraticCurveTo(cx - tw - 1, baseY - 8, cx - tw, top); // left flare
    ctx.closePath();
  };
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillStyle = "#4a3624";
  trunk();
  ctx.fill();
  ctx.save();
  trunk();
  ctx.clip();
  ctx.fillStyle = "#6e5236"; // lit left side
  ctx.fillRect(cx - fx - 2, top, fx * 0.95, baseY - top + foot(fx) + 3);
  ctx.fillStyle = "#2f2216"; // shaded right side
  ctx.fillRect(cx + tw * 0.2, top, fx + 4, baseY - top + foot(fx) + 3);
  // shade wraps under the curve of the foot
  ctx.fillStyle = alpha("#05070a", 0.28);
  ctx.beginPath();
  ctx.ellipse(cx, baseY + foot(fx) * 0.55, fx + 2, foot(fx) * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  // bark lines follow the cylinder
  ctx.strokeStyle = alpha(INK, 0.4);
  ctx.lineWidth = 1;
  for (const k of [-0.55, 0, 0.5]) {
    ctx.beginPath();
    ctx.moveTo(cx + tw * k, top + 3);
    ctx.quadraticCurveTo(cx + tw * k * 1.1, baseY - 10, cx + fx * k * 1.05, baseY + foot(fx) * 0.8);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  trunk();
  ctx.stroke();
  // crown, raised above the trunk
  foliageMass(ctx, cx, crownY, crownR, rnd, 7 + Math.floor(R / 16), LEAF);
  // the underside of the crown, where it overhangs the trunk, falls into shade
  ctx.fillStyle = alpha("#0b1a0e", 0.5);
  ctx.beginPath();
  ctx.ellipse(cx, crownY + crownR * 0.78, crownR * 0.62, crownR * 0.2, 0, 0, Math.PI);
  ctx.fill();
  return { c, ox: w / 2, oy: baseY, crownY: crownY - baseY, crownR };
}

function bushSprite(rnd, size) {
  const w = Math.ceil(size * 2.8);
  const h = Math.ceil(size * 2.6);
  const c = canvas(w, h);
  const ctx = c.getContext("2d");
  const cx = w / 2;
  const cy = h * 0.52;
  // a low mass sitting on a small shadow, with a short south face under it
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.ellipse(cx + 2, cy + size * 0.85, size * 1.05, size * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  foliageMass(ctx, cx, cy, size, rnd, 5, { dark: "#1c3820", base: "#2c5a2a", mid: "#33642f", lit: "#4a8239" }, 2);
  return { c, ox: w / 2, oy: cy };
}

// What is drawn over people: tree crowns and thicket bushes, translucent so you can still see yourself under them
export function paintCanopy(spec, built) {
  const { nav, terrain, trees } = built;
  const c = canvas(spec.width, spec.height);
  const ctx = c.getContext("2d");
  const rnd = seeded((spec.seed ?? 1) + 5);

  // Bushes: a few variants stamped over every thicket cell, back to front so the southern ones overlap the northern
  const variants = [0, 1, 2, 3, 4].map((i) => bushSprite(seeded(40 + i), 15 + (i % 3) * 3));
  const bushes = [];
  for (let cy = 0; cy < nav.rows; cy++) {
    for (let cx = 0; cx < nav.cols; cx++) {
      if (terrain.kindAt(cx * CELL + 10, cy * CELL + 10) !== "thicket") continue;
      if (rnd() > 0.55) continue;
      bushes.push({ x: cx * CELL + 4 + rnd() * 12, y: cy * CELL + 4 + rnd() * 12, v: variants[Math.floor(rnd() * variants.length)] });
    }
  }
  bushes.sort((a, b) => a.y - b.y);
  for (const b of bushes) stamp(ctx, b.v.c, b.x - b.v.ox, b.y - b.v.oy, 0.86);

  const sorted = [...trees].sort((a, b) => a.y - b.y);
  for (const t of sorted) {
    const s = treeSprite(t, seeded(Math.floor(t.x * 7 + t.y)));
    stamp(ctx, s.c, t.x - s.ox, t.y - s.oy, 0.9);
  }
  return c;
}
