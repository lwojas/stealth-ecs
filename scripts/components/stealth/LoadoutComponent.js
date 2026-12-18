// What an actor can switch between. Slot 0 is the tranquilliser; the slot at `active` is the one
// WeaponHolderComponent currently shows. Intent and wheel state live here so the HUD reads one place.
export class LoadoutComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.slots = structuredClone(data.slots ?? [{ weaponId: null, mag: 0, reserve: 0 }]);
    this.active = data.active ?? 0;
    this.spare = structuredClone(data.spare ?? {}); // ammo for weapons not carried yet
    this.attachments = { suppressor: false, suppressorFitted: true }; // carried / currently fitted
    this.wantsSlot = null;
    this.wantsToggleSuppressor = false;
    this.wheelOpen = false;
    this.wheelHover = null;
  }
}
