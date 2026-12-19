import { canvas, register, registerLight } from "./paint.js";
import { registerCharacters } from "./characterArt.js";
import { palette } from "../../../data/stealth/VisualStyle.js";

// Procedural textures drawn with canvas, so the prototype needs no external assets. People are in
// characterArt.js and the world in mapArt.js; this registers the small things in between.

function pickupBox() {
  const c = canvas(28, 28);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fillRect(7, 9, 16, 14);
  ctx.fillStyle = "#6a7a52";
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 1.6;
  ctx.fillRect(5, 6, 16, 14);
  ctx.strokeRect(5, 6, 16, 14);
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.fillRect(5, 6, 16, 3);
  ctx.fillStyle = palette.amber;
  ctx.fillRect(11, 11, 4, 4);
  return c;
}

function terminal() {
  const c = canvas(40, 40);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fillRect(9, 12, 26, 20);
  ctx.fillStyle = "#2a2d2a";
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 1.6;
  ctx.fillRect(6, 8, 26, 20);
  ctx.strokeRect(6, 8, 26, 20);
  ctx.fillStyle = "#0e1a14";
  ctx.fillRect(9, 11, 20, 11);
  ctx.fillStyle = "#7ed99a";
  for (let i = 0; i < 4; i++) ctx.fillRect(11, 13 + i * 2.4, 6 + ((i * 5) % 9), 1.2);
  ctx.fillStyle = "#4a4e46";
  ctx.fillRect(9, 24, 20, 2);
  return c;
}

function vignette(w, h) {
  const c = canvas(w, h);
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(w / 2, h / 2, h * 0.5, w / 2, h / 2, h * 1.0);
  grad.addColorStop(0, "rgba(3,6,6,0)");
  grad.addColorStop(1, "rgba(3,6,6,0.5)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  return c;
}

// One soft, irregular puff of mist: a few overlapping radial blobs, so no two particles read as the same circle
function mistPuff(seed) {
  const c = canvas(128, 128);
  const ctx = c.getContext("2d");
  let k = seed * 9301 + 49297;
  const rnd = () => (k = (k * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 6; i++) {
    const x = 40 + rnd() * 48;
    const y = 46 + rnd() * 36;
    const r = 26 + rnd() * 22;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(226,238,230,0.55)");
    g.addColorStop(0.55, "rgba(214,230,222,0.22)");
    g.addColorStop(1, "rgba(210,226,218,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  return c;
}

export function generateTextures(gameWidth = 1280, gameHeight = 720) {
  registerCharacters();
  register("pickup_box", pickupBox());
  register("terminal", terminal());
  registerLight("vignette", vignette(gameWidth, gameHeight));
  for (let i = 0; i < 3; i++) registerLight(`mist_${i}`, mistPuff(i + 1));
}
