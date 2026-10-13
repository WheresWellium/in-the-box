import {
  CanvasTexture,
  CircleGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
} from 'three';

/**
 * The penalty grass. The spot is 8 m in this arcade scale, so the box is
 * drawn to hold that spot, not a full-size 16.5 m area.
 */
export function buildPitch(spotZ: number): Group {
  const group = new Group();
  const geometry = new PlaneGeometry(26, 36);
  geometry.computeTangents();
  const pitch = new Mesh(geometry, grassMaterial());
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.set(0, 0.004, 14);
  pitch.receiveShadow = true;
  group.add(pitch);

  const paint = new MeshBasicMaterial({ color: '#f4efe4' });
  paint.polygonOffset = true;
  paint.polygonOffsetFactor = -2;
  paint.polygonOffsetUnits = -2;
  const boxDepth = spotZ + 5.2;
  const boxHalf = 9.16;
  const sixDepth = 5.2;
  const sixHalf = 5.5;

  group.add(stripe(paint, 0, 0.03, 22, 0.12));
  group.add(stripe(paint, -boxHalf, boxDepth / 2, 0.1, boxDepth));
  group.add(stripe(paint, boxHalf, boxDepth / 2, 0.1, boxDepth));
  group.add(stripe(paint, 0, boxDepth, boxHalf * 2, 0.1));
  group.add(stripe(paint, -sixHalf, sixDepth / 2, 0.08, sixDepth));
  group.add(stripe(paint, sixHalf, sixDepth / 2, 0.08, sixDepth));
  group.add(stripe(paint, 0, sixDepth, sixHalf * 2, 0.08));

  const spot = new Mesh(new CircleGeometry(0.12, 24), paint);
  spot.rotation.x = -Math.PI / 2;
  spot.position.set(0, 0.045, spotZ);
  group.add(spot);

  const wear = new Mesh(
    new CircleGeometry(0.72, 28),
    new MeshBasicMaterial({
      color: '#0c301c',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  wear.rotation.x = -Math.PI / 2;
  wear.position.set(0, 0.03, spotZ);
  group.add(wear);
  return group;
}

function stripe(
  material: MeshBasicMaterial,
  x: number,
  z: number,
  width: number,
  depth: number,
): Mesh {
  const mesh = new Mesh(new PlaneGeometry(width, depth), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.045, z);
  return mesh;
}

const STRIPES = 16;

function grassMaterial(): MeshStandardMaterial {
  const width = 512;
  const height = 1024;
  const colorCanvas = document.createElement('canvas');
  const normalCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  normalCanvas.width = width;
  normalCanvas.height = height;
  const colorContext = colorCanvas.getContext('2d');
  const normalContext = normalCanvas.getContext('2d');
  if (!colorContext || !normalContext) {
    return new MeshStandardMaterial({ color: '#1a5c36', roughness: 0.92 });
  }

  const color = colorContext.createImageData(width, height);
  const normal = normalContext.createImageData(width, height);
  const heights = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const stripe = Math.floor((y / height) * STRIPES);
    const light = stripe % 2 === 0;
    const baseR = light ? 34 : 16;
    const baseG = light ? 128 : 78;
    const baseB = light ? 58 : 36;
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      const grain = hash(x, y);
      const fleck = hash(x + 19, y * 3 + 5);
      const lift = fleck > 0.94 ? 26 : fleck < 0.06 ? -14 : 0;
      const jitter = (grain - 0.5) * 16;
      const pixel = index * 4;
      color.data[pixel] = byte(baseR + jitter * 0.7 + lift);
      color.data[pixel + 1] = byte(baseG + jitter * 1.35 + lift);
      color.data[pixel + 2] = byte(baseB + jitter * 0.45 + lift * 0.4);
      color.data[pixel + 3] = 255;
      heights[index] = (light ? 0.72 : 0.28) + (grain - 0.5) * 0.35;
    }
  }

  for (let y = 0; y < height; y += 1) {
    const stripe = Math.floor((y / height) * STRIPES);
    const tilt = stripe % 2 === 0 ? 0.55 : -0.55;
    for (let x = 0; x < width; x += 1) {
      const dx =
        sample(heights, width, height, x + 1, y) - sample(heights, width, height, x - 1, y);
      const dy =
        sample(heights, width, height, x, y + 1) - sample(heights, width, height, x, y - 1);
      const nx = -dx * 1.4;
      const ny = tilt - dy * 1.4;
      const nz = 1;
      const length = Math.hypot(nx, ny, nz);
      const pixel = (y * width + x) * 4;
      normal.data[pixel] = byte((nx / length) * 127.5 + 127.5);
      normal.data[pixel + 1] = byte((ny / length) * 127.5 + 127.5);
      normal.data[pixel + 2] = byte((nz / length) * 127.5 + 127.5);
      normal.data[pixel + 3] = 255;
    }
  }
  colorContext.putImageData(color, 0, 0);
  normalContext.putImageData(normal, 0, 0);

  const map = new CanvasTexture(colorCanvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  const normalMap = new CanvasTexture(normalCanvas);
  normalMap.colorSpace = NoColorSpace;
  normalMap.wrapS = RepeatWrapping;
  normalMap.wrapT = RepeatWrapping;
  return new MeshStandardMaterial({
    map,
    normalMap,
    normalScale: new Vector2(0.85, 0.85),
    roughness: 0.9,
    metalness: 0,
  });
}

function sample(
  heights: Float32Array,
  width: number,
  height: number,
  x: number,
  y: number,
): number {
  const wrappedX = (x + width) % width;
  const clampedY = y < 0 ? 0 : y >= height ? height - 1 : y;
  return heights[clampedY * width + wrappedX] ?? 0;
}

function hash(x: number, y: number): number {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function byte(value: number): number {
  if (value < 0) {
    return 0;
  }
  if (value > 255) {
    return 255;
  }
  return value;
}
