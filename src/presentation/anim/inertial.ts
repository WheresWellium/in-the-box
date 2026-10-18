import { Quaternion, Vector3, type Object3D } from 'three';

const identity = new Quaternion();
const inverse = new Quaternion();

interface BoneOffset {
  bone: Object3D;
  previous: Quaternion;
  offset: Quaternion;
}

/**
 * After a clip change, only the destination clip is sampled. The difference
 * from the pose already on screen decays. Presentation only.
 */
export interface InertiaBlend {
  noteSwitch(seconds: number): void;
  apply(model: Object3D, seconds: number): void;
}

export function createInertiaBlend(): InertiaBlend {
  const bones: BoneOffset[] = [];
  const hipPrevious = new Vector3();
  const hipOffset = new Vector3();
  let hips: Object3D | null = null;
  let ready = false;
  let pending = false;
  let active = false;
  let stiffness = 24;

  return {
    noteSwitch(seconds: number): void {
      if (!ready || seconds <= 0) {
        return;
      }
      pending = true;
      active = true;
      stiffness = 4 / seconds;
    },
    apply(model: Object3D, seconds: number): void {
      if (!ready) {
        remember(model);
        ready = true;
        return;
      }
      if (pending) {
        capture(model);
        pending = false;
      } else if (active) {
        const keep = Math.exp(-stiffness * seconds);
        for (const item of bones) {
          item.offset.slerp(identity, 1 - keep);
        }
        hipOffset.multiplyScalar(keep);
        if (keep < 0.02) {
          active = false;
        }
      }
      if (active) {
        for (const item of bones) {
          item.bone.quaternion.copy(item.offset).multiply(item.bone.quaternion);
        }
        if (hips) {
          hips.position.add(hipOffset);
        }
      }
      remember(model);
    },
  };

  function remember(model: Object3D): void {
    ensure(model);
    for (const item of bones) {
      item.previous.copy(item.bone.quaternion);
    }
    if (hips) {
      hipPrevious.copy(hips.position);
    }
  }

  function capture(model: Object3D): void {
    ensure(model);
    for (const item of bones) {
      inverse.copy(item.bone.quaternion).invert();
      item.offset.copy(item.previous).multiply(inverse);
      if (item.offset.w < 0) {
        item.offset.set(-item.offset.x, -item.offset.y, -item.offset.z, -item.offset.w);
      }
    }
    if (hips) {
      hipOffset.copy(hipPrevious).sub(hips.position);
    }
  }

  function ensure(model: Object3D): void {
    if (bones.length > 0) {
      return;
    }
    model.traverse((object) => {
      if (!object.name.startsWith('mixamorig') || object.name.includes('Twist')) {
        return;
      }
      bones.push({
        bone: object,
        previous: object.quaternion.clone(),
        offset: new Quaternion(),
      });
      if (object.name === 'mixamorigHips') {
        hips = object;
      }
    });
  }
}
