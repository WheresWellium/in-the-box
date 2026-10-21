import type { DiveZone, TimingGrade } from '@/core';
import { GLTFLoader, type GLTFLoaderPlugin } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import {
  AnimationClip,
  AnimationMixer,
  CanvasTexture,
  DataTexture,
  Group,
  LoopOnce,
  LoopRepeat,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  Quaternion,
  QuaternionKeyframeTrack,
  SRGBColorSpace,
  Vector3,
  VectorKeyframeTrack,
  type Object3D,
} from 'three';

import { createInertiaBlend } from './anim/inertial';
import { pinFootLive } from './anim/pose-session';
import foxCaptainUrl from '../../assets/characters/fox-captain.glb?url';

export const CLIP_MARKERS = {
  strikeContact: 0.7,
  diveCommit: 0,
  fullStretch: 0.45,
  tellStart: 0,
  catchAttach: 0.2,
} as const;

/**
 * Actor beats. The sim names the marker. The mixer shows that frame.
 * Shooter: idle, run-up (scrubbed to strikeContact), strike (same source
 * frame), cheer or frustration, idle.
 * Keeper: idle, dive or catch (scrubbed to fullStretch or catchAttach),
 * then an eased landing back to cheer or idle.
 * A side save stays on the dive that reached the ball. The centre catch
 * is only the chest claim.
 */
const DIVE_RECOVER_S = 0.32;

function blendFor(from: string, wasScrubbing: boolean): number {
  if (from.startsWith('dive-') || from === 'catch') {
    return DIVE_RECOVER_S;
  }
  return wasScrubbing ? 0.12 : 0.16;
}

/** Standing height of the packed fox at the file's 0.01 scale, in metres. */
const FOX_HEIGHT_M = 1.635;
const KICK_CONTACT_S = 13 / 24;
/** Stop before the clip sits down. The leg is through the ball. The chest is still up. */
const KICK_FOLLOW_S = 21 / 24;
const WAVE_START_S = 12 / 24;
const WAVE_END_S = 43 / 24;
const SIDESTEP = 0.7;
const HIP_SLIDE_X = 0.8;
const HIP_LERP_Y = 0.58;
const HIP_LERP_Z = 0.28;

const DIVE_ZONES: readonly DiveZone[] = [
  'low-left',
  'high-left',
  'low-centre',
  'high-centre',
  'low-right',
  'high-right',
];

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
  aim(x: number, y: number, power: number, curve: number, grade: TimingGrade | null): void;
  dive(zone: DiveZone | null, progress: number, caught: boolean): void;
  tell(side: 'left' | 'centre' | 'right' | null): void;
  react(outcome: 'goal' | 'miss' | 'reset'): void;
  followThrough(seconds: number): void;
  update(seconds: number): void;
  handWorld(side: 'L' | 'R', out: Vector3): void;
  footWorld(out: Vector3): void;
}

interface FoxTemplate {
  model: Object3D;
  kick: AnimationClip;
  wave: AnimationClip;
}

interface TrackSamples {
  quaternion: number[];
  position: number[];
}

interface ProbeRig {
  model: Object3D;
  hips: Object3D;
  spine: Object3D;
  upperL: Object3D;
  upperR: Object3D;
  foreL: Object3D;
  foreR: Object3D;
  upperLenL: number;
  foreLenL: number;
  upperLenR: number;
  foreLenR: number;
  rest: Map<Object3D, Quaternion>;
  places: Map<Object3D, Vector3>;
}

interface FoxBones {
  chest: Object3D;
  handL: Object3D;
  handR: Object3D;
  footR: Object3D;
}

let template: FoxTemplate | null = null;
let loading: Promise<void> | null = null;
let authoredClips: AnimationClip[] | null = null;
let contactGap = Number.NaN;
const proceduralClips = new Map<string, AnimationClip[]>();

const HANDOFF_BONES = [
  'mixamorigHips',
  'mixamorigRightUpLeg',
  'mixamorigRightLeg',
  'mixamorigRightFoot',
  'mixamorigLeftUpLeg',
  'mixamorigLeftLeg',
  'mixamorigLeftFoot',
] as const;

/** Radians, and hip travel in metres, between the run-up's last frame and the strike's first. */
export function strikeContactGap(): number {
  if (!Number.isFinite(contactGap)) {
    throw new Error('Fox captain clips have not been built');
  }
  return contactGap;
}

/**
 * Mixamo's bone axis is local +Y. The old arcade skeleton pointed down -Y.
 */
const downAxis = new Vector3(0, 1, 0);
const aimScratch = new Vector3();
const parentQuat = new Quaternion();
const aimQuat = new Quaternion();
const hipOrigin = new Vector3();
const hipWorld = new Vector3();
const handNow = new Vector3();
const axisX = new Vector3(1, 0, 0);
const axisY = new Vector3(0, 1, 0);
const axisZ = new Vector3(0, 0, 1);
const layerQuat = new Quaternion();
const posedQuat = new Quaternion();
const bindDir = new Vector3();
const correctedWorld = new Quaternion();
const currentWorld = new Quaternion();
const identityQuat = new Quaternion();
const swingDelta = new Quaternion();

/**
 * How far each torso bone may leave the standing pose, in radians.
 * Yaw-only limits still let the chest pitch until the head is by the hip.
 */
const TORSO_FACING: readonly { name: string; maxSwing: number }[] = [
  { name: 'mixamorigHips', maxSwing: 0.22 },
  { name: 'mixamorigSpine', maxSwing: 0.28 },
  { name: 'mixamorigSpine1', maxSwing: 0.24 },
  { name: 'mixamorigSpine2', maxSwing: 0.22 },
  { name: 'mixamorigLeftShoulder', maxSwing: 0.5 },
  { name: 'mixamorigRightShoulder', maxSwing: 0.5 },
  { name: 'mixamorigNeck', maxSwing: 0.3 },
  { name: 'mixamorigHead', maxSwing: 0.35 },
];

/** Arms may balance a kick. They may not windmill through the chest. */
const ARM_FACING: readonly { name: string; maxSwing: number }[] = [
  { name: 'mixamorigLeftArm', maxSwing: 1.05 },
  { name: 'mixamorigRightArm', maxSwing: 1.05 },
  { name: 'mixamorigLeftForeArm', maxSwing: 0.85 },
  { name: 'mixamorigRightForeArm', maxSwing: 0.85 },
  { name: 'mixamorigLeftHand', maxSwing: 0.6 },
  { name: 'mixamorigRightHand', maxSwing: 0.6 },
];

const HELD_WITH_ARMS: readonly { name: string; maxSwing: number }[] = [
  ...TORSO_FACING,
  ...ARM_FACING,
];

/**
 * Loads the packed fox once. Tests pass the file bytes because Node cannot
 * decode the JPEG; the browser loads the real texture from the bundled URL.
 */
export async function loadFoxCaptain(bytes?: ArrayBuffer): Promise<void> {
  if (template) {
    return;
  }
  if (loading) {
    await loading;
    return;
  }
  loading = readFox(bytes)
    .then((loaded) => {
      template = loaded;
    })
    .catch((error: unknown) => {
      loading = null;
      throw error;
    });
  await loading;
}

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
  const fox = requireFox();
  const group = new Group();
  const visual = new Group();
  if (options.facing === 'goal') {
    visual.rotation.y = Math.PI;
  }
  group.add(visual);

  const model = cloneSkeleton(fox.model);
  model.scale.multiplyScalar(options.height / FOX_HEIGHT_M);
  const bones = dressFox(model, options.shadows, options.role, options.shirt);
  const clips = clipsFor(options.height, options.goalWidth, options.goalHeight);
  const mixer = new AnimationMixer(model);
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
  let strikeGrade: TimingGrade | null = null;
  let tellSide: 'left' | 'centre' | 'right' | null = null;
  let reaction: 'goal' | 'miss' | null = null;
  let reactionTime = 0;
  let afterDive: 'cheer' | 'idle' | null = null;
  let readyTime = 0;
  let plantWeight = 0;
  let plantCaptured = false;
  let checkWeight = 0;
  let holdScrub = Number.NaN;
  const plantPoint = new Vector3();
  const inertia = createInertiaBlend();
  const checkAxis = new Vector3(1, 0, 0);
  const checkSwing = new Quaternion();
  const runUpTicks = Math.round(CLIP_MARKERS.strikeContact * 60);
  const holdTime = (Math.floor(runUpTicks * 0.45) / runUpTicks) * CLIP_MARKERS.strikeContact;
  const gloveL = new Vector3();
  const gloveR = new Vector3();
  let gloves = false;
  const torsoHome = new Map<string, Quaternion>();

  const player: MatchPlayer = {
    group,
    reach(leftX, leftY, leftZ, rightX, rightY, rightZ): void {
      gloveL.set(leftX, leftY, leftZ);
      gloveR.set(rightX, rightY, rightZ);
      gloves = true;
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
    aim(
      x: number,
      y: number,
      nextPower: number,
      nextCurve: number,
      grade: TimingGrade | null,
    ): void {
      aimX = x;
      aimY = y;
      power = nextPower;
      curve = nextCurve;
      strikeGrade = grade;
    },
    dive(zone: DiveZone | null, progress: number, caught: boolean): void {
      const central = zone === 'low-centre' || zone === 'high-centre';
      if (caught && (zone === null || central)) {
        scrubTo('catch', CLIP_MARKERS.catchAttach);
        return;
      }
      if (zone) {
        reaction = null;
        const clamped = clamp01(progress);
        const shaped = caught && clamped > 0.85 ? 1 : smoothStep(clamped);
        scrubTo(`dive-${zone}`, shaped * CLIP_MARKERS.fullStretch);
        return;
      }
      if (clip.startsWith('dive-') || clip === 'catch') {
        if (afterDive === 'cheer') {
          afterDive = null;
          reaction = 'goal';
          reactionTime = 0;
          play('cheer', false);
          return;
        }
        afterDive = null;
        reaction = null;
        play('idle', true);
      }
    },
    tell(side: 'left' | 'centre' | 'right' | null): void {
      tellSide = side;
    },
    react(outcome: 'goal' | 'miss' | 'reset'): void {
      if (outcome === 'reset') {
        reaction = null;
        afterDive = null;
        play('idle', true);
        return;
      }
      if (options.role === 'keeper' && outcome === 'goal') {
        afterDive = 'cheer';
        if (!clip.startsWith('dive-') && clip !== 'catch') {
          reaction = 'goal';
          reactionTime = 0;
          play('cheer', false);
        }
        return;
      }
      if (options.role === 'keeper' && clip.startsWith('dive-')) {
        afterDive = 'idle';
        return;
      }
      reaction = outcome;
      reactionTime = 0;
      play(outcome === 'goal' ? 'cheer' : 'frustration', false);
    },
    followThrough(seconds: number): void {
      if (clip === 'cheer' || clip === 'frustration') {
        return;
      }
      const clipDuration = KICK_FOLLOW_S - KICK_CONTACT_S;
      const time = seconds < 0 ? 0 : seconds > clipDuration ? clipDuration : seconds;
      scrubTo('strike', time);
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
      }
      // A zero time delta does not rewrite a keyed bone. Lean applied on top
      // of the previous frame would keep turning the torso.
      markMixerDirty(mixer);
      mixer.update(scrub !== null ? 0 : seconds);
      inertia.apply(model, seconds);
      applyCheckStep(updateCheckStep(seconds));
      easePlant(seconds);
      const reaching = clip.startsWith('dive-') || clip === 'catch';
      if (!reaching) {
        holdTorso(model, torsoHome, true);
      }
      if (clip === 'run-up' || clip === 'strike') {
        const weight =
          clip === 'run-up'
            ? clamp01((scrub ?? 0) / CLIP_MARKERS.strikeContact)
            : 1 - clamp01((actions.get('strike')?.time ?? 0) / 0.45) * 0.55;
        poseStrike(
          model,
          torsoHome,
          weight,
          aimX,
          aimY,
          strikeGrade === 'poor' && clip === 'strike',
        );
      } else if (!reaching) {
        applyLayers(bones.chest, aimX, aimY, power, curve, tellSide);
      }
      if (gloves) {
        nudgeHand(bones.handL, gloveL.x, gloveL.y, gloveL.z);
        nudgeHand(bones.handR, gloveR.x, gloveR.y, gloveR.z);
      }
      if (options.role === 'keeper' && clip === 'idle') {
        readyTime += seconds;
        const wave = Math.sin(readyTime * 2.1);
        bendBone(model, torsoHome, 'mixamorigLeftArm', axisZ, 0.22 + wave * 0.07);
        bendBone(model, torsoHome, 'mixamorigRightArm', axisZ, -(0.22 + wave * 0.07));
        if (tellSide === 'left' || tellSide === 'right') {
          const hips = model.getObjectByName('mixamorigHips');
          if (hips) {
            hips.position.x += tellSide === 'left' ? 2.4 : -2.4;
          }
        }
      } else if (options.role === 'shooter' && clip === 'idle') {
        readyTime += seconds;
        const breath = Math.sin(readyTime * 1.85);
        bendBone(model, torsoHome, 'mixamorigLeftArm', axisZ, 0.08 + breath * 0.025);
        bendBone(model, torsoHome, 'mixamorigRightArm', axisZ, -(0.08 + breath * 0.025));
      }
    },
    handWorld(side: 'L' | 'R', out: Vector3): void {
      const bone = side === 'L' ? bones.handL : bones.handR;
      bone.getWorldPosition(out);
    },
    footWorld(out: Vector3): void {
      bones.footR.getWorldPosition(out);
    },
  };

  play('idle', true);
  player.update(0);
  rememberTorso(model, torsoHome);
  if (options.role === 'shooter') {
    bones.chest.add(createNumberPlate(bones.chest));
  }
  visual.add(model);
  return player;

  function play(name: string, loop: boolean): void {
    if (clip === name && scrub === null) {
      return;
    }
    const next = actions.get(name);
    if (!next) {
      return;
    }
    const wasScrubbing = scrub !== null;
    const previous = actions.get(clip);
    for (const [key, action] of actions) {
      if (key !== name) {
        action.stop();
      }
    }
    if (clip !== '' && clip !== name) {
      inertia.noteSwitch(blendFor(clip, wasScrubbing));
    }
    next.reset();
    next.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = true;
    next.play();
    if (previous && previous !== next) {
      previous.stop();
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
      const softEntry = scrub === null && time <= 0.05;
      if (clip !== '' && softEntry) {
        inertia.noteSwitch(0.12);
      }
      for (const [key, action] of actions) {
        if (key !== name) {
          action.stop();
        }
      }
      next.reset();
      next.setLoop(LoopOnce, 1);
      next.play();
      clip = name;
    }
    scrub = time;
  }

  function updateCheckStep(seconds: number): number {
    const same =
      clip === 'run-up' &&
      scrub !== null &&
      Math.abs(scrub - holdScrub) < 1e-4 &&
      Math.abs(scrub - holdTime) < 0.02;
    if (!same) {
      holdScrub = scrub ?? Number.NaN;
    }
    const target = same && seconds > 0 ? 1 : 0;
    const keep = seconds > 0 ? Math.exp(-(4 / 0.12) * seconds) : 1;
    checkWeight = target + (checkWeight - target) * keep;
    return checkWeight;
  }

  function applyCheckStep(weight: number): void {
    if (weight <= 0.001) {
      return;
    }
    const hips = model.getObjectByName('mixamorigHips');
    const spine = model.getObjectByName('mixamorigSpine');
    if (hips) {
      hips.position.x += 1.6 * weight;
      hips.position.y -= 2.4 * weight;
    }
    if (spine) {
      checkSwing.setFromAxisAngle(checkAxis, 0.07 * weight);
      spine.quaternion.multiply(checkSwing);
    }
  }

  function easePlant(seconds: number): void {
    const target = plantGoal();
    if (target === 0 && plantWeight <= 0.02) {
      plantCaptured = false;
      plantWeight = 0;
      return;
    }
    const foot = model.getObjectByName('mixamorigLeftFoot');
    if (!plantCaptured && target === 1 && foot) {
      foot.getWorldPosition(plantPoint);
      plantCaptured = true;
    }
    const keep = seconds > 0 ? Math.exp(-(4 / 0.12) * seconds) : 1;
    plantWeight = target + (plantWeight - target) * keep;
    if (plantCaptured && plantWeight > 0.001) {
      pinFootLive(model, 'L', plantPoint, plantWeight);
    }
  }

  function plantGoal(): number {
    if (clip === 'run-up' && (scrub ?? 0) >= CLIP_MARKERS.strikeContact * 0.35) {
      return 1;
    }
    if (clip === 'strike') {
      const action = actions.get(clip);
      const duration = action?.getClip().duration ?? 0;
      const time = action?.time ?? 0;
      if (duration > 0 && time < duration * 0.55) {
        return 1;
      }
    }
    return 0;
  }
}

/**
 * A hosted build can ship the fox in pieces. The dev server falls through to
 * the bundled file when that manifest is absent.
 */
async function loadFoxDocument(loader: GLTFLoader) {
  const packed = await packedFoxBytes();
  if (packed) {
    return loader.parseAsync(packed, '');
  }
  return loader.loadAsync(foxCaptainUrl);
}

async function packedFoxBytes(): Promise<ArrayBuffer | null> {
  let listed: Response;
  try {
    listed = await fetch('/fox/manifest.json');
  } catch {
    return null;
  }
  if (!listed.ok) {
    return null;
  }
  const text = await listed.text();
  if (!text.startsWith('{')) {
    return null;
  }
  let manifest: { parts?: unknown };
  try {
    manifest = JSON.parse(text) as { parts?: unknown };
  } catch {
    return null;
  }
  const parts = manifest.parts;
  if (!isStringList(parts)) {
    return null;
  }
  const buffers = await Promise.all(
    parts.map(async (part) => {
      const response = await fetch(part);
      if (!response.ok) {
        throw new Error('The fox model failed to load');
      }
      return response.arrayBuffer();
    }),
  );
  const total = buffers.reduce((sum, buffer) => sum + buffer.byteLength, 0);
  const packed = new Uint8Array(total);
  let offset = 0;
  for (const buffer of buffers) {
    packed.set(new Uint8Array(buffer), offset);
    offset += buffer.byteLength;
  }
  return packed.buffer;
}

async function readFox(bytes: ArrayBuffer | undefined): Promise<FoxTemplate> {
  const loader = new GLTFLoader();
  if (typeof document === 'undefined') {
    loader.register((): GLTFLoaderPlugin => ({
      name: 'node-jpeg-stand-in',
      loadTexture(): Promise<DataTexture> {
        const texture = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
        texture.colorSpace = SRGBColorSpace;
        texture.needsUpdate = true;
        return Promise.resolve(texture);
      },
    }));
  }
  const gltf = bytes ? await loader.parseAsync(bytes, '') : await loadFoxDocument(loader);
  const model = gltf.scene.getObjectByName('target_character');
  const kick = gltf.animations.find((clip) => clip.name === 'Kick_a_Soccer_Ball');
  const wave = gltf.animations.find((clip) => clip.name === 'Big_Wave_Hello');
  if (!model || !kick || !wave) {
    throw new Error('Fox captain is missing its rig or kick and wave clips');
  }
  calmLoadedMaterial(model);
  return { model, kick, wave };
}

function calmLoadedMaterial(model: Object3D): void {
  const mesh = namedMesh(model);
  calmFoxMaterial(mesh.material);
}

function isMesh(object: Object3D): object is Mesh {
  return object instanceof Mesh;
}

function namedMesh(model: Object3D): Mesh {
  const mesh = model.getObjectByName('char1');
  if (!mesh || !isMesh(mesh)) {
    throw new Error('Fox captain mesh is missing');
  }
  return mesh;
}

function requireFox(): FoxTemplate {
  if (!template) {
    throw new Error('loadFoxCaptain() must be called before createMatchPlayer()');
  }
  return template;
}

function calmFoxMaterial(material: Material | Material[]): void {
  const list = Array.isArray(material) ? material : [material];
  for (const entry of list) {
    if (!(entry instanceof MeshPhysicalMaterial)) {
      continue;
    }
    if (entry.emissiveMap && entry.emissiveMap !== entry.map) {
      entry.emissiveMap.dispose();
    }
    entry.emissive.set(0x000000);
    entry.emissiveIntensity = 0;
    entry.emissiveMap = null;
    entry.metalness = 0;
    entry.roughness = 0.58;
    entry.specularIntensity = 0.15;
    entry.specularColor.set(0xffffff);
  }
}

function dressFox(
  model: Object3D,
  shadows: boolean,
  role: 'shooter' | 'keeper',
  shirt: string,
): FoxBones {
  const mesh = namedMesh(model);
  mesh.frustumCulled = false;
  mesh.castShadow = shadows;
  mesh.receiveShadow = shadows;
  if (role === 'keeper') {
    tintKeeper(mesh);
  } else if (isShirt(shirt)) {
    const source = mesh.material;
    if (!Array.isArray(source) && source instanceof MeshPhysicalMaterial) {
      const worn = source.clone();
      worn.color.set(shirt);
      mesh.material = worn;
    }
  }
  return {
    chest: requireBone(model, 'mixamorigSpine2'),
    handL: requireBone(model, 'mixamorigLeftHand'),
    handR: requireBone(model, 'mixamorigRightHand'),
    footR: requireBone(model, 'mixamorigRightFoot'),
  };
}

function isShirt(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

function tintKeeper(mesh: Mesh): void {
  const source = mesh.material;
  if (Array.isArray(source) || !(source instanceof MeshPhysicalMaterial)) {
    throw new Error('Fox captain material is not a physical material');
  }
  const tinted = source.clone();
  const kit = keeperKitMap(source.map);
  if (kit) {
    tinted.map = kit;
    tinted.color.set('#ffffff');
  } else {
    tinted.color.set('#c47a2a');
  }
  tinted.roughness = 0.72;
  mesh.material = tinted;
}

/**
 * One file, two kits. Near-white texels are the chest discs; they become the
 * keeper shirt instead of two lamps. Orange fur shifts to green so he is not
 * a second copy of the shooter.
 */
function keeperKitMap(map: MeshPhysicalMaterial['map']): CanvasTexture | null {
  if (typeof document === 'undefined' || !map) {
    return null;
  }
  const image: unknown = map.image;
  if (!isPaintable(image)) {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    return null;
  }
  context.drawImage(image, 0, 0, image.width, image.height);
  const frame = context.getImageData(0, 0, image.width, image.height);
  const pixels = frame.data;
  for (let index = 0; index < pixels.length; index += 4) {
    const red = pixels[index] ?? 0;
    const green = pixels[index + 1] ?? 0;
    const blue = pixels[index + 2] ?? 0;
    const max = Math.max(red, green, blue);
    const min = Math.min(red, green, blue);
    const saturation = max === 0 ? 0 : (max - min) / max;
    if (max > 200 && saturation < 0.18) {
      pixels[index] = 24;
      pixels[index + 1] = 72;
      pixels[index + 2] = 54;
    } else if (red > 150 && red > green + 35 && red > blue + 60) {
      pixels[index] = Math.round(red * 0.22);
      pixels[index + 1] = Math.min(255, Math.round(green * 0.4 + 78));
      pixels[index + 2] = Math.round(blue * 0.28);
    }
  }
  context.putImageData(frame, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = map.flipY;
  texture.wrapS = map.wrapS;
  texture.wrapT = map.wrapT;
  texture.anisotropy = map.anisotropy;
  return texture;
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isPaintable(
  image: unknown,
): image is CanvasImageSource & { width: number; height: number } {
  if (!image || typeof image !== 'object') {
    return false;
  }
  if (!('width' in image) || !('height' in image)) {
    return false;
  }
  const width = image.width;
  const height = image.height;
  return typeof width === 'number' && typeof height === 'number' && width > 1 && height > 1;
}

function requireBone(model: Object3D, name: string): Object3D {
  const found = model.getObjectByName(name);
  if (!found) {
    throw new Error(`Fox captain is missing bone ${name}`);
  }
  return found;
}

function clipsFor(height: number, goalWidth: number, goalHeight: number): AnimationClip[] {
  const fox = requireFox();
  authoredClips ??= buildAuthored(fox);
  const key = `${String(height)}|${String(goalWidth)}|${String(goalHeight)}`;
  let dives = proceduralClips.get(key);
  if (!dives) {
    dives = buildProcedural(fox, authoredClips, height, goalWidth, goalHeight);
    proceduralClips.set(key, dives);
  }
  return [...authoredClips, ...dives];
}

/**
 * Kick contact is frame 13 at 24 fps. The run-up is that span retimed onto
 * the 0.7 s strike marker. The strike starts on the same source frame.
 * Hips stay in place: X/Z lock to kick frame 0, and Y keeps each clip's bounce.
 * Kick slices share the kick's own time-0 height so the contact pose matches.
 */
function buildAuthored(fox: FoxTemplate): AnimationClip[] {
  const probe = cloneSkeleton(fox.model);
  poseClip(probe, fox.kick, 0);
  const facing = captureFacing(probe);
  const contactTimes = sliceTimes(fox.kick, 0, KICK_CONTACT_S);
  const runSamples = sampleBones(probe, fox.kick, contactTimes, facing);
  const idleHips = hipsVector(runSamples, 0);
  lockHips(runSamples, idleHips, idleHips.y);
  const runUp = clipFrom(
    'run-up',
    retimed(contactTimes, 0, KICK_CONTACT_S, CLIP_MARKERS.strikeContact),
    runSamples,
  );

  const strikeTimes = sliceTimes(fox.kick, KICK_CONTACT_S, KICK_FOLLOW_S);
  const strikeSamples = sampleBones(probe, fox.kick, strikeTimes, facing);
  lockHips(strikeSamples, idleHips, idleHips.y);
  contactGap = measureHandoff(runSamples, strikeSamples);
  const strike = clipFrom(
    'strike',
    retimed(strikeTimes, KICK_CONTACT_S, KICK_FOLLOW_S, KICK_FOLLOW_S - KICK_CONTACT_S),
    strikeSamples,
  );

  const standing = sampleBones(probe, fox.kick, [0], facing);
  lockHips(standing, idleHips, idleHips.y);
  const idle = holdClip('idle', standing, 1.6);

  const cheerTimes = sliceTimes(fox.wave, WAVE_START_S, WAVE_END_S);
  const cheerSamples = sampleBones(probe, fox.wave, cheerTimes, facing);
  lockHips(cheerSamples, idleHips, hipsVector(cheerSamples, 0).y);
  const cheer = clipFrom(
    'cheer',
    retimed(cheerTimes, WAVE_START_S, WAVE_END_S, WAVE_END_S - WAVE_START_S),
    cheerSamples,
  );
  return [idle, runUp, strike, cheer];
}

function measureHandoff(run: Map<string, TrackSamples>, strike: Map<string, TrackSamples>): number {
  let worst = 0;
  for (const name of HANDOFF_BONES) {
    const left = run.get(name);
    const right = strike.get(name);
    if (!left || !right) {
      throw new Error(`Fox captain clip is missing ${name}`);
    }
    worst = Math.max(worst, quaternionGap(left.quaternion, right.quaternion));
  }
  const hips = run.get('mixamorigHips');
  const next = strike.get('mixamorigHips');
  if (!hips || !next) {
    throw new Error('Fox captain clip is missing the hips');
  }
  const last = hips.position.length / 3 - 1;
  const dx = (hips.position[last * 3] ?? 0) - (next.position[0] ?? 0);
  const dy = (hips.position[last * 3 + 1] ?? 0) - (next.position[1] ?? 0);
  const dz = (hips.position[last * 3 + 2] ?? 0) - (next.position[2] ?? 0);
  return Math.max(worst, Math.hypot(dx, dy, dz) * 0.01);
}

function quaternionGap(from: readonly number[], to: readonly number[]): number {
  const index = from.length - 4;
  let dot =
    (from[index] ?? 0) * (to[0] ?? 0) +
    (from[index + 1] ?? 0) * (to[1] ?? 0) +
    (from[index + 2] ?? 0) * (to[2] ?? 0) +
    (from[index + 3] ?? 0) * (to[3] ?? 0);
  if (dot < 0) {
    dot = -dot;
  }
  if (dot > 1) {
    dot = 1;
  }
  return 2 * Math.acos(dot);
}

/**
 * Dives are solved on an unrotated clone at the player's fit scale.
 * The shooter is created first and yawed toward the goal; baking on that
 * rig would aim the keeper the wrong way. Local tracks then match playback.
 */
function buildProcedural(
  fox: FoxTemplate,
  authored: readonly AnimationClip[],
  height: number,
  goalWidth: number,
  goalHeight: number,
): AnimationClip[] {
  const idle = authored.find((clip) => clip.name === 'idle');
  if (!idle) {
    throw new Error('Fox captain idle clip is missing');
  }
  const model = cloneSkeleton(fox.model);
  model.scale.multiplyScalar(height / FOX_HEIGHT_M);
  poseClip(model, idle, 0);
  const rig = probeRig(model);
  const frustration = keyedProcedural(rig, 'frustration', [0, 0.3], (time) => {
    slump(rig, time / 0.3);
  });
  const catchClip = keyedProcedural(rig, 'catch', [0, CLIP_MARKERS.catchAttach], (time) => {
    aimBoth(rig, new Vector3(0, 1.15, 0.35), time / CLIP_MARKERS.catchAttach);
  });
  const dives = DIVE_ZONES.map((zone) =>
    keyedProcedural(
      rig,
      `dive-${zone}`,
      [0, 0.12, 0.24, 0.36, CLIP_MARKERS.fullStretch],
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
  return [frustration, catchClip, ...dives];
}

function poseClip(model: Object3D, clip: AnimationClip, time: number): void {
  const mixer = new AnimationMixer(model);
  const action = mixer.clipAction(clip);
  action.play();
  action.time = time;
  markMixerDirty(mixer);
  mixer.update(0);
  const snapshot = allBones(model).map((bone) => ({
    bone,
    quaternion: bone.quaternion.clone(),
    position: bone.position.clone(),
  }));
  mixer.stopAllAction();
  for (const item of snapshot) {
    item.bone.quaternion.copy(item.quaternion);
    item.bone.position.copy(item.position);
  }
  model.updateMatrixWorld(true);
}

function probeRig(model: Object3D): ProbeRig {
  model.updateMatrixWorld(true);
  const hips = requireBone(model, 'mixamorigHips');
  const spine = requireBone(model, 'mixamorigSpine');
  const upperL = requireBone(model, 'mixamorigLeftArm');
  const upperR = requireBone(model, 'mixamorigRightArm');
  const foreL = requireBone(model, 'mixamorigLeftForeArm');
  const foreR = requireBone(model, 'mixamorigRightForeArm');
  const handL = requireBone(model, 'mixamorigLeftHand');
  const handR = requireBone(model, 'mixamorigRightHand');
  const rest = new Map<Object3D, Quaternion>();
  const places = new Map<Object3D, Vector3>();
  for (const bone of allBones(model)) {
    rest.set(bone, bone.quaternion.clone());
    places.set(bone, bone.position.clone());
  }
  return {
    model,
    hips,
    spine,
    upperL,
    upperR,
    foreL,
    foreR,
    upperLenL: jointLength(upperL, foreL),
    foreLenL: jointLength(foreL, handL),
    upperLenR: jointLength(upperR, foreR),
    foreLenR: jointLength(foreR, handR),
    rest,
    places,
  };
}

function keyedProcedural(
  rig: ProbeRig,
  name: string,
  times: readonly number[],
  pose: (time: number) => void,
): AnimationClip {
  const bones = allBones(rig.model);
  const samples = new Map<string, TrackSamples>();
  for (const bone of bones) {
    samples.set(bone.name, { quaternion: [], position: [] });
  }
  for (const time of times) {
    restoreRig(rig);
    pose(time);
    for (const bone of bones) {
      const data = samples.get(bone.name);
      if (!data) {
        continue;
      }
      data.quaternion.push(
        bone.quaternion.x,
        bone.quaternion.y,
        bone.quaternion.z,
        bone.quaternion.w,
      );
      data.position.push(bone.position.x, bone.position.y, bone.position.z);
    }
  }
  return clipFrom(name, [...times], samples);
}

function restoreRig(rig: ProbeRig): void {
  for (const [bone, quaternion] of rig.rest) {
    bone.quaternion.copy(quaternion);
    const place = rig.places.get(bone);
    if (place) {
      bone.position.copy(place);
    }
  }
}

function slump(rig: ProbeRig, amount: number): void {
  const rest = rig.rest.get(rig.spine);
  if (!rest) {
    return;
  }
  const pitch = new Quaternion().setFromAxisAngle(axisX, 0.28 * amount);
  rig.spine.quaternion.copy(rest).multiply(pitch);
}

function aimBoth(rig: ProbeRig, target: Vector3, amount: number): void {
  if (amount <= 0) {
    return;
  }
  const home = rig.places.get(rig.hips);
  if (home) {
    moveHips(rig.hips, home, target, amount);
  }
  leanSpine(rig, target, amount);
  rig.model.updateMatrixWorld(true);
  const posedL = solveArm(
    rig.upperL,
    rig.foreL,
    target.clone().add(new Vector3(-0.16, 0, 0)),
    rig.upperLenL,
    rig.foreLenL,
  );
  const posedR = solveArm(
    rig.upperR,
    rig.foreR,
    target.clone().add(new Vector3(0.16, 0, 0)),
    rig.upperLenR,
    rig.foreLenR,
  );
  slerpBone(rig.upperL, rig.rest.get(rig.upperL), posedL.upper, amount);
  slerpBone(rig.foreL, rig.rest.get(rig.foreL), posedL.fore, amount);
  slerpBone(rig.upperR, rig.rest.get(rig.upperR), posedR.upper, amount);
  slerpBone(rig.foreR, rig.rest.get(rig.foreR), posedR.fore, amount);
}

/**
 * Hip translation is authored in centimetres under the 0.01 scale.
 * Slide the body in world metres, then convert back through the parent.
 */
function moveHips(hips: Object3D, home: Vector3, target: Vector3, amount: number): void {
  const parent = hips.parent;
  if (!parent) {
    return;
  }
  hips.position.copy(home);
  hips.updateMatrixWorld(true);
  hips.getWorldPosition(hipOrigin);
  hipWorld.set(
    hipOrigin.x + target.x * HIP_SLIDE_X * amount,
    hipOrigin.y + (target.y - hipOrigin.y) * HIP_LERP_Y * amount,
    hipOrigin.z + (target.z - hipOrigin.z) * HIP_LERP_Z * amount,
  );
  parent.worldToLocal(hipWorld);
  hips.position.copy(hipWorld);
}

/**
 * The dive leans the whole trunk by small angles. One bone taking the
 * whole bend folds the chest into the hips.
 */
function leanSpine(rig: ProbeRig, target: Vector3, amount: number): void {
  const sign = target.x === 0 ? 0 : Math.sign(target.x);
  const low = target.y < 1.05 ? 1 : target.y > 1.5 ? -0.35 : 0;
  const chain = [
    { name: 'mixamorigSpine', pitch: 0.2 * low, roll: -sign * 0.14 },
    { name: 'mixamorigSpine1', pitch: 0.14 * low, roll: -sign * 0.1 },
    { name: 'mixamorigSpine2', pitch: 0.08 * low, roll: -sign * 0.06 },
  ];
  for (const spec of chain) {
    const joint = rig.model.getObjectByName(spec.name);
    const rest = joint ? rig.rest.get(joint) : undefined;
    if (!joint || !rest) {
      continue;
    }
    const pitched = rest.clone();
    pitched.multiply(new Quaternion().setFromAxisAngle(axisX, spec.pitch * amount));
    pitched.multiply(new Quaternion().setFromAxisAngle(axisZ, spec.roll * amount));
    if (pitched.dot(rest) < 0) {
      pitched.set(-pitched.x, -pitched.y, -pitched.z, -pitched.w);
    }
    joint.quaternion.copy(pitched);
  }
}

function slerpBone(
  bone: Object3D,
  rest: Quaternion | undefined,
  posed: Quaternion,
  amount: number,
): void {
  if (!rest) {
    bone.quaternion.copy(posed);
    return;
  }
  bone.quaternion.copy(rest).slerp(posed, amount);
}

function solveArm(
  upper: Object3D,
  fore: Object3D,
  target: Vector3,
  upperLen: number,
  foreLen: number,
): { upper: Quaternion; fore: Quaternion } {
  upper.updateWorldMatrix(true, true);
  const shoulder = new Vector3();
  upper.getWorldPosition(shoulder);
  const toTarget = target.clone().sub(shoulder);
  const distance = Math.max(toTarget.length(), 0.05);
  toTarget.multiplyScalar(1 / distance);
  const reach = Math.min(distance, Math.max(upperLen + foreLen - 0.02, 0.05));
  const along = (upperLen * upperLen - foreLen * foreLen + reach * reach) / (2 * reach);
  const height = Math.sqrt(Math.max(0, upperLen * upperLen - along * along));
  const pole = new Vector3(shoulder.x >= 0 ? 0.35 : -0.35, -0.15, 0.55);
  pole.addScaledVector(toTarget, -pole.dot(toTarget));
  if (pole.lengthSq() < 1e-6) {
    pole.set(0, 0, 1);
  }
  pole.normalize();
  const elbow = shoulder.clone().addScaledVector(toTarget, along).addScaledVector(pole, height);
  const upperRest = upper.quaternion.clone();
  const upperQuat = aimFromRest(upper, upperRest, elbow);
  upper.quaternion.copy(upperQuat);
  upper.updateMatrixWorld(true);
  const foreRest = fore.quaternion.clone();
  const foreQuat = aimFromRest(fore, foreRest, target);
  return { upper: upperQuat, fore: foreQuat };
}

/**
 * Point the bone's +Y at the target by rotating the standing pose the short way.
 * Replacing the Mixamo rest quaternion spins the limb through a full turn.
 */
function aimFromRest(bone: Object3D, rest: Quaternion, target: Vector3): Quaternion {
  const origin = new Vector3();
  bone.getWorldPosition(origin);
  aimScratch.copy(target).sub(origin);
  if (bone.parent) {
    bone.parent.getWorldQuaternion(parentQuat);
    aimScratch.applyQuaternion(parentQuat.clone().invert());
  }
  if (aimScratch.lengthSq() < 1e-8) {
    return rest.clone();
  }
  aimScratch.normalize();
  bindDir.copy(downAxis).applyQuaternion(rest);
  if (bindDir.lengthSq() < 1e-8) {
    return rest.clone();
  }
  bindDir.normalize();
  aimQuat.setFromUnitVectors(bindDir, aimScratch);
  posedQuat.copy(aimQuat).multiply(rest);
  if (posedQuat.dot(rest) < 0) {
    posedQuat.set(-posedQuat.x, -posedQuat.y, -posedQuat.z, -posedQuat.w);
  }
  return posedQuat.clone();
}

function jointLength(start: Object3D, end: Object3D): number {
  const a = new Vector3();
  const b = new Vector3();
  start.getWorldPosition(a);
  end.getWorldPosition(b);
  return a.distanceTo(b);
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

function sliceTimes(clip: AnimationClip, start: number, end: number): number[] {
  const raw: number[] = [start, end];
  for (const track of clip.tracks) {
    for (const time of track.times) {
      if (time >= start && time <= end) {
        raw.push(time);
      }
    }
  }
  raw.sort((a, b) => a - b);
  const unique: number[] = [];
  for (const time of raw) {
    const last = unique[unique.length - 1];
    if (last !== undefined && Math.abs(time - last) < 1e-4) {
      continue;
    }
    unique.push(time);
  }
  if (unique.length > 0) {
    unique[0] = start;
  }
  const tail = unique.length - 1;
  if (tail > 0) {
    unique[tail] = end;
  }
  return unique;
}

function retimed(times: readonly number[], start: number, end: number, duration: number): number[] {
  const span = end - start;
  return times.map((time, index) => {
    if (index === 0) {
      return 0;
    }
    if (index === times.length - 1) {
      return duration;
    }
    return ((time - start) / span) * duration;
  });
}

function sampleBones(
  model: Object3D,
  clip: AnimationClip,
  times: readonly number[],
  facing: readonly { name: string; world: Quaternion; maxSwing: number }[],
): Map<string, TrackSamples> {
  const mixer = new AnimationMixer(model);
  const action = mixer.clipAction(clip);
  action.play();
  const samples = new Map<string, TrackSamples>();
  const bones = allBones(model);
  for (const bone of bones) {
    samples.set(bone.name, { quaternion: [], position: [] });
  }
  for (const time of times) {
    action.time = time;
    markMixerDirty(mixer);
    mixer.update(0);
    keepFacing(model, facing);
    for (const bone of bones) {
      const data = samples.get(bone.name);
      if (!data) {
        continue;
      }
      data.quaternion.push(
        bone.quaternion.x,
        bone.quaternion.y,
        bone.quaternion.z,
        bone.quaternion.w,
      );
      data.position.push(bone.position.x, bone.position.y, bone.position.z);
    }
  }
  mixer.stopAllAction();
  return samples;
}

function hipsVector(samples: Map<string, TrackSamples>, index: number): Vector3 {
  const hips = samples.get('mixamorigHips');
  if (!hips) {
    throw new Error('Fox captain clip is missing the hips');
  }
  return new Vector3(
    hips.position[index * 3] ?? 0,
    hips.position[index * 3 + 1] ?? 0,
    hips.position[index * 3 + 2] ?? 0,
  );
}

function lockHips(samples: Map<string, TrackSamples>, idle: Vector3, referenceY: number): void {
  const hips = samples.get('mixamorigHips');
  if (!hips) {
    throw new Error('Fox captain clip is missing the hips');
  }
  const count = hips.position.length / 3;
  for (let index = 0; index < count; index += 1) {
    const y = hips.position[index * 3 + 1] ?? referenceY;
    hips.position[index * 3] = idle.x;
    hips.position[index * 3 + 1] = idle.y + (y - referenceY);
    hips.position[index * 3 + 2] = idle.z;
  }
}

function holdClip(name: string, pose: Map<string, TrackSamples>, duration: number): AnimationClip {
  const held = new Map<string, TrackSamples>();
  for (const [bone, data] of pose) {
    held.set(bone, {
      quaternion: [...data.quaternion, ...data.quaternion],
      position: [...data.position, ...data.position],
    });
  }
  return clipFrom(name, [0, duration], held);
}

function clipFrom(
  name: string,
  times: number[],
  samples: Map<string, TrackSamples>,
): AnimationClip {
  const tracks: (QuaternionKeyframeTrack | VectorKeyframeTrack)[] = [];
  for (const [bone, data] of samples) {
    continuousQuaternions(data.quaternion);
    tracks.push(new QuaternionKeyframeTrack(`${bone}.quaternion`, times, data.quaternion));
    if (bone === 'mixamorigHips' || positionMoves(data.position)) {
      tracks.push(new VectorKeyframeTrack(`${bone}.position`, times, data.position));
    }
  }
  const duration = times[times.length - 1] ?? 0;
  const clip = new AnimationClip(name, duration, tracks);
  clip.optimize();
  return clip;
}

function captureFacing(model: Object3D): { name: string; world: Quaternion; maxSwing: number }[] {
  model.updateMatrixWorld(true);
  return TORSO_FACING.map((bone) => {
    const joint = requireBone(model, bone.name);
    return {
      name: bone.name,
      world: joint.getWorldQuaternion(new Quaternion()),
      maxSwing: bone.maxSwing,
    };
  });
}

/**
 * The kick folds the chest and rolls the head toward the hip. Legs and arms
 * keep that motion. The torso only leans a little off the standing pose.
 */
function rememberTorso(model: Object3D, home: Map<string, Quaternion>): void {
  for (const spec of HELD_WITH_ARMS) {
    const bone = model.getObjectByName(spec.name);
    if (bone) {
      home.set(spec.name, bone.quaternion.clone());
    }
  }
}

/**
 * Pull a keyed bone back to the standing pose. Dives skip the arms so the
 * save can still reach. A kick then writes its own balance on top.
 */
function holdTorso(model: Object3D, home: Map<string, Quaternion>, includeArms: boolean): void {
  const specs = includeArms ? HELD_WITH_ARMS : TORSO_FACING;
  for (const spec of specs) {
    const bone = model.getObjectByName(spec.name);
    const standing = home.get(spec.name);
    if (!bone || !standing) {
      continue;
    }
    swingDelta.copy(standing).invert().multiply(bone.quaternion);
    if (swingDelta.w < 0) {
      swingDelta.set(-swingDelta.x, -swingDelta.y, -swingDelta.z, -swingDelta.w);
    }
    const angle = 2 * Math.acos(Math.min(1, swingDelta.w));
    if (angle <= spec.maxSwing || angle < 1e-4) {
      continue;
    }
    posedQuat.copy(identityQuat).slerp(swingDelta, spec.maxSwing / angle);
    bone.quaternion.copy(standing).multiply(posedQuat);
  }
}

/**
 * Arcade strike shape. The right leg is the clip. The chest stays up and the
 * arms balance: the free arm comes across, the kicking arm stays back.
 */
function poseStrike(
  model: Object3D,
  home: Map<string, Quaternion>,
  weight: number,
  aimX: number,
  aimY: number,
  poor: boolean,
): void {
  const pitch = (clampRange((1.15 - aimY) * 0.06, -0.1, 0.16) + (poor ? 0.16 : 0)) * weight;
  const yaw = clampRange(aimX * 0.04, -0.2, 0.2) * weight;
  bendBone(model, home, 'mixamorigSpine2', axisX, pitch);
  bendBone(model, home, 'mixamorigSpine2', axisY, yaw);
  bendBone(model, home, 'mixamorigLeftArm', axisX, -0.45 * weight);
  bendBone(model, home, 'mixamorigRightArm', axisX, -0.35 * weight);
  bendBone(model, home, 'mixamorigLeftForeArm', axisX, -0.25 * weight);
  bendBone(model, home, 'mixamorigRightForeArm', axisX, -0.2 * weight);
}

function bendBone(
  model: Object3D,
  home: Map<string, Quaternion>,
  name: string,
  axis: Vector3,
  radians: number,
): void {
  const bone = model.getObjectByName(name);
  const standing = home.get(name);
  if (!bone || !standing) {
    return;
  }
  if (name === 'mixamorigSpine2' && axis === axisY) {
    layerQuat.setFromAxisAngle(axis, radians);
    bone.quaternion.multiply(layerQuat);
    return;
  }
  layerQuat.setFromAxisAngle(axis, radians);
  bone.quaternion.copy(standing).multiply(layerQuat);
}

function clampRange(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function keepFacing(
  model: Object3D,
  facing: readonly { name: string; world: Quaternion; maxSwing: number }[],
): void {
  for (const bone of facing) {
    const joint = model.getObjectByName(bone.name);
    if (!joint) {
      continue;
    }
    clampSwing(joint, bone.world, bone.maxSwing);
    joint.updateMatrixWorld(true);
  }
}

function clampSwing(bone: Object3D, standing: Quaternion, maxSwing: number): void {
  bone.updateWorldMatrix(true, false);
  bone.getWorldQuaternion(currentWorld);
  swingDelta.copy(standing).invert().multiply(currentWorld);
  if (swingDelta.w < 0) {
    swingDelta.set(-swingDelta.x, -swingDelta.y, -swingDelta.z, -swingDelta.w);
  }
  const angle = 2 * Math.acos(Math.min(1, swingDelta.w));
  if (angle <= maxSwing || angle < 1e-4) {
    return;
  }
  posedQuat.copy(identityQuat).slerp(swingDelta, maxSwing / angle);
  correctedWorld.copy(standing).multiply(posedQuat);
  const parent = bone.parent;
  if (!parent) {
    bone.quaternion.copy(correctedWorld);
    return;
  }
  parent.getWorldQuaternion(parentQuat);
  bone.quaternion.copy(parentQuat.invert()).multiply(correctedWorld);
}

interface DirtyBinding {
  valueSize: number;
  cumulativeWeight: number;
  buffer: { [index: number]: number };
}

function markMixerDirty(mixer: AnimationMixer): void {
  const internals = mixer as unknown as {
    _bindings: readonly DirtyBinding[];
    _accuIndex: number;
  };
  const previous = internals._accuIndex;
  const incoming = 1 - previous;
  for (const binding of internals._bindings) {
    binding.cumulativeWeight = 0;
    const stride = binding.valueSize;
    const previousOffset = previous * stride + stride;
    const incomingOffset = incoming * stride + stride;
    const origOffset = stride * 3;
    for (let index = 0; index < stride; index += 1) {
      binding.buffer[previousOffset + index] = Number.NaN;
      binding.buffer[incomingOffset + index] = binding.buffer[origOffset + index] ?? 0;
    }
  }
}

function continuousQuaternions(values: number[]): void {
  for (let index = 4; index < values.length; index += 4) {
    const dot =
      (values[index - 4] ?? 0) * (values[index] ?? 0) +
      (values[index - 3] ?? 0) * (values[index + 1] ?? 0) +
      (values[index - 2] ?? 0) * (values[index + 2] ?? 0) +
      (values[index - 1] ?? 0) * (values[index + 3] ?? 0);
    if (dot < 0) {
      values[index] = -(values[index] ?? 0);
      values[index + 1] = -(values[index + 1] ?? 0);
      values[index + 2] = -(values[index + 2] ?? 0);
      values[index + 3] = -(values[index + 3] ?? 0);
    }
  }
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

function allBones(model: Object3D): Object3D[] {
  const bones: Object3D[] = [];
  model.traverse((object) => {
    if (object !== model && (object.name.startsWith('mixamorig') || object.name === 'headfront')) {
      bones.push(object);
    }
  });
  return bones;
}

/**
 * Jersey number sits on the spine, facing the fox's back (model -Z).
 * Call this after the idle pose and before the shooter yaw, so the plate
 * is aimed in model space and then turns toward the camera with the body.
 */
function createNumberPlate(chest: Object3D): Mesh {
  chest.updateWorldMatrix(true, false);
  const scale = new Vector3();
  chest.getWorldScale(scale);
  const unit = Math.max(scale.x, 1e-5);
  const material = new MeshBasicMaterial({
    color: '#ffffff',
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = '#1b2430';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#f7f1e4';
      context.font = '700 210px sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('9', 128, 146);
      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      material.map = texture;
    }
  } else {
    material.color.set('#f7f1e4');
  }
  const plate = new Mesh(new PlaneGeometry(0.22 / unit, 0.26 / unit), material);
  const back = new Vector3(0, 0, -1);
  const up = new Vector3(0, 1, 0);
  chest.getWorldQuaternion(parentQuat);
  parentQuat.invert();
  back.applyQuaternion(parentQuat);
  up.applyQuaternion(parentQuat);
  const zAxis = back.normalize();
  const yAxis = up.addScaledVector(zAxis, -up.dot(zAxis));
  if (yAxis.lengthSq() < 1e-8) {
    yAxis.set(0, 1, 0);
  }
  yAxis.normalize();
  const xAxis = new Vector3().crossVectors(yAxis, zAxis).normalize();
  plate.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(xAxis, yAxis, zAxis));
  plate.position.copy(zAxis).multiplyScalar(0.17 / unit);
  plate.position.addScaledVector(yAxis, 0.03 / unit);
  plate.castShadow = false;
  plate.receiveShadow = false;
  plate.frustumCulled = false;
  plate.renderOrder = 2;
  return plate;
}

function applyLayers(
  chest: Object3D,
  aimX: number,
  aimY: number,
  power: number,
  curve: number,
  tell: 'left' | 'centre' | 'right' | null,
): void {
  layerQuat.setFromAxisAngle(axisZ, -aimX * 0.08);
  chest.quaternion.multiply(layerQuat);
  layerQuat.setFromAxisAngle(axisX, (1.2 - aimY) * 0.05 - power * 0.12);
  chest.quaternion.multiply(layerQuat);
  layerQuat.setFromAxisAngle(axisY, curve * 0.15);
  chest.quaternion.multiply(layerQuat);
  if (tell === 'left' || tell === 'right') {
    layerQuat.setFromAxisAngle(axisZ, (tell === 'left' ? 1 : -1) * 0.18);
    chest.quaternion.multiply(layerQuat);
  }
}

/**
 * How much of the gap to close this frame. A far glove is left alone so the
 * arm is not dragged across the goal. A near one eases onto the sim.
 */
export function gloveCorrection(gap: number): number {
  if (gap <= 0.001 || gap > 0.4) {
    return 0;
  }
  return 0.35;
}

function nudgeHand(bone: Object3D, x: number, y: number, z: number): void {
  bone.updateMatrixWorld(true);
  bone.getWorldPosition(handNow);
  const gap = Math.hypot(x - handNow.x, y - handNow.y, z - handNow.z);
  const weight = gloveCorrection(gap);
  if (weight <= 0) {
    return;
  }
  const parent = bone.parent;
  if (!parent) {
    return;
  }
  handNow.set(x, y, z);
  parent.worldToLocal(handNow);
  bone.position.lerp(handNow, weight);
}

function smoothStep(value: number): number {
  return value * value * (3 - 2 * value);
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
