const KEY = 'helper_drone_level';

export const MAX_HELPER_LEVEL = 6;

export const HELPER_UPGRADE_COSTS = [1500, 3000, 4500, 6000, 7500, 9000];

export const getHelperLevel = (): number => {
  try {
    const n = parseInt(localStorage.getItem(KEY) || '0', 10);
    return Number.isFinite(n) ? Math.min(MAX_HELPER_LEVEL, Math.max(0, n)) : 0;
  } catch {
    return 0;
  }
};

export const setHelperLevel = (level: number): void => {
  try {
    localStorage.setItem(KEY, String(Math.min(MAX_HELPER_LEVEL, Math.max(0, level))));
  } catch {}
};

export interface HelperStats {
  owned: boolean;
  shots: number;
  hitsToBreak: number;
  interval: number;
  speed: number;
  aimError: number;
  tint: string;
}

export const getHelperStats = (level: number): HelperStats => {
  const lvl = Math.min(MAX_HELPER_LEVEL, Math.max(0, level));

  return {
    owned: lvl >= 1,
    shots: lvl >= 6 ? 4 : lvl >= 5 ? 3 : lvl >= 2 ? 2 : 1,
    hitsToBreak: lvl >= 5 ? 1 : lvl >= 3 ? 2 : lvl >= 2 ? 3 : 4,
    interval: [1.6, 1.25, 1.0, 0.85, 0.7, 0.55][lvl] ?? 1.6,
    speed: [420, 470, 520, 560, 600, 650][lvl] ?? 420,
    aimError: [0.18, 0.14, 0.10, 0.07, 0.04, 0.01][lvl] ?? 0.18,
    tint: ['#7fe6ff', '#7fe6ff', '#5ce1a0', '#ffd166', '#ff8a3d', '#ff4d6d'][lvl] ?? '#7fe6ff',
  };
};
