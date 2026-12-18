import { InputComponent } from "../components/tags/InputComponent.js";
import { PlayerComponent } from "../components/tags/PlayerComponent.js";
import { SpriteComponent } from "../components/SpriteComponent.js";
import { CameraFollowComponent } from "../components/CameraFollowComponent.js";
import { HealthComponent } from "../components/HealthComponent.js";
import { Position } from "../components/TestComponents.js";
import { ActorComponent } from "../components/stealth/ActorComponent.js";
import { AimComponent } from "../components/stealth/AimComponent.js";
import { AlertComponent } from "../components/stealth/AlertComponent.js";
import { BodyComponent } from "../components/stealth/BodyComponent.js";
import { CamouflageComponent } from "../components/stealth/CamouflageComponent.js";
import { ExposureComponent } from "../components/stealth/ExposureComponent.js";
import { GuardComponent } from "../components/stealth/GuardComponent.js";
import { HearingComponent } from "../components/stealth/HearingComponent.js";
import { HittableComponent } from "../components/stealth/HittableComponent.js";
import { InteractableComponent } from "../components/stealth/InteractableComponent.js";
import { InteractorComponent } from "../components/stealth/InteractorComponent.js";
import { LabelComponent } from "../components/stealth/LabelComponent.js";
import { LightSourceComponent } from "../components/stealth/LightSourceComponent.js";
import { LoadoutComponent } from "../components/stealth/LoadoutComponent.js";
import { MoveComponent } from "../components/stealth/MoveComponent.js";
import { ObjectiveMarkerComponent } from "../components/stealth/ObjectiveMarkerComponent.js";
import { PatrolRouteComponent } from "../components/stealth/PatrolRouteComponent.js";
import { PathFollowComponent } from "../components/stealth/PathFollowComponent.js";
import { PickupItemComponent } from "../components/stealth/PickupItemComponent.js";
import { PrecisionComponent } from "../components/stealth/PrecisionComponent.js";
import { RunStateComponent } from "../components/stealth/RunStateComponent.js";
import { SightComponent } from "../components/stealth/SightComponent.js";
import { StanceComponent } from "../components/stealth/StanceComponent.js";
import { ThrowKitComponent } from "../components/stealth/ThrowKitComponent.js";
import { ThrownComponent } from "../components/stealth/ThrownComponent.js";
import { WeaponHolderComponent } from "../components/stealth/WeaponHolderComponent.js";

// Prefabs name components by these keys; the key must equal the class name. A missing registration is silently ignored.
export const componentClasses = {
  InputComponent,
  PlayerComponent,
  SpriteComponent,
  CameraFollowComponent,
  HealthComponent,
  Position,
  ActorComponent,
  AimComponent,
  AlertComponent,
  BodyComponent,
  CamouflageComponent,
  ExposureComponent,
  GuardComponent,
  HearingComponent,
  HittableComponent,
  InteractableComponent,
  InteractorComponent,
  LabelComponent,
  LightSourceComponent,
  LoadoutComponent,
  MoveComponent,
  ObjectiveMarkerComponent,
  PatrolRouteComponent,
  PathFollowComponent,
  PickupItemComponent,
  PrecisionComponent,
  RunStateComponent,
  SightComponent,
  StanceComponent,
  ThrowKitComponent,
  ThrownComponent,
  WeaponHolderComponent,
};
