import type { ActorLabel, BodySnapshot } from '@/core';
import type { TuningConfig } from '@/data';
import {
  AmbientLight,
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
} from 'three';

import { createBallTexture } from './ball-texture';
import { layoutGoal } from './goal-layout';

export interface MatchScene {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  sync(bodies: readonly BodySnapshot[]): void;
  resize(width: number, height: number): void;
  pulseFrame(): void;
  rippleNet(): void;
  present(frameSeconds: number): void;
}

export function createMatchScene(tuning: TuningConfig, shadows: boolean): MatchScene {
  const scene = new Scene();
  scene.fog = new Fog(0x0e1a2b, 24, 62);
  scene.add(new HemisphereLight(0xb7c6d6, 0x1a4030, 0.62));
  scene.add(new AmbientLight(0xfff4e5, 0.22));
  scene.add(keyLight(shadows));

  const ground = new Mesh(new PlaneGeometry(80, 80), grassMaterial());
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = shadows;
  scene.add(ground);
  scene.add(spotMark(tuning.shot.spotDistanceM));
  scene.add(stands());
  scene.add(crowd());

  const actors = new Map<ActorLabel, Object3D>();
  const goal = buildGoal(tuning, shadows);
  const ball = buildBall(tuning, shadows);
  const shooter = buildFigure('#d23a2e', 1.78, shadows);
  const keeper = buildFigure('#f2c14e', 1.9, shadows);
  actors.set('goal', goal.group);
  actors.set('ball', ball);
  actors.set('shooter', shooter);
  actors.set('keeper', keeper);
  scene.add(goal.group, ball, shooter, keeper);
  let frameFlash = 0;
  let netRipple = 0;

  const camera = new PerspectiveCamera(38, 1, 0.1, 90);
  camera.position.set(0.4, 2.2, tuning.shot.spotDistanceM + 5.4);
  camera.lookAt(0, 1.05, 0);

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

function grassMaterial(): MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) {
    return new MeshStandardMaterial({ color: '#1c6b3a', roughness: 1 });
  }
  for (let stripe = 0; stripe < 8; stripe += 1) {
    context.fillStyle = stripe % 2 === 0 ? '#1c6b3a' : '#237844';
    context.fillRect(0, stripe * 16, 64, 16);
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(10, 10);
  texture.colorSpace = SRGBColorSpace;
  return new MeshStandardMaterial({ map: texture, roughness: 1, metalness: 0 });
}

function spotMark(spotZ: number): Mesh {
  const mark = new Mesh(
    new CircleGeometry(0.16, 24),
    new MeshStandardMaterial({ color: '#f4efe4', roughness: 0.85 }),
  );
  mark.rotation.x = -Math.PI / 2;
  mark.position.set(0, 0.012, spotZ);
  return mark;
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
  const post = new CylinderGeometry(layout.postRadiusM, layout.postRadiusM, layout.heightM, 16);
  const left = new Mesh(post, white);
  left.position.set(layout.leftPostX, layout.heightM / 2, 0);
  const right = new Mesh(post, white);
  right.position.set(layout.rightPostX, layout.heightM / 2, 0);
  const bar = new Mesh(
    new CylinderGeometry(
      layout.postRadiusM,
      layout.postRadiusM,
      layout.rightPostX - layout.leftPostX,
      16,
    ),
    white,
  );
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, layout.barCentreY, 0);
  const net = new Mesh(
    new BoxGeometry(layout.widthM, layout.heightM, layout.netDepthM),
    new MeshStandardMaterial({
      color: '#d5dde6',
      transparent: true,
      opacity: 0.3,
      roughness: 0.95,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  const netRestZ = -layout.netDepthM / 2;
  const netPivot = new Group();
  net.position.set(0, 0, 0);
  netPivot.position.set(0, layout.heightM / 2, netRestZ);
  netPivot.add(net);
  for (const part of [left, right, bar]) {
    part.castShadow = shadows;
  }
  const line = new Mesh(
    new BoxGeometry(layout.widthM + 0.5, 0.015, 0.08),
    new MeshStandardMaterial({ color: '#f4efe4', roughness: 0.55 }),
  );
  line.position.set(0, 0.01, 0.04);
  group.add(left, right, bar, netPivot, line);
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

function buildFigure(color: string, height: number, shadows: boolean): Group {
  const group = new Group();
  const cloth = new MeshStandardMaterial({ color, roughness: 0.72 });
  const bodyHeight = height - 0.28;
  const body = new Mesh(new BoxGeometry(0.46, bodyHeight, 0.28), cloth);
  body.position.y = bodyHeight / 2;
  body.castShadow = shadows;
  const head = new Mesh(
    new SphereGeometry(0.14, 16, 12),
    new MeshStandardMaterial({ color: '#f0d0b4', roughness: 0.62 }),
  );
  head.position.y = bodyHeight + 0.14;
  head.castShadow = shadows;
  group.add(body, head);
  return group;
}
