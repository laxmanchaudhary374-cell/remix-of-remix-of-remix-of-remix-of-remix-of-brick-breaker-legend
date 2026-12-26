const KEY = 'helper_drone_level';

export const HELPER_UPGRADE_COSTS = [1500, 3000, 6000];

export const getHelperLevel = (): number => {
  try {
    const n = parseInt(localStorage.getItem(KEY) || '0', 10);
    return Number.isFinite(n) ? Math.min(3, Math.max(0, n)) : 0;
  } catch {
    return 0;
  }
};

export const setHelperLevel = (level: number): void => {
  try { localStorage.setItem(KEY, String(Math.min(3, Math.max(0, level)))); } catch {}
};

/** 0 = not owned, 1..3 = upgrade level */
export const getHelperStats = (level: number) => ({
  owned: level >= 1,
  shots: level >= 2 ? 2 : 1,
  hitsToBreak: level >= 3 ? 1 : (level >= 2 ? 2 : 4),
  interval: level >= 3 ? 0.55 : level >= 2 ? 0.8 : 1.6,
  speed: level >= 3 ? 620 : level >= 2 ? 520 : 420,
});
