import { ServiceLocator } from "./services/ServiceLocator.js";
import { initialiseSpriteLayers } from "./system/utils/spriteLayers.js";
import { createStealthWorld } from "./stealth-world.js";
import { outpost } from "./data/stealth/maps/Outpost.js";

// The Canopy level. A Phaser state (create/update/shutdown); all wiring lives in stealth-world.js so the same
// world also runs headless in tests.
export class Stealth {
  create() {
    game.stage.backgroundColor = "#0b120d";
    const params = new URLSearchParams(window.location.search);
    game.world.setBounds(0, 0, outpost.width, outpost.height);
    initialiseSpriteLayers();
    this.ready = false;
    const seed = params.has("seed") ? Number(params.get("seed")) : undefined;
    this.world = createStealthWorld({ seed });
    BasicGame.stealth = this.world; // handy in the browser console
    BasicGame.service = ServiceLocator;
    const sprite = this.world.player.getComponent("SpriteComponent").sprite;
    game.camera.follow(sprite, Phaser.Camera.FOLLOW_LOCKON, 0.12, 0.12);
    this.restartKey = game.input.keyboard.addKey(Phaser.KeyCode.R);
    this.ready = true;
  }

  update() {
    if (!this.ready) return;
    const real = Math.min(game.time.elapsed / 1000, 0.05);
    this.world.step(real);
    if (this.world.run().status !== "playing" && this.restartKey.isDown) {
      this.ready = false;
      game.state.start("Stealth");
    }
  }

  shutdown() {
    ServiceLocator.shutDown();
  }
}
