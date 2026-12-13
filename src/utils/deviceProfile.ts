// Single source of truth for device capability and render resolution.

export const isLowRamDevice = (): boolean => {
  const mem = (navigator as any).deviceMemory as number | undefined;
  return typeof mem === 'number' && mem <= 3;
};

export const getDeviceDpr = (): number => {
  const base = window.devicePixelRatio || 1;
  return Math.min(base, isLowRamDevice() ? 1 : 1.5);
};
