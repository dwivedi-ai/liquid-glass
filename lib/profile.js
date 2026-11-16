/** Calibratable iOS-27-directed profile. These values are our independent model and
 * tuning controls, not Apple's unpublished shader constants. */
export const MATERIAL_PROFILE = Object.freeze({
  id: 'liquid-27-v4',
  ior: 1.5,
  heightRatio: 0.55,
  refractiveGain: 3.2,
  maximumDpr: 8,
  maximumMapPixels: 2200000,
  adaptationMs: 110,
  small: Object.freeze({ bevel: 6, shoulderExponent: 2, scatter: 5.5, shadow: 0.025 }),
  large: Object.freeze({ bevel: 8, scatter: 0.8, shadow: 0.06 }),
});
