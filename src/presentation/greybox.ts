import type { ActorLabel, BodySnapshot, DiveZone, KickOutcome, TimingGrade } from '@/core';
import type { TuningConfig } from '@/data';
import {
  BoxGeometry,
  CylinderGeometry,
  Fog,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Quaternion,
  RingGeometry,
  Scene,
  SphereGeometry,
} from 'three';

import { createBallTexture } from './ball-texture';
import { layoutGoal } from './goal-layout';
import { buildGoalNet } from './goal-net';
import { buildPitch } from './pitch';
import { createMatchPlayer } from './players';
import { buildStadium } from './stadium';

export interface ShotPicture {
  aimX: number;
  aimY: number;
  previewX: number;
  previewY: number;
  visible: boolean;
  /** The aim mark. Hidden while the human is the keeper, so the shot is not given away. */
  showAim: boolean;
  committed: boolean;
  runUp: number;
  reducedMotion: boolean;
  power: number;
  curve: number;
  /** Seconds since contact. The strike clip is scrubbed to this, not free-run. */
  strikeS: number;
  /** Poor folds the chest on the strike. Null while the kick is still being aimed. */
  grade: TimingGrade | null;
}

export interface KeeperPicture {
  leftX: number;
  leftY: number;
  leftZ: number;
  rightX: number;
  rightY: number;
  rightZ: number;
  zone: DiveZone | null;
  progress: number;
  caught: boolean;
}

export interface MatchScene {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  sync(bodies: readonly BodySnapshot[]): void;
  resize(width: number, height: number): void;
  pulseFrame(): void;
  rippleNet(): void;
  present(frameSeconds: number): void;
  setCrowd(amount: number): void;
  setShot(picture: ShotPicture): void;
  setKeeper(picture: KeeperPicture): void;
  setTell(side: 'left' | 'centre' | 'right' | null): void;
  react(outcome: KickOutcome): void;
  pulseShake(): void;
  shake(camera: PerspectiveCamera): void;
  setMood(sudden: boolean): void;
}

export function createMatchScene(
  tuning: TuningConfig,
  shadows: boolean,
  kits: { shooter: string; keeper: string } = { shooter: '#d23a2e', keeper: '#f2c14e' },
): MatchScene {
  const scene = new Scene();
  scene.fog = new Fog(0x0e1a2b, 28, 70);
  const stadium = buildStadium(shadows);
  scene.add(stadium.group);
  const sun = stadium.sun;
  let suddenDeath = false;
  let crowd = 0;

  scene.add(buildPitch(tuning.shot.spotDistanceM));

  const actors = new Map<ActorLabel, Object3D>();
  const goal = buildGoal(tuning, shadows);
  const ball = buildBall(tuning, shadows);
  const shooter = createMatchPlayer({
    height: 1.78,
    shirt: kits.shooter,
    hair: '#2a1c14',
    facing: 'goal',
    role: 'shooter',
    shadows,
    goalWidth: tuning.pitch.goalWidthM,
    goalHeight: tuning.pitch.goalHeightM,
  });
  const keeper = createMatchPlayer({
    height: 1.9,
    shirt: kits.keeper,
    hair: '#1b2430',
    facing: 'field',
    role: 'keeper',
    shadows,
    goalWidth: tuning.pitch.goalWidthM,
    goalHeight: tuning.pitch.goalHeightM,
  });
  actors.set('goal', goal.group);
  actors.set('ball', ball);
  actors.set('shooter', shooter.group);
  actors.set('keeper', keeper.group);
  scene.add(goal.group, ball, shooter.group, keeper.group);
  let frameFlash = 0;
  let netRipple = 0;
  let shakeLeft = 0;
  let shakeClock = 0;

  const camera = new PerspectiveCamera(38, 1, 0.1, 90);
  camera.position.set(1.7, 2.02, tuning.shot.spotDistanceM + 6.4);
  camera.lookAt(-0.08, 1.08, 1.3);

  const reticle = buildReticle(shadows ? 40 : 24);
  scene.add(reticle.group);
  let reticleTime = 0;
  let reticleLive = false;
  let reducedMotion = false;
  let keeperDiving = false;
  let lineTime = 0;
  let lineNow = 0;
  let shooterStep = 0;

  const orientation = new Quaternion();
  return {
    scene,
    camera,
    resize(width: number, height: number): void {
      camera.aspect = width / Math.max(height, 1);
      camera.updateProjectionMatrix();
    },
    pulseFrame(): void {
      frameFlash = 1;
    },
    rippleNet(): void {
      netRipple = 1;
    },
    setCrowd(amount: number): void {
      crowd = amount < 0 ? 0 : amount > 1 ? 1 : amount;
    },
    present(frameSeconds: number): void {
      const held = frameSeconds <= 0;
      const dt = held ? 0 : frameSeconds > 0.05 ? 0.05 : frameSeconds;
      frameFlash = Math.max(0, frameFlash - dt / 0.14);
      netRipple = Math.max(0, netRipple - dt / 0.5);
      goal.frame.emissiveIntensity = frameFlash * 1.4;
      const bulge = 1 + netRipple * 0.48;
      goal.net.scale.set(1, 1, bulge);
      goal.net.position.z = goal.netRestZ - netRipple * 0.32;
      reticleTime += dt;
      const pulse = reducedMotion || !reticleLive ? 1 : 1 + Math.sin(reticleTime * 4.2) * 0.04;
      reticle.group.scale.set(pulse, pulse, 1);
      shooter.update(dt);
      keeper.update(dt);
      lineTime += dt;
      const lineTarget = keeperLineOffset(lineTime, keeperDiving, reducedMotion);
      const lineBlend = held ? 0 : reducedMotion ? 1 : 1 - Math.exp(-8 * Math.max(dt, 0.001));
      lineNow += (lineTarget - lineNow) * lineBlend;
      keeper.group.position.x += lineNow;
      keeper.group.position.y += keeperHop(lineTime, keeperDiving, reducedMotion);
      if (!reducedMotion && shooterStep === 0) {
        shooter.group.position.y += Math.abs(Math.sin(lineTime * 1.9)) * 0.012;
      }
      sun.intensity = suddenDeath && !reducedMotion ? 2.5 + Math.sin(lineTime * 7) * 0.12 : 2.5;
      stadium.cheer(reducedMotion ? 0 : crowd, lineTime);
      if (shakeLeft > 0) {
        shakeLeft = Math.max(0, shakeLeft - dt / 0.15);
        shakeClock += dt;
      }
    },
    setShot(picture: ShotPicture): void {
      reducedMotion = picture.reducedMotion;
      reticleLive = picture.visible && picture.showAim && !picture.committed;
      reticle.group.visible = picture.visible && picture.showAim;
      reticle.group.position.set(picture.aimX, picture.aimY, 0.55);
      reticle.ink.color.set(picture.committed ? 0xfff6d8 : 0xf2c14e);
      const dx = picture.previewX - picture.aimX;
      const dy = picture.previewY - picture.aimY;
      reticle.ghost.visible = dx * dx + dy * dy > 0.0025;
      reticle.ghost.position.set(dx, dy, -0.02);
      shooter.aim(picture.aimX, picture.aimY, picture.power, picture.curve, picture.grade);
      if (picture.visible) {
        shooter.stride(picture.runUp);
      } else if (picture.runUp > 0) {
        shooter.followThrough(picture.strikeS);
      } else {
        shooter.stride(0);
      }
      shooterStep = picture.runUp;
      const shooterActor = actors.get('shooter');
      if (shooterActor && picture.runUp > 0) {
        const rest = tuning.shot.spotDistanceM + tuning.shot.shooterStandOffM;
        const travel = Math.max(0, tuning.shot.shooterStandOffM - 0.2);
        shooterActor.position.z = rest - picture.runUp * travel;
      }
    },
    setKeeper(picture: KeeperPicture): void {
      keeperDiving = picture.zone !== null || picture.progress > 0;
      keeper.dive(picture.zone, picture.progress, picture.caught);
      keeper.reach(
        picture.leftX,
        picture.leftY,
        picture.leftZ,
        picture.rightX,
        picture.rightY,
        picture.rightZ,
      );
    },
    setTell(side: 'left' | 'centre' | 'right' | null): void {
      keeper.tell(side);
    },
    pulseShake(): void {
      if (!reducedMotion) {
        shakeLeft = 1;
      }
    },
    react(outcome: KickOutcome): void {
      if (outcome === 'goal') {
        shooter.react('goal');
        keeper.react('miss');
        return;
      }
      if (outcome === 'save') {
        shooter.react('miss');
        keeper.react('goal');
        return;
      }
      shooter.react('miss');
      keeper.react('reset');
    },
    setMood(sudden: boolean): void {
      suddenDeath = sudden;
    },
    shake(camera: PerspectiveCamera): void {
      if (reducedMotion || shakeLeft <= 0) {
        return;
      }
      const magnitude = shakeLeft * 0.07;
      camera.position.x += Math.sin(shakeClock * 48) * magnitude;
      camera.position.y += Math.cos(shakeClock * 36) * magnitude * 0.55;
    },
    sync(bodies: readonly BodySnapshot[]): void {
      for (const body of bodies) {
        const actor = actors.get(body.label);
        if (!actor) {
          continue;
        }
        actor.position.set(body.xMm / 1000, body.yMm / 1000, body.zMm / 1000);
        orientation.set(
          body.qxMicro / 1_000_000,
          body.qyMicro / 1_000_000,
          body.qzMicro / 1_000_000,
          body.qwMicro / 1_000_000,
        );
        actor.quaternion.copy(orientation);
      }
    },
  };
}

/** A small step along the line while the keeper is waiting. The dive returns to centre. */
export function keeperLineOffset(time: number, diving: boolean, reducedMotion: boolean): number {
  if (diving || reducedMotion) {
    return 0;
  }
  return Math.sin(time * 1.2) * 0.16;
}

/** A small ready hop. The feet stay on the ground. */
export function keeperHop(time: number, diving: boolean, reducedMotion: boolean): number {
  if (diving || reducedMotion) {
    return 0;
  }
  return Math.abs(Math.sin(time * 2.4)) * 0.035;
}

function buildGoal(
  tuning: TuningConfig,
  shadows: boolean,
): {
  group: Group;
  frame: MeshStandardMaterial;
  net: Group;
  netRestZ: number;
} {
  const layout = layoutGoal(tuning);
  const group = new Group();
  const white = new MeshStandardMaterial({
    color: '#f4f7fb',
    roughness: 0.38,
    metalness: 0.04,
    emissive: '#fff4d2',
    emissiveIntensity: 0,
  });
  const post = new CylinderGeometry(layout.postRadiusM, layout.postRadiusM, layout.barCentreY, 16);
  const left = new Mesh(post, white);
  left.position.set(layout.leftPostX, layout.barCentreY / 2, 0);
  const right = new Mesh(post, white);
  right.position.set(layout.rightPostX, layout.barCentreY / 2, 0);
  const barSpan = layout.rightPostX - layout.leftPostX + layout.postRadiusM * 2;
  const bar = new Mesh(
    new CylinderGeometry(layout.postRadiusM, layout.postRadiusM, barSpan, 16),
    white,
  );
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, layout.barCentreY, 0);
  const joint = new SphereGeometry(layout.postRadiusM, 16, 12);
  const leftJoint = new Mesh(joint, white);
  const rightJoint = new Mesh(joint, white);
  leftJoint.position.set(layout.leftPostX, layout.barCentreY, 0);
  rightJoint.position.set(layout.rightPostX, layout.barCentreY, 0);
  const netPivot = new Group();
  netPivot.add(buildGoalNet(layout.widthM, layout.heightM, layout.netDepthM));
  const netRestZ = 0;
  for (const part of [left, right, bar, leftJoint, rightJoint]) {
    part.castShadow = shadows;
  }
  group.add(left, right, bar, leftJoint, rightJoint, netPivot);
  return { group, frame: white, net: netPivot, netRestZ };
}

function buildBall(tuning: TuningConfig, shadows: boolean): Group {
  const texture = createBallTexture();
  const material = new MeshStandardMaterial({
    color: '#f7f4ee',
    roughness: 0.38,
    metalness: 0.04,
  });
  if (texture) {
    material.map = texture;
  }
  const ball = new Mesh(
    new SphereGeometry(tuning.ball.radiusM, shadows ? 32 : 20, shadows ? 24 : 16),
    material,
  );
  ball.castShadow = shadows;
  const group = new Group();
  group.add(ball);
  return group;
}

function aimMaterial(color: string): MeshBasicMaterial {
  return new MeshBasicMaterial({
    color,
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
  });
}

function buildReticle(segments: number): {
  group: Group;
  ghost: Mesh;
  ink: MeshBasicMaterial;
} {
  const group = new Group();
  const ink = aimMaterial('#f7f4ee');
  const outline = new Mesh(new RingGeometry(0.34, 0.4, segments), aimMaterial('#101810'));
  outline.position.z = -0.01;
  const ring = new Mesh(new RingGeometry(0.26, 0.34, segments), ink);
  const dot = new Mesh(new SphereGeometry(0.07, 14, 10), aimMaterial('#f2c14e'));
  const tickGeo = new BoxGeometry(0.22, 0.055, 0.02);
  const ticks = [
    { x: 0.58, y: 0, turn: 0 },
    { x: -0.58, y: 0, turn: 0 },
    { x: 0, y: 0.58, turn: Math.PI / 2 },
    { x: 0, y: -0.58, turn: Math.PI / 2 },
  ].map((place) => {
    const tick = new Mesh(tickGeo, ink);
    tick.position.set(place.x, place.y, 0);
    tick.rotation.z = place.turn;
    return tick;
  });
  const ghost = new Mesh(
    new RingGeometry(0.1, 0.16, segments),
    new MeshBasicMaterial({
      color: '#fff6d8',
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
      depthTest: false,
      depthWrite: false,
    }),
  );
  for (const part of [outline, ring, dot, ghost, ...ticks]) {
    part.renderOrder = 4;
  }
  group.add(outline, ring, dot, ghost, ...ticks);
  group.visible = false;
  return { group, ghost, ink };
}
