import type { QualityLevel } from './OfficeScene';

/** Matches the width at which the console becomes a compact, bottom-sheet layout. */
export const COMPACT_VIEWPORT_MAX = 880;

export interface InitialQualityInputs {
  /** An optional user-selected quality, typically the `?quality=` query parameter. */
  override?: string | null;
  software: boolean;
  viewportWidth: number;
  coarsePointer: boolean;
}

/**
 * Choose a conservative starting render budget without affecting gameplay.
 * A validated explicit override always wins; the player may change quality later.
 * Input is supplied by the caller so this policy requires no DOM/GPU access.
 */
export function chooseInitialQuality({
  override,
  software,
  viewportWidth,
  coarsePointer,
}: InitialQualityInputs): QualityLevel {
  if (override === 'high' || override === 'balanced' || override === 'lite') return override;
  if (software || coarsePointer || (Number.isFinite(viewportWidth) && viewportWidth > 0 && viewportWidth <= COMPACT_VIEWPORT_MAX)) {
    return 'lite';
  }
  return 'balanced';
}
