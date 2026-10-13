import {
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
} from 'three';

/**
 * A cord net hung inside the frame: back wall, roof, sides, and a shallow
 * floor. The mouth sits just behind the posts so the keeper stands in front
 * of the mesh. Sag is cosmetic; the collision volume is unchanged.
 */
export function buildGoalNet(width: number, height: number, depth: number): Group {
  const group = new Group();
  const half = width / 2;
  const mouthZ = -0.18;
  const backZ = -depth;
  const step = 0.24;
  const verts: number[] = [];
  const cord = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    sag: number,
    steps: number,
  ): void => {
    let px = ax;
    let py = ay;
    let pz = az;
    for (let stepIndex = 1; stepIndex <= steps; stepIndex += 1) {
      const t = stepIndex / steps;
      const droop = Math.sin(Math.PI * t) * sag;
      const x = ax + (bx - ax) * t;
      const y = Math.max(0.03, ay + (by - ay) * t - droop);
      const z = az + (bz - az) * t;
      verts.push(px, py, pz, x, y, z);
      px = x;
      py = y;
      pz = z;
    }
  };

  for (let x = -half; x <= half + 0.001; x += step) {
    const top = backTop(x, half, height);
    cord(x, 0.04, backZ, x * 0.9, top, backZ, 0.05, 4);
    cord(x, height, mouthZ, x * 0.9, top, backZ, 0.22 + (1 - Math.abs(x) / half) * 0.08, 6);
    cord(x, 0.04, mouthZ, x * 0.94, 0.04, backZ, 0.02, 4);
  }
  const backRows = 7;
  for (let row = 0; row <= backRows; row += 1) {
    const t = row / backRows;
    const y0 = 0.04 + (backTop(-half, half, height) - 0.04) * t;
    const y1 = 0.04 + (backTop(half, half, height) - 0.04) * t;
    cord(-half * 0.94, y0, backZ, half * 0.94, y1, backZ, 0.06 * (1 - Math.abs(t - 0.5)), 8);
  }
  for (const side of [-1, 1]) {
    const x0 = side * half;
    const x1 = side * half * 0.94;
    for (let z = mouthZ; z >= backZ - 0.001; z -= step) {
      const t = (mouthZ - z) / (mouthZ - backZ);
      const top = height + (backTop(x1, half, height) - height) * t;
      const x = x0 + (x1 - x0) * t;
      cord(x, 0.04, z, x, top, z, 0.04, 4);
    }
    const rows = 6;
    for (let row = 0; row <= rows; row += 1) {
      const along = row / rows;
      const yMouth = 0.04 + (height - 0.04) * along;
      const yBack = 0.04 + (backTop(x1, half, height) - 0.04) * along;
      cord(x0, yMouth, mouthZ, x1, yBack, backZ, 0.05, 5);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(verts, 3));
  group.add(
    new LineSegments(
      geometry,
      new LineBasicMaterial({ color: '#e7eef2', transparent: true, opacity: 0.72 }),
    ),
  );
  group.add(rearFrame(half * 0.94, backTop(half, half, height), backZ));
  return group;
}

function backTop(x: number, half: number, height: number): number {
  const edge = Math.min(Math.abs(x) / half, 1);
  return height * (0.4 + 0.18 * edge);
}

function rearFrame(half: number, top: number, z: number): Group {
  const group = new Group();
  const metal = new MeshStandardMaterial({ color: '#d5dee6', roughness: 0.45, metalness: 0.08 });
  const post = new CylinderGeometry(0.025, 0.025, top, 8);
  const left = new Mesh(post, metal);
  left.position.set(-half, top / 2, z);
  const right = new Mesh(post, metal);
  right.position.set(half, top / 2, z);
  const bar = new Mesh(new CylinderGeometry(0.02, 0.02, half * 2, 8), metal);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, top, z);
  const floor = new Mesh(new CylinderGeometry(0.015, 0.015, half * 2, 8), metal);
  floor.rotation.z = Math.PI / 2;
  floor.position.set(0, 0.03, z);
  group.add(left, right, bar, floor);
  return group;
}
