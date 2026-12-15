// Single source of truth for device capability and render resolution.

export const isLowRamDevice = (): boolean => {
  const mem = (navigator as any).deviceMemory as number | undefined;

  // Use actual reported memory when the platform exposes it.
  if (typeof mem === 'number') return mem <= 3;

  // Android WebView often does not expose deviceMemory.
  // Fall back to CPU core count instead of screen size or pixel density.
  const cores = navigator.hardwareConcurrency || 8;
  return cores <= 4;
};

export const getDeviceDpr = (): number => {
  const base = window.devicePixelRatio || 1;

  // Low-end devices: keep 1x so the game stays smooth.
  // Other devices: render at up to 2x for sharper bricks and sprites.
  const maxDpr = isLowRamDevice() ? 1 : 2;

  return Math.min(base, maxDpr);
};
