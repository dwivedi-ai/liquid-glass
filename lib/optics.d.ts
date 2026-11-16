/** Shared optical helpers used by the legacy `createGlass` renderer. These are
 * this library's own approximations, not Apple's private material equations. */
export function clamp(value: number, low?: number, high?: number): number;
export function smoothstep(a: number, b: number, value: number): number;
export interface SurfaceGeometry {
  width: number;
  height: number;
  radius: number;
  bevel: number;
  heightRatio?: number;
  ior?: number;
  refractiveGain?: number;
  shoulderExponent?: number;
}
export interface SurfacePoint {
  /** Distance to the silhouette in CSS pixels; positive inside. */
  distance: number;
  height: number;
  nx: number;
  ny: number;
  nz: number;
  dx: number;
  dy: number;
}
export function surfaceAt(x: number, y: number, geometry: SurfaceGeometry): SurfacePoint;
export function fresnel(cosine: number, ior?: number): number;
export function reflectedLight(
  normal: { nx: number; ny: number; nz: number },
  lightX?: number,
  lightY?: number,
  ior?: number,
): { fresnel: number; key: number; bounce: number };
/** Relative luminance (0–1) of an sRGB triple with 0–255 channels. */
export function luminance(rgb: readonly number[]): number;
export function appearanceFor(
  sample: { luminance: number },
  previous?: 'light' | 'dark',
  large?: boolean,
  preferred?: 'light' | 'dark',
): 'light' | 'dark';
