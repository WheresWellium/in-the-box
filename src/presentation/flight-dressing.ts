import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
} from 'three';

const TRAIL_POINTS = 48;
const REST_LOOK_Y = 1.05;

export interface FlightDressing {
  update(input: FlightFrame): void;
}

export type FlightState = 'idle' | 'in-flight' | 'dead';

export interface FlightFrame {
  ballX: number;
  ballY: number;
  ballZ: number;
  state: FlightState;
  curve: number;
  frameSeconds: number;
  reducedMotion: boolean;
  pathCount: number;
  pathX: (index: number) => number;
  pathY: (index: number) => number;
  pathZ: (index: number) => number;
}

/**
 * Presentation of a strike: a ground shadow, a ribbon of the arc, and a camera
 * that opens onto the bend once the ball is on its way.
 */
export function createFlightDressing(
  scene: Scene,
  camera: PerspectiveCamera,
  ballRadius: number,
  spotDistance: number,
): FlightDressing {
  const restPosition = camera.position.clone();
  const restLook = new Vector3(0, REST_LOOK_Y, 0);
  const position = restPosition.clone();
  const look = restLook.clone();
  const targetPosition = new Vector3();
  const targetLook = new Vector3();
  const right = new Vector3();
  const shadowMaterial = new MeshBasicMaterial({
    color: '#06140c',
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const shadow = new Mesh(new CircleGeometry(ballRadius * 0.9, 20), shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  scene.add(shadow);

  const trail = createTrail();
  scene.add(trail.mesh);

  return {
    update(input: FlightFrame): void {
      pose(input, restPosition, restLook, targetPosition, targetLook, spotDistance);
      const dt = input.frameSeconds > 0.05 ? 0.05 : input.frameSeconds;
      const blend = input.reducedMotion ? 1 : 1 - Math.exp(-5.5 * Math.max(dt, 0.001));
      position.lerp(targetPosition, blend);
      look.lerp(targetLook, blend);
      camera.position.copy(position);
      camera.lookAt(look);
      right.set(1, 0, 0).applyQuaternion(camera.quaternion);
      trail.write(input, right);

      const height = Math.max(0, input.ballY - ballRadius);
      const scale = 1 / (1 + height * 0.5);
      shadow.position.set(input.ballX, 0.02, input.ballZ);
      shadow.scale.setScalar(scale);
      shadowMaterial.opacity = 0.4 / (1 + height * 0.35);
    },
  };
}

function pose(
  input: FlightFrame,
  restPosition: Vector3,
  restLook: Vector3,
  targetPosition: Vector3,
  targetLook: Vector3,
  spotDistance: number,
): void {
  if (input.state === 'dead') {
    targetPosition.set(-1.35, 5.5, spotDistance + 4.4);
    targetLook.set(0.7, 1.35, 2.2);
    return;
  }
  if (input.state === 'in-flight') {
    const progress = spotDistance <= 0 ? 1 : clamp01((spotDistance - input.ballZ) / spotDistance);
    targetPosition.set(
      restPosition.x + (-1.35 - restPosition.x) * progress,
      restPosition.y + (5.5 - restPosition.y) * progress,
      restPosition.z + (spotDistance + 4.4 - restPosition.z) * progress,
    );
    targetLook.set(input.ballX, Math.max(input.ballY, 0.8), Math.max(input.ballZ - 1, 0));
    return;
  }
  targetPosition.copy(restPosition);
  targetLook.copy(restLook);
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

function createTrail(): {
  mesh: Mesh;
  write(frame: FlightFrame, right: Vector3): void;
} {
  const segments = TRAIL_POINTS - 1;
  const vertexCount = segments * 6;
  const positions = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 4);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 4));
  const mesh = new Mesh(
    geometry,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const positionAttribute = geometry.getAttribute('position');
  const colorAttribute = geometry.getAttribute('color');
  if (
    !(positionAttribute instanceof BufferAttribute) ||
    !(colorAttribute instanceof BufferAttribute)
  ) {
    throw new Error('Trail geometry is missing its buffers');
  }

  return {
    mesh,
    write(frame, right): void {
      const drawn = Math.min(TRAIL_POINTS - 1, Math.max(0, frame.pathCount - 1));
      const start = frame.pathCount - 1 - drawn;
      let vertex = 0;
      for (let index = 0; index < drawn; index += 1) {
        const widthFrom = 0.035 + (index / drawn) * 0.07;
        const widthTo = 0.035 + ((index + 1) / drawn) * 0.07;
        const fadeFrom = 0.35 + 0.6 * (index / drawn);
        const fadeTo = 0.35 + 0.6 * ((index + 1) / drawn);
        vertex = pushSegment(
          positions,
          colors,
          vertex,
          frame,
          right,
          start + index,
          start + index + 1,
          widthFrom,
          widthTo,
          fadeFrom,
          fadeTo,
        );
      }
      positionAttribute.needsUpdate = true;
      colorAttribute.needsUpdate = true;
      geometry.setDrawRange(0, vertex);
    },
  };
}

function pushSegment(
  positions: Float32Array,
  colors: Float32Array,
  vertex: number,
  frame: FlightFrame,
  right: Vector3,
  fromIndex: number,
  toIndex: number,
  widthFrom: number,
  widthTo: number,
  fadeFrom: number,
  fadeTo: number,
): number {
  const fromX = frame.pathX(fromIndex);
  const fromY = frame.pathY(fromIndex);
  const fromZ = frame.pathZ(fromIndex);
  const toX = frame.pathX(toIndex);
  const toY = frame.pathY(toIndex);
  const toZ = frame.pathZ(toIndex);
  let cursor = vertex;
  cursor = pushVertex(positions, colors, cursor, fromX, fromY, fromZ, right, widthFrom, fadeFrom);
  cursor = pushVertex(positions, colors, cursor, toX, toY, toZ, right, widthTo, fadeTo);
  cursor = pushVertex(positions, colors, cursor, toX, toY, toZ, right, -widthTo, fadeTo);
  cursor = pushVertex(positions, colors, cursor, fromX, fromY, fromZ, right, widthFrom, fadeFrom);
  cursor = pushVertex(positions, colors, cursor, toX, toY, toZ, right, -widthTo, fadeTo);
  return pushVertex(positions, colors, cursor, fromX, fromY, fromZ, right, -widthFrom, fadeFrom);
}

function pushVertex(
  positions: Float32Array,
  colors: Float32Array,
  vertex: number,
  x: number,
  y: number,
  z: number,
  right: Vector3,
  width: number,
  fade: number,
): number {
  const positionIndex = vertex * 3;
  const colorIndex = vertex * 4;
  positions[positionIndex] = x + right.x * width;
  positions[positionIndex + 1] = y + right.y * width;
  positions[positionIndex + 2] = z + right.z * width;
  colors[colorIndex] = 0.98;
  colors[colorIndex + 1] = 0.93;
  colors[colorIndex + 2] = 0.78;
  colors[colorIndex + 3] = fade;
  return vertex + 1;
}
