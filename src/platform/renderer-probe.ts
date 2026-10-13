/** Reads the GPU name from a throwaway context so the match canvas stays free. */
export function detectUnmaskedRenderer(): string | null {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2');
  if (!gl) {
    return null;
  }
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  let name: string | null = null;
  if (info) {
    const value: unknown = gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    name = typeof value === 'string' ? value : null;
  }
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
}

export function supportsWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) {
      return false;
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}
