import type { ActorLabel, BodySnapshot, DiveZone, KickOutcome } from '@/core';
import type { TuningConfig } from '@/data';
import {
  AmbientLight,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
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
  setShot(picture: ShotPicture): void;
  setKeeper(picture: KeeperPicture): void;
  setTell(side: 'left' | 'centre' | 'right' | null): void;
  react(outcome: KickOutcome): void;
  pulseShake(): void;
  shake(camera: PerspectiveCamera): void;
  setMood(sudden: boolean): void;
}

export function createMatchScene(tuning: TuningConfig, shadows: boolean): MatchScene {
  const scene = new Scene();
  scene.fog = new Fog(0x0e1a2b, 24, 62);
  scene.add(new HemisphereLight(0xb7c6d6, 0x1a4030, 0.62));
  scene.add(new AmbientLight(0xfff4e5, 0.22));
  const sun = keyLight(shadows);
  scene.add(sun);
  let suddenDeath = false;

  const ground = new Mesh(
    new PlaneGeometry(80, 80),
    new MeshStandardMaterial({ color: '#0c2416', roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = shadows;
  scene.add(ground);
  scene.add(buildPitch(tuning.shot.spotDistanceM));
  scene.add(stands());
  scene.add(crowd());

  const actors = new Map<ActorLabel, Object3D>();
  const goal = buildGoal(tuning, shadows);
  const ball = buildBall(tuning, shadows);
  const shooter = createMatchPlayer({
    height: 1.78,
    shirt: '#d23a2e',
    hair: '#2a1c14',
    facing: 'goal',
    role: 'shooter',
    shadows,
    goalWidth: tuning.pitch.goalWidthM,
    goalHeight: tuning.pitch.goalHeightM,
  });
  const keeper = createMatchPlayer({
    height: 1.9,
    shirt: '#f2c14e',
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
    present(frameSeconds: number): void {
      const dt = frameSeconds > 0.05 ? 0.05 : frameSeconds;
      frameFlash = Math.max(0, frameFlash - dt / 0.14);
      netRipple = Math.max(0, netRipple - dt / 0.32);
      goal.frame.emissiveIntensity = frameFlash * 1.4;
      const bulge = 1 + netRipple * 0.22;
      goal.net.scale.set(1, 1, bulge);
      goal.net.position.z = goal.netRestZ - netRipple * 0.16;
      reticleTime += dt;
      const pulse = reducedMotion || !reticleLive ? 1 : 1 + Math.sin(reticleTime * 4.2) * 0.04;
      reticle.group.scale.set(pulse, pulse, 1);
      shooter.update(dt);
      keeper.update(dt);
      lineTime += dt;
      const lineTarget = keeperLineOffset(lineTime, keeperDiving, reducedMotion);
      const lineBlend = reducedMotion ? 1 : 1 - Math.exp(-8 * Math.max(dt, 0.001));
      lineNow += (lineTarget - lineNow) * lineBlend;
      keeper.group.position.x += lineNow;
      keeper.group.position.y += keeperHop(lineTime, keeperDiving, reducedMotion);
      if (!reducedMotion && shooterStep === 0) {
        shooter.group.position.y += Math.abs(Math.sin(lineTime * 1.9)) * 0.012;
      }
      sun.intensity = suddenDeath && !reducedMotion ? 2.5 + Math.sin(lineTime * 7) * 0.12 : 2.5;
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
      shooter.aim(picture.aimX, picture.aimY, picture.power, picture.curve);
      if (picture.visible) {
        shooter.stride(picture.runUp);
      } else if (picture.runUp > 0) {
        shooter.followThrough();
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

function keyLight(shadows: boolean): DirectionalLight {
  const light = new DirectionalLight(0xfff1d6, 2.5);
  light.position.set(7, 16, 12);
  light.castShadow = shadows;
  if (shadows) {
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.camera.near = 2;
    light.shadow.camera.far = 40;
    light.shadow.camera.left = -16;
    light.shadow.camera.right = 16;
    light.shadow.camera.top = 16;
    light.shadow.camera.bottom = -16;
  }
  return light;
}

function stands(): Group {
  const group = new Group();
  const concrete = new MeshStandardMaterial({ color: '#243044', roughness: 0.92 });
  const bowl = new Mesh(new BoxGeometry(46, 7.5, 5), concrete);
  bowl.position.set(0, 3.2, -9);
  const left = new Mesh(new BoxGeometry(4, 5, 28), concrete);
  left.position.set(-16, 2.2, 6);
  const right = new Mesh(new BoxGeometry(4, 5, 28), concrete);
  right.position.set(16, 2.2, 6);
  group.add(bowl, left, right);
  return group;
}

function crowd(): InstancedMesh {
  const mesh = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    new MeshStandardMaterial({ roughness: 0.8 }),
    144,
  );
  const dummy = new Object3D();
  const home = new Color('#d23a2e');
  const away = new Color('#1d4e89');
  let index = 0;
  for (let row = 0; row < 8; row += 1) {
    for (let column = 0; column < 18; column += 1) {
      dummy.position.set(-12.2 + column * 1.44, 1.35 + row * 0.62, -6.15);
      dummy.scale.set(0.38, 0.5, 0.32);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      mesh.setColorAt(index, (column + row) % 6 === 0 ? away : home);
      index += 1;
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
  }
  return mesh;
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
