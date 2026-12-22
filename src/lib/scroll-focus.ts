export type FocusCardRect = {
  readonly top: number;
  readonly bottom: number;
  readonly height: number;
};

export type VisibleViewport = {
  readonly top: number;
  readonly height: number;
};

/**
 * Returns the vertical scroll delta needed to bring the VIN card into view.
 * A fully visible card returns 0 so desktop focus never causes unnecessary movement.
 */
export function vinCardScrollDelta(
  rect: FocusCardRect,
  viewport: VisibleViewport,
  margin = 20,
): number {
  const visibleBottom = viewport.top + viewport.height;
  const usableHeight = viewport.height - margin * 2;

  if (usableHeight <= 0) {
    return rect.top - viewport.top;
  }

  const clipped = rect.top < viewport.top + margin || rect.bottom > visibleBottom - margin;
  if (!clipped) {
    return 0;
  }

  if (rect.height > usableHeight) {
    return rect.top - (viewport.top + margin);
  }

  const delta = rect.top + rect.height / 2 - (viewport.top + viewport.height / 2);
  return Math.abs(delta) < 1 ? 0 : delta;
}
