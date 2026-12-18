export class WeaponHolderComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.weaponId = data.weaponId ?? null;
    this.mag = data.mag ?? 0;
    this.reserve = data.reserve ?? 0;
    this.cooldown = 0;
    this.reload = 0;
    this.raised = false; // weapon pointed at something
    this.raisedUntil = 0;
    this.silenced = false; // a suppressor is fitted to the weapon in hand
  }
}
