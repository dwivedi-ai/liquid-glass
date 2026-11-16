/** Experimental DOM surface renderer; independent of the original createGlass API. */
export type SurfaceKind = 'control' | 'composer' | 'sidebar' | 'panel' | 'media' | 'ink' | 'lens' | 'notice';
export interface SurfaceMaterial {
  /** Width of the refracting shoulder, in CSS pixels; 0–200. */
  shoulder: number;
  /** Actual peak background movement, in CSS pixels; 0–100, bounded by the shoulder. */
  displacement: number;
  /** Diffusion radius in CSS pixels; 0–100. */
  blur: number;
  /** White/dark tint strength from 0 to 1. */
  tint: number;
  /** Difference between red/blue and green sampling, in CSS pixels; 0–2. */
  dispersion?: number;
  /** Reflection opacity; 0–1. */
  reflection?: number;
  /** Directional shoulder lighting, independent of backdrop geometry. */
  lighting?: {
    /** 0–2; default 1. */
    highlightStrength?: number;
    /** 0–1; default 0. */
    edgeStrength?: number;
    /** sRGB 0–255. */
    edgeColor?: [number, number, number];
    /** 0–2; default 0.23. */
    bounceStrength?: number;
    /** sRGB 0–255. */
    bounceColor?: [number, number, number];
  };
}
export interface SurfaceOptions {
  kind?: SurfaceKind;
  /**
   * Overrides for the kind's recipe. `configure()` merges field by field,
   * including inside `lighting`; `null` removes an override. Non-finite or
   * mistyped values are ignored with one console warning and never reach CSS.
   */
  material?: SurfaceMaterialOverrides;
  /** `null` returns the element to its authored `data-surface-appearance`. */
  appearance?: 'light' | 'dark' | null;
}
export type SurfaceLighting = NonNullable<SurfaceMaterial['lighting']>;
export type SurfaceMaterialOverrides = {
  [K in Exclude<keyof SurfaceMaterial, 'lighting'>]?: SurfaceMaterial[K] | null;
} & { lighting?: { [K in keyof SurfaceLighting]?: SurfaceLighting[K] | null } | null };
/** Geometry of the last optical build, in CSS pixels. */
export interface SurfaceGeometry {
  width: number;
  height: number;
  /** The single circular corner radius used by clip and optical field. */
  radius: number;
  /** Effective shoulder: the recipe value bounded by 0.85 × radius and 0.3 × height, never below 1. */
  shoulder: number;
  /** Effective peak displacement, bounded by 0.85 × shoulder. */
  displacement: number;
  /** Raster samples per CSS pixel. */
  scale: number;
}
export interface SurfaceHandle {
  configure(options: SurfaceOptions): void;
  /** Re-read layout after changing size, radius or display state. */
  refresh(): void;
  /** The validated recipe in effect: preset, manager overrides and this surface's overrides. */
  readonly material: SurfaceMaterial;
  /** Null until the element has been laid out, visible and built once. */
  readonly geometry: SurfaceGeometry | null;
  destroy(): void;
}
export const SURFACE_PRESETS: Readonly<Record<SurfaceKind, Readonly<SurfaceMaterial>>>;
export interface Surfaces {
  /** Idempotent. An element already owned by another manager keeps that owner; its handle is returned. */
  mount(element: HTMLElement, options?: SurfaceOptions): SurfaceHandle;
  unmount(element: HTMLElement): void;
  scan(): void;
  refresh(): void;
  readonly renderer: 'refractive' | 'css';
  destroy(): void;
}
export function createSurfaces(options?: {
  root?: Document | HTMLElement;
  renderer?: 'auto' | 'css';
  materials?: Partial<Record<SurfaceKind, Partial<SurfaceMaterial>>>;
}): Surfaces;
