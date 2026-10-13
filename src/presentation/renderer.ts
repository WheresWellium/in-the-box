import { ACESFilmicToneMapping, PCFShadowMap, SRGBColorSpace, WebGLRenderer } from 'three';

export interface RenderOptions {
  antialias: boolean;
  shadows: boolean;
  pixelRatio: number;
}

/** Renderer setup from TDD D.1: sRGB output, filmic tone mapping, exposure 1. */
export function createRenderer(canvas: HTMLCanvasElement, options: RenderOptions): WebGLRenderer {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: options.antialias,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.setClearColor(0x0e1a2b, 1);
  renderer.setPixelRatio(options.pixelRatio);
  renderer.shadowMap.enabled = options.shadows;
  renderer.shadowMap.type = PCFShadowMap;
  return renderer;
}

export function bindWebglContext(
  canvas: HTMLCanvasElement,
  hooks: { onLost: () => void; onRestored: () => void },
): void {
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    hooks.onLost();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    hooks.onRestored();
  });
}
