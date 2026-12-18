import { Stealth } from "./level-stealth.js";

BasicGame.Boot = function (game) {};

BasicGame.Boot.prototype = {
  init: function () {
    this.game.stage.smoothed = false;
  },

  // Everything is painted procedurally (see utils/stealth/textures.js, characterArt.js, mapArt.js), so there is nothing to load
  preload: function () {
    this.load.image("pixelWhite", "assets/_pixel_white.png");
  },

  create: function () {
    game.stage.backgroundColor = "#0b120d";
    this.scale.scaleMode = Phaser.ScaleManager.SHOW_ALL; // scale the canvas to fit the whole window
    this.world.setBounds(0, 0, 3200, 2400);
    this.time.advancedTiming = true;
    game.camera.roundPx = false; // stops the sprite from jittering
    game.state.start("Stealth");
  },
};

window.onload = function () {
  game.state.add("Boot", BasicGame.Boot);
  game.state.add("Stealth", Stealth);
  game.state.start("Boot");
};
