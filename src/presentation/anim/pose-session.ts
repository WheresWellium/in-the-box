import { Quaternion, Vector3, type Object3D } from 'three';

const liveUpper = new Quaternion();
const liveFore = new Quaternion();
const solvedUpper = new Quaternion();
const solvedFore = new Quaternion();
const origin = new Vector3();
const scratch = new Vector3();
const elbow = new Vector3();
const pole = new Vector3();
const bindDir = new Vector3();
const parentQuat = new Quaternion();
const aimQuat = new Quaternion();
const boneAxis = new Vector3(0, 1, 0);

/**
 * Pins a foot after the mixer has written the clip. `weight` slerps from the
 * clip pose to the plant so the foot eases down instead of snapping.
 */
export function pinFootLive(model: Object3D, side: 'L' | 'R', point: Vector3, weight = 1): void {
  if (weight <= 0) {
    return;
  }
  const upperName = side === 'L' ? 'mixamorigLeftUpLeg' : 'mixamorigRightUpLeg';
  const foreName = side === 'L' ? 'mixamorigLeftLeg' : 'mixamorigRightLeg';
  const footName = side === 'L' ? 'mixamorigLeftFoot' : 'mixamorigRightFoot';
  const upper = model.getObjectByName(upperName);
  const fore = model.getObjectByName(foreName);
  if (!upper || !fore || !model.getObjectByName(footName)) {
    return;
  }
  liveUpper.copy(upper.quaternion);
  liveFore.copy(fore.quaternion);
  pole.set(side === 'L' ? 0.35 : -0.35, 0.45, 0.85);
  solve(
    upper,
    fore,
    liveUpper,
    liveFore,
    point,
    pole,
    lengthOf(model, upperName, foreName),
    lengthOf(model, foreName, footName),
  );
  if (weight < 0.999) {
    solvedUpper.copy(upper.quaternion);
    solvedFore.copy(fore.quaternion);
    upper.quaternion.copy(liveUpper).slerp(solvedUpper, weight);
    fore.quaternion.copy(liveFore).slerp(solvedFore, weight);
  }
}

function solve(
  upper: Object3D,
  fore: Object3D,
  upperRest: Quaternion,
  foreRest: Quaternion,
  target: Vector3,
  poleVector: Vector3,
  upperLen: number,
  foreLen: number,
): void {
  upper.updateWorldMatrix(true, true);
  upper.getWorldPosition(origin);
  scratch.copy(target).sub(origin);
  const distance = Math.max(scratch.length(), 0.05);
  scratch.multiplyScalar(1 / distance);
  const reach = Math.min(distance, Math.max(upperLen + foreLen - 0.02, 0.05));
  const along = (upperLen * upperLen - foreLen * foreLen + reach * reach) / (2 * reach);
  const height = Math.sqrt(Math.max(0, upperLen * upperLen - along * along));
  pole.copy(poleVector).addScaledVector(scratch, -poleVector.dot(scratch));
  if (pole.lengthSq() < 1e-6) {
    pole.set(0, 1, 0);
  }
  pole.normalize();
  elbow.copy(origin).addScaledVector(scratch, along).addScaledVector(pole, height);
  aimBone(upper, upperRest, elbow, upper.quaternion);
  upper.updateMatrixWorld(true);
  aimBone(fore, foreRest, target, fore.quaternion);
}

function aimBone(bone: Object3D, rest: Quaternion, target: Vector3, out: Quaternion): void {
  bone.getWorldPosition(origin);
  scratch.copy(target).sub(origin);
  const parent = bone.parent;
  if (parent) {
    parent.getWorldQuaternion(parentQuat);
    scratch.applyQuaternion(parentQuat.invert());
  }
  if (scratch.lengthSq() < 1e-8) {
    out.copy(rest);
    return;
  }
  scratch.normalize();
  bindDir.copy(boneAxis).applyQuaternion(rest);
  if (bindDir.lengthSq() < 1e-8) {
    out.copy(rest);
    return;
  }
  bindDir.normalize();
  aimQuat.setFromUnitVectors(bindDir, scratch);
  out.copy(aimQuat).multiply(rest);
  if (out.dot(rest) < 0) {
    out.set(-out.x, -out.y, -out.z, -out.w);
  }
}

function lengthOf(model: Object3D, start: string, end: string): number {
  const cache = lengthCache(model);
  const key = `${start}|${end}`;
  const found = cache.get(key);
  if (found !== undefined) {
    return found;
  }
  const a = model.getObjectByName(start);
  const b = model.getObjectByName(end);
  if (!a || !b) {
    return 0.25;
  }
  a.updateWorldMatrix(true, true);
  const from = new Vector3();
  const to = new Vector3();
  a.getWorldPosition(from);
  b.getWorldPosition(to);
  const length = from.distanceTo(to);
  cache.set(key, length);
  return length;
}

function lengthCache(model: Object3D): Map<string, number> {
  const existing = model.userData['foxLengths'] as Map<string, number> | undefined;
  if (existing) {
    return existing;
  }
  const created = new Map<string, number>();
  model.userData['foxLengths'] = created;
  return created;
}
