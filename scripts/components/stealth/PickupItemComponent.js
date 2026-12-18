// Something lying on the ground to take: a key into data/stealth/Weapons.js `pickups`.
export class PickupItemComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.pickup = data.pickup ?? "pistol";
  }
}
