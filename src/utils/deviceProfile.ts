// Single source of truth for device capability and render resolution.

export const isLowRamDevice = (): boolean => {
  const mem = (navigator as any).deviceMemory as number | undefined;
  if (typeof mem === 'number') return mem <= 3;

  // Android WebView often does not expose deviceMemory.
  // Fall back to conservative signals: high DPR + small screen usually means
  // a budget phone with a weak GPU.
  const dpr = window.devicePixelRatio || 1;
  const shortSide = Math.min(window.innerWidth, window.innerHeight);
  return dpr >= 2.75 && shortSide <= 420;
};

export const getDeviceDpr = (): number => {
  const base = window.devicePixelRatio || 1;
  return Math.min(base, isLowRamDevice() ? 1 : 1.5);
};
