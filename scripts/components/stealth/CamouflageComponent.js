// The suit. `match` is how well it has taken on the ground; `color` is what is drawn inside the outline.
export class CamouflageComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.match = 0.6; // 0..1, see data/stealth/Stealth.js camo
    this.color = { r: 89, g: 113, b: 58 }; // the colour currently shown, easing towards the terrain's
    this.terrain = "grass"; // the ground kind under the player this tick
    this.lastTerrain = "grass";
    this.hide = 0; // 0..1: how hidden they are (HideSystem logic lives in ExposureSystem)
  }
}
