import {
  AmbientLight,
  BoxGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';

const CROWD = 8 * 18;

export interface Stadium {
  readonly group: Group;
  readonly sun: DirectionalLight;
  cheer(amount: number, time: number): void;
}

/** How far one spectator rises on a roar. Zero when the stand is quiet. */
export function crowdLift(index: number, amount: number, time: number): number {
  if (amount <= 0) {
    return 0;
  }
  const wave = Math.sin(time * 16 + index * 0.65);
  const rise = amount * 0.16 * Math.max(0, wave);
  return rise > 0.22 ? 0.22 : rise;
}

/**
 * One group, one crowd draw, shared materials. The sun is returned so the
 * match can still pulse it in sudden death.
 */
export function buildStadium(shadows: boolean): Stadium {
  const group = new Group();
  group.name = 'stadium';
  group.add(buildGround(shadows));
  group.add(buildBowl());
  group.add(buildHoarding());
  const crowd = buildCrowd();
  group.add(crowd.mesh);

  const hemi = new HemisphereLight(0xb7c6d6, 0x1a4030, 0.55);
  const ambient = new AmbientLight(0xfff4e5, 0.18);
  const sun = buildSun(shadows);
  const fill = new DirectionalLight(0x9bb7d4, 0.38);
  fill.position.set(-12, 9, -4);
  group.add(hemi, ambient, sun, fill);
  let cheering = false;
  return {
    group,
    sun,
    cheer(amount: number, time: number): void {
      const live = amount > 0.02;
      if (!live && !cheering) {
        return;
      }
      cheering = live;
      const dummy = new Object3D();
      for (let index = 0; index < crowd.seats.length; index += 1) {
        const seat = crowd.seats[index];
        if (!seat) {
          continue;
        }
        const lift = crowdLift(index, amount, time);
        dummy.position.set(seat.x, seat.y + lift, seat.z);
        dummy.scale.set(seat.sx, seat.sy + lift, seat.sz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        crowd.mesh.setMatrixAt(index, dummy.matrix);
      }
      crowd.mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function buildGround(shadows: boolean): Mesh {
  const ground = new Mesh(
    new PlaneGeometry(80, 80),
    new MeshStandardMaterial({ color: '#0a1c12', roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = shadows;
  return ground;
}

function buildBowl(): Group {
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

function buildHoarding(): Mesh {
  const board = new Mesh(new BoxGeometry(22, 0.72, 0.18), hoardingMaterial());
  board.position.set(0, 0.82, -5.55);
  return board;
}

function buildCrowd(): { mesh: InstancedMesh; seats: Seat[] } {
  const mesh = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    new MeshStandardMaterial({ roughness: 0.8 }),
    CROWD,
  );
  const dummy = new Object3D();
  const home = new Color('#d23a2e');
  const away = new Color('#1d4e89');
  const scarf = new Color('#f2c14e');
  const seats: Seat[] = [];
  let index = 0;
  for (let row = 0; row < 8; row += 1) {
    for (let column = 0; column < 18; column += 1) {
      const tall = ((column * 3 + row) % 5) * 0.04;
      const seat = {
        x: -12.2 + column * 1.44,
        y: 1.35 + row * 0.62,
        z: -6.15,
        sx: 0.38,
        sy: 0.46 + tall,
        sz: 0.32,
      };
      seats.push(seat);
      dummy.position.set(seat.x, seat.y, seat.z);
      dummy.scale.set(seat.sx, seat.sy, seat.sz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      const mark = (column + row) % 7;
      mesh.setColorAt(index, mark === 0 ? away : mark === 3 ? scarf : home);
      index += 1;
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
  }
  mesh.count = index;
  return { mesh, seats };
}

interface Seat {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
}

function buildSun(shadows: boolean): DirectionalLight {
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

function hoardingMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: '#142033', roughness: 0.84 });
  if (typeof document === 'undefined') {
    return material;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  if (!context) {
    return material;
  }
  context.fillStyle = '#142033';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#f2c14e';
  context.font = '600 28px sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('STRIKER RUSH', 256, 34);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  material.map = texture;
  material.color.set('#ffffff');
  return material;
}
