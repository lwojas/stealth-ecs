import { System } from "../System.js";
import { lighting } from "../../data/stealth/Lighting.js";
import { spriteLayers } from "../utils/spriteLayers.js";
import { canvas } from "../utils/stealth/paint.js";
import { svc } from "../utils/stealth/world.js";

// The darkness you can see is the darkness guards are subject to: one translucent cell per nav cell, alpha from
// the same Illumination grid perception reads (shade under trees, deep jungle, indoors), stretched over the world with
// smoothing. A shot-out floodlight makes the area darker on screen and in the detection maths in the same frame.
export class LightLevelFxSystem extends System {
  constructor(width, height) {
    super();
    const il = svc("Illumination");
    this.il = il;
    this.cols = il.cols;
    this.rows = il.rows;
    this.canvas = canvas(this.cols, this.rows);
    this.ctx = this.canvas.getContext("2d");
    this.image = this.ctx.createImageData(this.cols, this.rows);
    game.cache.addImage("light_level", "", this.canvas);
    this.sprite = game.add.sprite(0, 0, "light_level");
    this.sprite.smoothed = true; // bilinear: soft edges, not 20px squares
    this.sprite.width = width;
    this.sprite.height = height;
    spriteLayers.lighting.add(this.sprite);
    this.revision = -1;
    this.timer = 0;
  }

  update(dt) {
    this.timer -= dt;
    if (this.revision === this.il.revision && this.timer > 0) return;
    this.timer = 0.5;
    this.revision = this.il.revision;
    const [r, g, b] = lighting.overlay.color.split(",").map(Number);
    const data = this.image.data;
    for (let cy = 0; cy < this.rows; cy++) {
      for (let cx = 0; cx < this.cols; cx++) {
        const level = this.il.levelAt(this.il.nav.centerOf(cx), this.il.nav.centerOf(cy));
        const i = (cy * this.cols + cx) * 4;
        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
        data[i + 3] = Math.round(255 * (1 - level) * lighting.overlay.strength);
      }
    }
    this.ctx.putImageData(this.image, 0, 0);
    this.sprite.loadTexture("light_level"); // refreshes the texture from the canvas
    this.sprite.smoothed = true;
    this.sprite.width = this.cols * this.il.cell;
    this.sprite.height = this.rows * this.il.cell;
  }
}
