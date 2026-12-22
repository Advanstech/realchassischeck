import { describe, expect, it } from 'vitest';
import { vinCardScrollDelta } from './scroll-focus';

const viewport = { top: 0, height: 800 };
const card = { top: 560, bottom: 740, height: 180 };

describe('VIN card focus scroll', () => {
  it('does nothing when the card is already fully visible', () => {
    expect(vinCardScrollDelta(card, viewport)).toBe(0);
  });

  it('centers the card when its bottom is hidden', () => {
    const clipped = { top: 700, bottom: 880, height: 180 };
    expect(vinCardScrollDelta(clipped, viewport)).toBe(390);
  });

  it('centers the card when its top is hidden', () => {
    const clipped = { top: -120, bottom: 60, height: 180 };
    expect(vinCardScrollDelta(clipped, viewport)).toBe(-430);
  });

  it('centers within a keyboard-shrunk visual viewport', () => {
    const keyboardViewport = { top: 0, height: 360 };
    const clipped = { top: 250, bottom: 430, height: 180 };
    expect(vinCardScrollDelta(clipped, keyboardViewport, 16)).toBe(160);
  });

  it('aligns the top edge when the card is taller than the usable viewport', () => {
    const shortViewport = { top: 0, height: 200 };
    const tallCard = { top: 90, bottom: 390, height: 300 };
    expect(vinCardScrollDelta(tallCard, shortViewport)).toBe(70);
  });
});
