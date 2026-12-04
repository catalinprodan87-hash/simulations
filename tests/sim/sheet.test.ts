import { clampHeight, nextSnap, releaseVelocity, settle, snapHeights } from '../../src/sim/sheet';

const vh = 800;
const H = snapHeights(vh);

describe('bottom sheet snap logic', () => {
  it('puts the three snap points at peek, half and full', () => {
    expect(H.peek).toBeGreaterThanOrEqual(140);
    expect(H.peek).toBeLessThanOrEqual(170);
    expect(H.half).toBe(400);
    expect(H.full).toBe(704);
  });

  it('cycles peek, half, full, peek', () => {
    expect(nextSnap('peek')).toBe('half');
    expect(nextSnap('half')).toBe('full');
    expect(nextSnap('full')).toBe('peek');
  });

  it('clamps a dragged height between peek and full', () => {
    expect(clampHeight(10, vh)).toBe(H.peek);
    expect(clampHeight(5000, vh)).toBe(H.full);
    expect(clampHeight(300, vh)).toBe(300);
  });

  it('settles on the nearest point after a slow drag', () => {
    expect(settle(H.peek + 20, 0, vh)).toBe('peek');
    expect(settle(280, 0.1, vh)).toBe('half');
    expect(settle(380, -0.1, vh)).toBe('half');
    expect(settle(690, 0, vh)).toBe('full');
  });

  it('goes to the next point in the flick direction past where the finger let go', () => {
    expect(settle(H.peek + 15, 1.2, vh)).toBe('half');
    expect(settle(H.half + 15, 1.2, vh)).toBe('full');
    expect(settle(H.half - 15, -1.2, vh)).toBe('peek');
    expect(settle(H.full - 15, -1.2, vh)).toBe('half');
  });

  it('a long fast drag lands on the far end, not one step from the start', () => {
    expect(settle(H.peek, -1.5, vh)).toBe('peek');
    expect(settle(H.full, 1.5, vh)).toBe('full');
  });

  it('does not flick past the ends', () => {
    expect(settle(H.full, 2, vh)).toBe('full');
    expect(settle(H.peek, -2, vh)).toBe('peek');
  });
});

describe('releaseVelocity', () => {
  it('keeps the velocity when the finger lifts right away', () => {
    expect(releaseVelocity(1.2, 10)).toBe(1.2);
    expect(releaseVelocity(-1.2, 80)).toBe(-1.2);
  });

  it('is zero after a pause, so a held finger is not a flick', () => {
    expect(releaseVelocity(1.2, 81)).toBe(0);
    expect(releaseVelocity(-3, 500)).toBe(0);
  });
});
