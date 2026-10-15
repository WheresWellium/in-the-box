import type { DiveZone } from '@/core';
import {
  AnimationClip,
  AnimationMixer,
  Bone,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  LoopOnce,
  LoopRepeat,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  QuaternionKeyframeTrack,
  VectorKeyframeTrack,
  SkinnedMesh,
  Skeleton,
  SphereGeometry,
  SRGBColorSpace,
  Uint16BufferAttribute,
  Vector3,
} from 'three';

export const CLIP_MARKERS = {
  strikeContact: 0.7,
  diveCommit: 0,
  fullStretch: 0.45,
  tellStart: 0,
  catchAttach: 0.2,
} as const;

const UPPER = 0.46;
const FORE = 0.42;
const THIGH = 0.44;
const SHIN = 0.42;
const SIDESTEP = 0.7;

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
  aim(x: number, y: number, power: number, curve: number): void;
  dive(zone: DiveZone | null, progress: number, caught: boolean): void;
  tell(side: 'left' | 'centre' | 'right' | null): void;
  react(outcome: 'goal' | 'miss' | 'reset'): void;
  followThrough(): void;
  update(seconds: number): void;
  handWorld(side: 'L' | 'R', out: Vector3): void;
  footWorld(out: Vector3): void;
}

let sharedClips: AnimationClip[] | null = null;

/**
 * Both heroes share one clip library. Tracks are names, not bone objects,
 * and the rest pose is identical before either figure is scaled.
 */
function clipLibrary(rig: Rig, goalWidth: number, goalHeight: number): AnimationClip[] {
  if (sharedClips) {
    return sharedClips;
  }
  sharedClips = buildClips(rig, goalWidth, goalHeight).map((clip) => clip.optimize());
  return sharedClips;
}

const downAxis = new Vector3(0, -1, 0);
const scratch = new Vector3();
const parentQuat = new Quaternion();
const aimQuat = new Quaternion();

/**
 * One arcade skeleton for both players. Feet stay on the group origin,
 * which is where the simulation puts them. Clips are in-place.
 */
export function createMatchPlayer(options: {
  height: number;
  shirt: string;
  hair: string;
  facing: 'goal' | 'field';
  role: 'shooter' | 'keeper';
  shadows: boolean;
  goalWidth: number;
  goalHeight: number;
}): MatchPlayer {
  const group = new Group();
  const visual = new Group();
  if (options.facing === 'goal') {
    visual.rotation.y = Math.PI;
  }
  group.add(visual);
  const rig = buildRig(options);
  const clips = clipLibrary(rig, options.goalWidth, options.goalHeight);
  rig.root.scale.setScalar(options.height / 1.84);
  visual.add(rig.root);

  const mixer = new AnimationMixer(rig.mesh);
  const actions = new Map(
    clips.map((clip) => {
      const action = mixer.clipAction(clip);
      action.clampWhenFinished = true;
      return [clip.name, action] as const;
    }),
  );
  let clip = '';
  let scrub: number | null = null;
  let aimX = 0;
  let aimY = 1.2;
  let power = 0;
  let curve = 0;
  let tellSide: 'left' | 'centre' | 'right' | null = null;
  let reaction: 'goal' | 'miss' | null = null;
  let reactionTime = 0;

  const player: MatchPlayer = {
    group,
    reach(leftX, leftY, leftZ, rightX, rightY, rightZ): void {
      nudgeHand(rig.handL, leftX, leftY, leftZ);
      nudgeHand(rig.handR, rightX, rightY, rightZ);
    },
    stride(progress: number): void {
      reaction = null;
      const clamped = clamp01(progress);
      if (clamped <= 0) {
        play('idle', true);
        return;
      }
      scrubTo('run-up', clamped * CLIP_MARKERS.strikeContact);
    },
    aim(x: number, y: number, nextPower: number, nextCurve: number): void {
      aimX = x;
      aimY = y;
      power = nextPower;
      curve = nextCurve;
    },
    dive(zone: DiveZone | null, progress: number, caught: boolean): void {
      if (caught) {
        scrubTo('catch', CLIP_MARKERS.catchAttach);
        return;
      }
      if (zone) {
        reaction = null;
        scrubTo(`dive-${zone}`, clamp01(progress) * CLIP_MARKERS.fullStretch);
        return;
      }
      if (clip.startsWith('dive-') || clip === 'catch') {
        play('get-up', false);
      }
    },
    tell(side: 'left' | 'centre' | 'right' | null): void {
      tellSide = side;
    },
    react(outcome: 'goal' | 'miss' | 'reset'): void {
      if (outcome === 'reset') {
        reaction = null;
        play('idle', true);
        return;
      }
      reaction = outcome;
      reactionTime = 0;
      play(outcome === 'goal' ? 'cheer' : 'frustration', false);
    },
    followThrough(): void {
      if (clip === 'strike' || clip === 'cheer' || clip === 'frustration') {
        return;
      }
      play('strike', false);
    },
    update(seconds: number): void {
      if (reaction) {
        reactionTime += seconds;
        if (reactionTime > 1.3) {
          reaction = null;
          play('idle', true);
        }
      }
      if (scrub !== null) {
        const action = actions.get(clip);
        if (action) {
          action.time = scrub;
        }
        mixer.update(0);
      } else {
        mixer.update(seconds);
      }
      applyLayers(rig, aimX, aimY, power, curve, tellSide);
    },
    handWorld(side: 'L' | 'R', out: Vector3): void {
      const bone = side === 'L' ? rig.handL : rig.handR;
      bone.getWorldPosition(out);
    },
    footWorld(out: Vector3): void {
      rig.footR.getWorldPosition(out);
    },
  };
  player.update(0);
  return player;

  function play(name: string, loop: boolean): void {
    if (clip === name && scrub === null) {
      return;
    }
    const next = actions.get(name);
    if (!next) {
      return;
    }
    const previous = scrub === null ? actions.get(clip) : undefined;
    for (const [key, action] of actions) {
      if (key !== name && action !== previous) {
        action.stop();
      }
    }
    next.reset();
    next.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = true;
    next.play();
    if (previous && previous !== next) {
      previous.crossFadeTo(next, 0.14, false);
    }
    clip = name;
    scrub = null;
  }

  function scrubTo(name: string, time: number): void {
    const next = actions.get(name);
    if (!next) {
      return;
    }
    if (clip !== name) {
      holdOnly(name);
      next.reset();
      next.setLoop(LoopOnce, 1);
      next.play();
      clip = name;
    }
    scrub = time;
  }

  function holdOnly(name: string): void {
    for (const [key, action] of actions) {
      if (key !== name) {
        action.stop();
      }
    }
  }
}

interface Rig {
  root: Group;
  mesh: SkinnedMesh;
  chest: Bone;
  spine: Bone;
  handL: Bone;
  handR: Bone;
  footR: Bone;
  upperL: Bone;
  upperR: Bone;
  foreL: Bone;
  foreR: Bone;
  thighL: Bone;
  thighR: Bone;
  hips: Bone;
  rest: Map<Bone, Quaternion>;
  places: Map<Bone, Vector3>;
}

function buildRig(options: {
  shirt: string;
  hair: string;
  role: 'shooter' | 'keeper';
  shadows: boolean;
}): Rig {
  const root = new Group();
  const bones: Bone[] = [];
  const named = new Map<string, Bone>();
  const add = (name: string, parent: Bone | Group, x: number, y: number, z: number): Bone => {
    const bone = new Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    parent.add(bone);
    bones.push(bone);
    named.set(name, bone);
    return bone;
  };
  const hips = add('hips', root, 0, 0.96, 0);
  const spine = add('spine', hips, 0, 0.14, 0);
  const spine2 = add('spine2', spine, 0, 0.16, 0);
  const chest = add('chest', spine2, 0, 0.16, 0);
  const neck = add('neck', chest, 0, 0.2, 0);
  add('head', neck, 0, 0.02, 0);
  const clavicleL = add('clavicleL', chest, -0.1, 0.12, 0);
  const upperL = add('upperArmL', clavicleL, -0.12, 0, 0);
  const foreL = add('forearmL', upperL, 0, -UPPER, 0);
  const handL = add('handL', foreL, 0, -FORE, 0);
  const clavicleR = add('clavicleR', chest, 0.1, 0.12, 0);
  const upperR = add('upperArmR', clavicleR, 0.12, 0, 0);
  const foreR = add('forearmR', upperR, 0, -UPPER, 0);
  const handR = add('handR', foreR, 0, -FORE, 0);
  const thighL = add('thighL', hips, -0.1, -0.04, 0);
  const shinL = add('shinL', thighL, 0, -THIGH, 0);
  add('footL', shinL, 0, -SHIN, 0.02);
  const thighR = add('thighR', hips, 0.1, -0.04, 0);
  const shinR = add('shinR', thighR, 0, -THIGH, 0);
  const footR = add('footR', shinR, 0, -SHIN, 0.02);

  poseArms(upperL, foreL, -1);
  poseArms(upperR, foreR, 1);
  root.updateMatrixWorld(true);

  const shirt = new Color(options.shirt);
  const hair = new Color(options.hair);
  const skin = new Color('#e4b48c');
  const shorts = new Color('#1b2430');
  const boot = new Color('#1a1208');
  const sock = new Color('#f4efe4');
  const geometry = new BufferGeometry();
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const skinIndex: number[] = [];
  const skinWeight: number[] = [];
  const vertex = new Vector3();
  const skinPart = (
    bone: Bone,
    geometryPart: BufferGeometry,
    color: Color,
    parent: Bone | null,
    child: Bone | null,
    length: number,
  ): void => {
    const boneIndex = bones.indexOf(bone);
    const parentIndex = parent ? bones.indexOf(parent) : boneIndex;
    const childIndex = child ? bones.indexOf(child) : boneIndex;
    const position = geometryPart.getAttribute('position');
    const partIndex = geometryPart.getIndex();
    const base = positions.length / 3;
    for (let point = 0; point < position.count; point += 1) {
      vertex.fromBufferAttribute(position, point);
      const along = length <= 0 ? 1 : clamp01(-vertex.y / length);
      const primary = boneIndex;
      let secondary = boneIndex;
      let primaryWeight = 1;
      if (length <= 0 && parent) {
        primaryWeight = 0.5;
        secondary = parentIndex;
      } else if (parent && along < 0.3) {
        const blend = along / 0.3;
        primaryWeight = 0.28 + 0.72 * blend;
        secondary = parentIndex;
      } else if (child && along > 0.7) {
        const blend = (along - 0.7) / 0.3;
        primaryWeight = 1 - 0.72 * Math.min(1, blend);
        secondary = childIndex;
      }
      vertex.applyMatrix4(bone.matrixWorld);
      positions.push(vertex.x, vertex.y, vertex.z);
      colors.push(color.r, color.g, color.b);
      skinIndex.push(primary, secondary, 0, 0);
      skinWeight.push(primaryWeight, 1 - primaryWeight, 0, 0);
    }
    if (!partIndex) {
      return;
    }
    for (let cursor = 0; cursor < partIndex.count; cursor += 1) {
      index.push(base + partIndex.getX(cursor));
    }
  };
  const limb = (
    bone: Bone,
    parent: Bone | null,
    child: Bone | null,
    radiusTop: number,
    radiusBottom: number,
    length: number,
    color: Color,
    overlap: number,
  ): void => {
    const cylinder = new CylinderGeometry(radiusTop, radiusBottom, length + overlap * 2, 12);
    cylinder.translate(0, -(length / 2) + overlap, 0);
    skinPart(bone, cylinder, color, parent, child, length);
  };
  const joint = (bone: Bone, other: Bone, radius: number, color: Color): void => {
    const sphere = new SphereGeometry(radius, 10, 8);
    skinPart(bone, sphere, color, other, null, 0);
  };
  limb(hips, null, spine, 0.18, 0.16, 0.22, shorts, 0.04);
  limb(spine, hips, spine2, 0.15, 0.155, 0.16, shirt, 0.05);
  limb(spine2, spine, chest, 0.16, 0.2, 0.16, shirt, 0.05);
  limb(chest, spine2, neck, 0.23, 0.18, 0.24, shirt, 0.05);
  limb(neck, chest, named.get('head') ?? neck, 0.09, 0.075, 0.14, skin, 0.07);
  const skull = new SphereGeometry(0.125, 14, 12);
  skull.translate(0, 0.02, 0);
  const head = named.get('head');
  if (!head) {
    throw new Error('The head bone is missing');
  }
  skinPart(head, skull, skin, neck, null, 0);
  const cap = new SphereGeometry(0.13, 14, 10);
  cap.scale(1.02, 0.62, 1.05);
  cap.translate(0, 0.14, -0.02);
  skinPart(head, cap, hair, null, null, 0);
  joint(upperL, chest, 0.085, shirt);
  joint(upperR, chest, 0.085, shirt);
  limb(upperL, chest, foreL, 0.09, 0.07, UPPER, shirt, 0.16);
  limb(foreL, upperL, handL, 0.068, 0.052, FORE, skin, 0.08);
  limb(upperR, chest, foreR, 0.09, 0.07, UPPER, shirt, 0.16);
  limb(foreR, upperR, handR, 0.068, 0.052, FORE, skin, 0.08);
  joint(foreL, handL, 0.048, skin);
  joint(foreR, handR, 0.048, skin);
  const gloveL = new SphereGeometry(0.07, 10, 8);
  skinPart(handL, gloveL, sock, foreL, null, 0);
  const gloveR = new SphereGeometry(0.07, 10, 8);
  skinPart(handR, gloveR, sock, foreR, null, 0);
  limb(thighL, hips, shinL, 0.11, 0.075, THIGH, shorts, 0.12);
  limb(shinL, thighL, named.get('footL') ?? shinL, 0.07, 0.05, SHIN, sock, 0.07);
  limb(thighR, hips, shinR, 0.11, 0.075, THIGH, shorts, 0.12);
  limb(shinR, thighR, footR, 0.07, 0.05, SHIN, sock, 0.07);
  joint(shinL, thighL, 0.09, skin);
  joint(shinR, thighR, 0.09, skin);
  const bootGeo = new SphereGeometry(0.075, 10, 8);
  bootGeo.scale(1, 0.5, 1.6);
  bootGeo.translate(0, -0.02, 0.07);
  const footL = named.get('footL');
  if (!footL) {
    throw new Error('The foot bone is missing');
  }
  skinPart(footL, bootGeo, boot, shinL, null, 0);
  const bootGeoR = bootGeo.clone();
  skinPart(footR, bootGeoR, boot, shinR, null, 0);

  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(skinWeight, 4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new SkinnedMesh(
    geometry,
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.02 }),
  );
  mesh.castShadow = options.shadows;
  root.add(mesh);
  mesh.add(hips);
  root.updateMatrixWorld(true);
  const skeleton = new Skeleton(bones);
  mesh.bind(skeleton);
  if (options.role === 'shooter') {
    chest.add(numberPlate());
  }
  const rest = new Map<Bone, Quaternion>();
  const places = new Map<Bone, Vector3>();
  for (const bone of bones) {
    rest.set(bone, bone.quaternion.clone());
    places.set(bone, bone.position.clone());
  }
  return {
    root,
    mesh,
    chest,
    spine,
    handL,
    handR,
    footR,
    upperL,
    upperR,
    foreL,
    foreR,
    thighL,
    thighR,
    hips,
    rest,
    places,
  };
}

function poseArms(upper: Bone, fore: Bone, side: number): void {
  upper.rotation.z = side * 0.22;
  upper.rotation.x = 0.18;
  fore.rotation.x = -0.28;
}

function numberPlate(): Mesh {
  const material = new MeshBasicMaterial({ color: '#f7f1e4' });
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = '#f7f1e4';
      context.font = '700 96px sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('9', 64, 72);
      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      material.map = texture;
      material.color.set('#ffffff');
    }
  }
  const plate = new Mesh(new PlaneGeometry(0.18, 0.2), material);
  plate.position.set(0, 0, -0.16);
  plate.rotation.y = Math.PI;
  return plate;
}

function buildClips(rig: Rig, goalWidth: number, goalHeight: number): AnimationClip[] {
  const idle = clipFromPose('idle', rig, 1.6, () => undefined, true);
  const runUp = keyedClip('run-up', rig, [0, 0.35, CLIP_MARKERS.strikeContact], (time) => {
    const plant = time / CLIP_MARKERS.strikeContact;
    rig.thighR.quaternion.copy(swing(rig.rest.get(rig.thighR) as Quaternion, -1.15 * plant));
    rig.thighL.quaternion.copy(swing(rig.rest.get(rig.thighL) as Quaternion, 0.7 * plant));
    rig.upperL.quaternion.copy(swing(rig.rest.get(rig.upperL) as Quaternion, 0.5 * plant));
    rig.upperR.quaternion.copy(swing(rig.rest.get(rig.upperR) as Quaternion, -0.45 * plant));
  });
  const strike = keyedClip('strike', rig, [0, 0.18, 0.4], (time) => {
    const follow = time / 0.4;
    rig.thighR.quaternion.copy(swing(rig.rest.get(rig.thighR) as Quaternion, -1.15 + follow * 0.9));
    rig.upperL.quaternion.copy(swing(rig.rest.get(rig.upperL) as Quaternion, 0.5 - follow * 0.8));
  });
  const cheer = keyedClip('cheer', rig, [0, 0.3], (time) => {
    const lift = time / 0.3;
    rig.upperL.quaternion.copy(raiseArm(rig.rest.get(rig.upperL) as Quaternion, -1, lift));
    rig.upperR.quaternion.copy(raiseArm(rig.rest.get(rig.upperR) as Quaternion, 1, lift));
  });
  const frustration = keyedClip('frustration', rig, [0, 0.3], (time) => {
    rig.spine.quaternion.copy(swing(rig.rest.get(rig.spine) as Quaternion, 0.45 * (time / 0.3)));
  });
  const getUp = clipFromPose('get-up', rig, 0.4, () => undefined, false);
  const catchClip = keyedClip('catch', rig, [0, CLIP_MARKERS.catchAttach], (time) => {
    const tuck = time / CLIP_MARKERS.catchAttach;
    aimBoth(rig, new Vector3(0, 1.15, 0.35), tuck);
  });
  const dives = (
    ['low-left', 'high-left', 'low-centre', 'high-centre', 'low-right', 'high-right'] as const
  ).map((zone) =>
    keyedClip(
      `dive-${zone}`,
      rig,
      [0, CLIP_MARKERS.fullStretch * 0.45, CLIP_MARKERS.fullStretch],
      (time) => {
        const linear = time / CLIP_MARKERS.fullStretch;
        if (linear <= 0) {
          return;
        }
        const eased = linear * linear * (3 - 2 * linear);
        const centre = zonePoint(zone, goalWidth, goalHeight);
        const sign = centre.x === 0 ? 0 : centre.x > 0 ? 1 : -1;
        aimBoth(rig, new Vector3(centre.x - sign * SIDESTEP, centre.y, 0.3), eased);
      },
    ),
  );
  restore(rig);
  return [idle, runUp, strike, cheer, frustration, getUp, catchClip, ...dives];
}

function zonePoint(
  zone: DiveZone,
  goalWidth: number,
  goalHeight: number,
): { x: number; y: number } {
  const column = goalWidth / 3;
  const low = goalHeight * 0.25;
  const high = goalHeight * 0.75;
  switch (zone) {
    case 'low-left':
      return { x: -column, y: low };
    case 'high-left':
      return { x: -column, y: high };
    case 'low-centre':
      return { x: 0, y: low };
    case 'high-centre':
      return { x: 0, y: high };
    case 'low-right':
      return { x: column, y: low };
    case 'high-right':
      return { x: column, y: high };
    default: {
      const never: never = zone;
      return never;
    }
  }
}

function keyedClip(
  name: string,
  rig: Rig,
  times: readonly number[],
  pose: (time: number) => void,
): AnimationClip {
  const samples = new Map<Bone, number[]>();
  const places = new Map<Bone, number[]>();
  for (const time of times) {
    restore(rig);
    pose(time);
    rig.root.updateMatrixWorld(true);
    for (const [bone] of rig.rest) {
      const rotation = samples.get(bone) ?? [];
      rotation.push(bone.quaternion.x, bone.quaternion.y, bone.quaternion.z, bone.quaternion.w);
      samples.set(bone, rotation);
      const place = places.get(bone) ?? [];
      place.push(bone.position.x, bone.position.y, bone.position.z);
      places.set(bone, place);
    }
  }
  restore(rig);
  const tracks = [...samples.entries()].map(
    ([bone, values]) => new QuaternionKeyframeTrack(`${bone.name}.quaternion`, [...times], values),
  );
  for (const [bone, values] of places) {
    if (positionMoves(values)) {
      tracks.push(new VectorKeyframeTrack(`${bone.name}.position`, [...times], values));
    }
  }
  return new AnimationClip(name, times[times.length - 1] ?? 0, tracks);
}

function positionMoves(values: readonly number[]): boolean {
  const originX = values[0] ?? 0;
  const originY = values[1] ?? 0;
  const originZ = values[2] ?? 0;
  for (let index = 3; index < values.length; index += 3) {
    const x = values[index] ?? 0;
    const y = values[index + 1] ?? 0;
    const z = values[index + 2] ?? 0;
    if (
      Math.abs(x - originX) > 1e-4 ||
      Math.abs(y - originY) > 1e-4 ||
      Math.abs(z - originZ) > 1e-4
    ) {
      return true;
    }
  }
  return false;
}

function clipFromPose(
  name: string,
  rig: Rig,
  duration: number,
  pose: () => void,
  breathe: boolean,
): AnimationClip {
  return keyedClip(name, rig, breathe ? [0, duration * 0.5, duration] : [0, duration], (time) => {
    pose();
    if (breathe) {
      const lift = time > 0 && time < duration ? 0.06 : 0;
      rig.spine.quaternion.copy(swing(rig.rest.get(rig.spine) as Quaternion, lift));
    }
  });
}

function aimBoth(rig: Rig, target: Vector3, amount: number): void {
  const home = rig.places.get(rig.hips);
  if (home) {
    rig.hips.position.set(
      home.x + target.x * 0.62 * amount,
      home.y + (target.y - home.y) * 0.85 * amount,
      home.z + (target.z - home.z) * 0.55 * amount,
    );
  }
  const posed = solveArm(rig.upperL, rig.foreL, target.clone().add(new Vector3(-0.16, 0, 0)));
  const posedR = solveArm(rig.upperR, rig.foreR, target.clone().add(new Vector3(0.16, 0, 0)));
  rig.upperL.quaternion.copy(rig.rest.get(rig.upperL) as Quaternion).slerp(posed.upper, amount);
  rig.foreL.quaternion.copy(rig.rest.get(rig.foreL) as Quaternion).slerp(posed.fore, amount);
  rig.upperR.quaternion.copy(rig.rest.get(rig.upperR) as Quaternion).slerp(posedR.upper, amount);
  rig.foreR.quaternion.copy(rig.rest.get(rig.foreR) as Quaternion).slerp(posedR.fore, amount);
  rig.spine.quaternion.copy(
    swing(rig.rest.get(rig.spine) as Quaternion, -0.9 * amount * Math.sign(target.x || 1)),
  );
}

function solveArm(
  upper: Bone,
  fore: Bone,
  target: Vector3,
): { upper: Quaternion; fore: Quaternion } {
  upper.updateWorldMatrix(true, true);
  const shoulder = new Vector3();
  upper.getWorldPosition(shoulder);
  const toTarget = target.clone().sub(shoulder);
  const distance = Math.max(toTarget.length(), 0.05);
  toTarget.multiplyScalar(1 / distance);
  const reach = Math.min(distance, UPPER + FORE - 0.02);
  const along = (UPPER * UPPER - FORE * FORE + reach * reach) / (2 * reach);
  const height = Math.sqrt(Math.max(0, UPPER * UPPER - along * along));
  const pole = new Vector3(shoulder.x >= 0 ? 0.4 : -0.4, -0.2, 0.6);
  pole.addScaledVector(toTarget, -pole.dot(toTarget));
  if (pole.lengthSq() < 1e-6) {
    pole.set(0, 0, 1);
  }
  pole.normalize();
  const elbow = shoulder.clone().addScaledVector(toTarget, along).addScaledVector(pole, height);
  const upperQuat = aimBone(upper, elbow);
  upper.quaternion.copy(upperQuat);
  upper.updateMatrixWorld(true);
  const foreQuat = aimBone(fore, target);
  return { upper: upperQuat, fore: foreQuat };
}

function aimBone(bone: Bone, target: Vector3): Quaternion {
  const origin = new Vector3();
  bone.getWorldPosition(origin);
  scratch.copy(target).sub(origin);
  if (bone.parent) {
    bone.parent.getWorldQuaternion(parentQuat);
    scratch.applyQuaternion(parentQuat.invert());
  }
  if (scratch.lengthSq() < 1e-8) {
    return bone.quaternion.clone();
  }
  scratch.normalize();
  aimQuat.setFromUnitVectors(downAxis, scratch);
  return aimQuat.clone();
}

function restore(rig: Rig): void {
  for (const [bone, quaternion] of rig.rest) {
    bone.quaternion.copy(quaternion);
    const place = rig.places.get(bone);
    if (place) {
      bone.position.copy(place);
    }
  }
}

function swing(rest: Quaternion, radians: number): Quaternion {
  const extra = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), radians);
  return rest.clone().multiply(extra);
}

function raiseArm(rest: Quaternion, side: number, amount: number): Quaternion {
  const extra = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), side * -1.4 * amount);
  return rest.clone().multiply(extra);
}

const layerQuat = new Quaternion();
const axisX = new Vector3(1, 0, 0);
const axisY = new Vector3(0, 1, 0);
const axisZ = new Vector3(0, 0, 1);
const handNow = new Vector3();

function applyLayers(
  rig: Rig,
  aimX: number,
  aimY: number,
  power: number,
  curve: number,
  tell: 'left' | 'centre' | 'right' | null,
): void {
  layerQuat.setFromAxisAngle(axisZ, -aimX * 0.08);
  rig.chest.quaternion.multiply(layerQuat);
  layerQuat.setFromAxisAngle(axisX, (1.2 - aimY) * 0.05 - power * 0.12);
  rig.chest.quaternion.multiply(layerQuat);
  layerQuat.setFromAxisAngle(axisY, curve * 0.15);
  rig.chest.quaternion.multiply(layerQuat);
  if (tell === 'left' || tell === 'right') {
    layerQuat.setFromAxisAngle(axisZ, (tell === 'left' ? 1 : -1) * 0.18);
    rig.chest.quaternion.multiply(layerQuat);
  }
}

/** Close a gap of a few centimetres. A larger gap means the clip is wrong, so it stays. */
function nudgeHand(bone: Bone, x: number, y: number, z: number): void {
  bone.getWorldPosition(handNow);
  const gapX = x - handNow.x;
  const gapY = y - handNow.y;
  const gapZ = z - handNow.z;
  const gap = Math.hypot(gapX, gapY, gapZ);
  if (gap > 0.08 || gap < 0.001) {
    return;
  }
  bone.position.x += gapX;
  bone.position.y += gapY;
  bone.position.z += gapZ;
}

function clamp01(value: number): number {
  if (value < 0) {
    return 0;
  }
  if (value > 1) {
    return 1;
  }
  return value;
}
