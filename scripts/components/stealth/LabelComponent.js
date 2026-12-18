export class LabelComponent {
  constructor(entity, data = {}) {
    this.entity = entity;
    this.color = data.color ?? "#e8edf2";
    this.text = data.text ?? "";
  }
}
