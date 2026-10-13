import { Plane, Raycaster, Vector2, Vector3, type Camera } from 'three';

const goalPlane = new Plane(new Vector3(0, 0, 1), 0);
const raycaster = new Raycaster();
const ndc = new Vector2();
const hit = new Vector3();

/**
 * Where a pointer meets the goal plane. The shot model clamps the result
 * to the mouth plus the aim margin.
 */
export function aimOnGoalPlane(
  camera: Camera,
  localX: number,
  localY: number,
  viewWidth: number,
  viewHeight: number,
): { x: number; y: number } | null {
  if (viewWidth <= 0 || viewHeight <= 0) {
    return null;
  }
  ndc.set((localX / viewWidth) * 2 - 1, -(localY / viewHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const point = raycaster.ray.intersectPlane(goalPlane, hit);
  if (!point) {
    return null;
  }
  return { x: point.x, y: point.y };
}
