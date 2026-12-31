/** Pure decision helpers for the heavy effects (unit tested). */
export type DeviceInfo = {
  reducedMotion: boolean;
  viewportWidth: number;
  hasWebGL: boolean;
  saveData?: boolean;
  deviceMemory?: number;
  hardwareConcurrency?: number;
};

export const MIN_3D_WIDTH = 768;

export function isLowPower(d: DeviceInfo): boolean {
  return (
    d.saveData === true ||
    (d.deviceMemory !== undefined && d.deviceMemory <= 4) ||
    (d.hardwareConcurrency !== undefined && d.hardwareConcurrency <= 4)
  );
}

/** 3D neural mesh is only mounted when every condition holds (REQ-014). */
export function canRender3D(d: DeviceInfo): boolean {
  return (
    !d.reducedMotion &&
    d.hasWebGL &&
    d.viewportWidth >= MIN_3D_WIDTH &&
    !isLowPower(d)
  );
}

/** Custom cursor: fine pointer and motion allowed (REQ-013). */
export function canMountCursor(fine: boolean, reducedMotion: boolean) {
  return fine && !reducedMotion;
}

export function detectWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as
      WebGLRenderingContext | WebGL2RenderingContext | null;
    // Release the probe context immediately.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

/**
 * Browser-side decision for the 3D scene. Cheap checks run first so the WebGL
 * probe (which creates a GPU context) never runs on phones, reduced-motion or
 * low-power devices.
 */
export function shouldRender3D(): boolean {
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  const base: DeviceInfo = {
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches,
    viewportWidth: window.innerWidth,
    hasWebGL: true,
    saveData: nav.connection?.saveData,
    deviceMemory: nav.deviceMemory,
    hardwareConcurrency: nav.hardwareConcurrency,
  };
  if (!canRender3D(base)) return false;
  return detectWebGL();
}
