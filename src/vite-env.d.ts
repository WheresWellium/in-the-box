/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

declare module '*.glb?url' {
  const src: string;
  export default src;
}
