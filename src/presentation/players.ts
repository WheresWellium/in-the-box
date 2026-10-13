import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';

export interface MatchPlayer {
  readonly group: Group;
  reach(
    leftX: number,
    leftY: number,
    leftZ: number,
    rightX: number,
    rightY: number,
    rightZ: number,
  ): void;
  stride(progress: number): void;
}

const zAxis = new Vector3(0, 0, 1);
const inverse = new Matrix4();
const worldPoint = new Vector3();
const handPoint = new Vector3();
const shoulderToTarget = new Vector3();
const pole = new Vector3();
const elbow = new Vector3();
const direction = new Vector3();
const aim = new Quaternion();

/**
 * A readable player built from simple volumes. Feet sit on the origin,
 * which is where the simulation places them. The keeper's arms meet the
 * glove positions the dive writes, stretching so the hand and the save
 * volume stay the same point.
 */
export function createMatchPlayer(options: {
  height: number;
  shirt: string;
  hair: string;
  facing: 'goal' | 'field';
  role: 'shooter' | 'keeper';
  shadows: boolean;
}): MatchPlayer {
  const group = new Group();
  const visual = new Group();
  if (options.facing === 'goal') {
    visual.rotation.y = Math.PI;
  }
  group.add(visual);

  const scale = options.height / 1.84;
  const shirt = new MeshStandardMaterial({ color: options.shirt, roughness: 0.58 });
  const shorts = new MeshStandardMaterial({ color: '#1b2430', roughness: 0.72 });
  const skin = new MeshStandardMaterial({ color: '#e4b48c', roughness: 0.58 });
  const boot = new MeshStandardMaterial({ color: '#1a1208', roughness: 0.55 });
  const sock = new MeshStandardMaterial({ color: '#f4efe4', roughness: 0.7 });
  const hairMaterial = new MeshStandardMaterial({ color: options.hair, roughness: 0.8 });

  const leftLeg = buildLeg(0.1 * scale, scale, shorts, sock, boot, options.shadows);
  const rightLeg = buildLeg(-0.1 * scale, scale, shorts, sock, boot, options.shadows);
  visual.add(leftLeg, rightLeg);
  visual.add(buildTorso(scale, shirt, shorts, options.shadows));
  visual.add(buildHead(scale, skin, hairMaterial, options.shadows));
  if (options.role === 'shooter') {
    visual.add(numberPlate(scale));
  }

  const leftShoulder = new Vector3(0.2 * scale, 1.4 * scale, 0);
  const rightShoulder = new Vector3(-0.2 * scale, 1.4 * scale, 0);
  const leftArm = buildArm(scale, shirt, skin, options.shadows);
  const rightArm = buildArm(scale, shirt, skin, options.shadows);
  visual.add(
    leftArm.upper,
    leftArm.fore,
    leftArm.hand,
    rightArm.upper,
    rightArm.fore,
    rightArm.hand,
  );

  const player: MatchPlayer = {
    group,
    reach(leftX, leftY, leftZ, rightX, rightY, rightZ): void {
      visual.updateWorldMatrix(true, false);
      inverse.copy(visual.matrixWorld).invert();
      reachArm(leftArm, leftShoulder, leftX, leftY, leftZ);
      reachArm(rightArm, rightShoulder, rightX, rightY, rightZ);
    },
    stride(progress: number): void {
      const swing = progress < 0 ? 0 : progress > 1 ? 1 : progress;
      leftLeg.rotation.x = swing * 0.45;
      rightLeg.rotation.x = -swing * 0.72;
      placeArm(leftArm, leftShoulder, writeHandTarget(1, scale, swing), 0.11 * scale, 1);
      placeArm(rightArm, rightShoulder, writeHandTarget(-1, scale, swing), 0.11 * scale, -1);
    },
  };
  player.stride(0);
  return player;
}

interface ArmRig {
  upper: Group;
  fore: Group;
  hand: Mesh;
}

function reachArm(arm: ArmRig, shoulder: Vector3, x: number, y: number, z: number): void {
  worldPoint.set(x, y, z).applyMatrix4(inverse);
  shoulderToTarget.copy(worldPoint).sub(shoulder);
  const distance = shoulderToTarget.length();
  if (distance > 0.14) {
    shoulderToTarget.multiplyScalar((distance - 0.08) / distance);
    worldPoint.copy(shoulder).add(shoulderToTarget);
  }
  const bend = Math.min(0.14, Math.max(distance, 0.2) * 0.16);
  placeArm(arm, shoulder, worldPoint, bend, shoulder.x >= 0 ? 1 : -1);
}

function placeArm(
  arm: ArmRig,
  shoulder: Vector3,
  target: Vector3,
  bend: number,
  side: number,
): void {
  shoulderToTarget.copy(target).sub(shoulder);
  const distance = shoulderToTarget.length();
  if (distance < 0.04) {
    return;
  }
  shoulderToTarget.multiplyScalar(1 / distance);
  pole.set(side * 0.45, -0.82, -0.4);
  pole.addScaledVector(shoulderToTarget, -pole.dot(shoulderToTarget));
  if (pole.lengthSq() < 1e-6) {
    pole.set(side, -1, 0);
  }
  pole.normalize();
  const along = distance * 0.5;
  elbow.copy(shoulder).addScaledVector(shoulderToTarget, along).addScaledVector(pole, bend);
  aimLimb(arm.upper, shoulder, elbow);
  aimLimb(arm.fore, elbow, target);
  arm.hand.position.copy(target);
}

function aimLimb(limb: Group, from: Vector3, to: Vector3): void {
  direction.copy(to).sub(from);
  const length = direction.length();
  if (length < 0.001) {
    return;
  }
  direction.multiplyScalar(1 / length);
  aim.setFromUnitVectors(zAxis, direction);
  limb.position.copy(from);
  limb.quaternion.copy(aim);
  limb.scale.set(1, 1, length);
}

function writeHandTarget(side: number, scale: number, swing: number): Vector3 {
  const forward = side > 0 ? swing : -swing;
  return handPoint.set(
    side * (0.36 + swing * 0.04) * scale,
    (1.04 - swing * 0.08) * scale,
    (0.16 + forward * 0.36) * scale,
  );
}

function buildLeg(
  x: number,
  scale: number,
  shorts: MeshStandardMaterial,
  sock: MeshStandardMaterial,
  boot: MeshStandardMaterial,
  shadows: boolean,
): Group {
  const group = new Group();
  group.position.set(x, 0.86 * scale, 0);
  const thighLength = 0.42 * scale;
  const shinLength = 0.4 * scale;
  const thigh = new Mesh(
    new CylinderGeometry(0.078 * scale, 0.062 * scale, thighLength, 10),
    shorts,
  );
  thigh.position.y = -thighLength / 2;
  const shin = new Mesh(new CylinderGeometry(0.055 * scale, 0.046 * scale, shinLength, 10), sock);
  shin.position.set(0, -thighLength - shinLength / 2, 0.012 * scale);
  const foot = new Mesh(new BoxGeometry(0.09 * scale, 0.05 * scale, 0.2 * scale), boot);
  foot.position.set(0, -thighLength - shinLength - 0.015 * scale, 0.06 * scale);
  thigh.castShadow = shadows;
  shin.castShadow = shadows;
  foot.castShadow = shadows;
  group.add(thigh, shin, foot);
  return group;
}

function buildTorso(
  scale: number,
  shirt: MeshStandardMaterial,
  shorts: MeshStandardMaterial,
  shadows: boolean,
): Group {
  const group = new Group();
  const hips = new Mesh(new CylinderGeometry(0.15 * scale, 0.14 * scale, 0.24 * scale, 12), shorts);
  hips.position.y = 0.96 * scale;
  const chest = new Mesh(new CylinderGeometry(0.2 * scale, 0.14 * scale, 0.46 * scale, 12), shirt);
  chest.position.y = 1.24 * scale;
  const shoulder = new Mesh(new SphereGeometry(0.075 * scale, 12, 8), shirt);
  const left = shoulder.clone();
  const right = shoulder.clone();
  left.position.set(0.2 * scale, 1.4 * scale, 0);
  right.position.set(-0.2 * scale, 1.4 * scale, 0);
  for (const part of [hips, chest, left, right]) {
    part.castShadow = shadows;
  }
  group.add(hips, chest, left, right);
  return group;
}

function buildHead(
  scale: number,
  skin: MeshStandardMaterial,
  hair: MeshStandardMaterial,
  shadows: boolean,
): Group {
  const group = new Group();
  const neck = new Mesh(new CylinderGeometry(0.05 * scale, 0.055 * scale, 0.08 * scale, 8), skin);
  neck.position.y = 1.5 * scale;
  const skull = new Mesh(new SphereGeometry(0.125 * scale, 16, 12), skin);
  skull.position.y = 1.64 * scale;
  const cap = new Mesh(new SphereGeometry(0.128 * scale, 16, 12), hair);
  cap.scale.set(1.04, 0.58, 1.02);
  cap.position.set(0, 1.7 * scale, -0.02 * scale);
  skull.castShadow = shadows;
  cap.castShadow = shadows;
  group.add(neck, skull, cap);
  return group;
}

function buildArm(
  scale: number,
  shirt: MeshStandardMaterial,
  skin: MeshStandardMaterial,
  shadows: boolean,
): ArmRig {
  const upper = new Group();
  const fore = new Group();
  const upperMesh = unitLimb(0.055 * scale, 0.048 * scale, shirt);
  const foreMesh = unitLimb(0.046 * scale, 0.038 * scale, skin);
  upperMesh.castShadow = shadows;
  foreMesh.castShadow = shadows;
  upper.add(upperMesh);
  fore.add(foreMesh);
  const hand = new Mesh(new SphereGeometry(0.045 * scale, 10, 8), skin);
  hand.castShadow = shadows;
  return { upper, fore, hand };
}

function unitLimb(radiusTop: number, radiusBottom: number, material: MeshStandardMaterial): Mesh {
  const mesh = new Mesh(new CylinderGeometry(radiusTop, radiusBottom, 1, 8), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.z = 0.5;
  return mesh;
}

function numberPlate(scale: number): Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 160;
  const context = canvas.getContext('2d');
  const material = new MeshBasicMaterial({ transparent: true, depthWrite: false });
  if (context) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#f7f1e4';
    context.font = '700 108px sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('9', 64, 86);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    material.map = texture;
  } else {
    material.color.set('#f7f1e4');
  }
  const plate = new Mesh(new PlaneGeometry(0.18 * scale, 0.22 * scale), material);
  plate.rotation.y = Math.PI;
  plate.position.set(0, 1.26 * scale, -0.175 * scale);
  return plate;
}
