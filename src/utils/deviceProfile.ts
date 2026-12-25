// Single source of truth for device capability and render resolution.

let cachedLowRam: boolean | null = null;
let lowQualityOverride = false;

export const setLowQuality = (value: boolean): void => {
  lowQualityOverride = value;
};

export const isLowQuality = (): boolean => lowQualityOverride;

export const isLowRamDevice = (): boolean => {
  if (cachedLowRam !== null) return cachedLowRam;

  const mem = (navigator as any).deviceMemory as number | undefined;

  if (typeof mem === 'number') {
    cachedLowRam = mem <= 3;
    return cachedLowRam;
  }

  // Android WebView often does not expose deviceMemory.
  // Be conservative: only treat the device as capable when it reports
  // plenty of cores. Anything unknown or small is treated as low-end.
  const cores = navigator.hardwareConcurrency || 4;
  cachedLowRam = cores <= 6;
  return cachedLowRam;
};

export const getDeviceDpr = (): number => {
  const base = window.devicePixelRatio || 1;
  const maxDpr = isLowRamDevice() ? 1 : 2;
  return Math.min(base, maxDpr);
};
