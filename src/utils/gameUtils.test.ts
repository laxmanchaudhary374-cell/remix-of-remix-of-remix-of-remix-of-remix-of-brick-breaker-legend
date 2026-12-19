import { describe, expect, it } from 'vitest';
import { canCompleteLevelAfterBrickClear } from './gameUtils';

describe('canCompleteLevelAfterBrickClear', () => {
  it('completes once the loaded bricks are cleared and no cage remains locked', () => {
    expect(canCompleteLevelAfterBrickClear(0, true, false)).toBe(true);
  });

  it('does not complete while breakable bricks remain', () => {
    expect(canCompleteLevelAfterBrickClear(1, true, false)).toBe(false);
  });

  it('does not complete before bricks have been loaded or while the cage is locked', () => {
    expect(canCompleteLevelAfterBrickClear(0, false, false)).toBe(false);
    expect(canCompleteLevelAfterBrickClear(0, true, true)).toBe(false);
  });
});