import { CanvasTexture, SRGBColorSpace } from 'three';

/** Panel pattern so the ball's spin reads in flight. Procedural, no external asset. */
export function createBallTexture(): CanvasTexture | null {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) {
    return null;
  }
  context.fillStyle = '#f6f3ec';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#1c1a17';
  const spots: readonly (readonly [number, number, number])[] = [
    [70, 48, 28],
    [180, 40, 22],
    [300, 70, 26],
    [430, 36, 20],
    [110, 140, 24],
    [250, 160, 30],
    [390, 150, 22],
    [40, 210, 18],
    [470, 200, 24],
  ];
  for (const [x, y, radius] of spots) {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
  context.strokeStyle = '#d7d2c8';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(0, 128);
  context.bezierCurveTo(120, 90, 240, 170, 512, 120);
  context.stroke();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
