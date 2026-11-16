/** Experimental DOM surface renderer; independent of the original createGlass API. */
export type SurfaceKind = 'control' | 'composer' | 'sidebar' | 'panel' | 'media' | 'ink' | 'lens' | 'notice';
export interface SurfaceMaterial {
  /** Width of the refracting shoulder, in CSS pixels. */
  shoulder: number;
  /** Actual peak background movement, in CSS pixels. Bounded by the shoulder. */
  displacement: number;
  blur: number;
  /** White/dark tint strength from 0 to 1. */
  tint: number;
  /** Difference between red/blue and green sampling, in CSS pixels; 0–2. */
  dispersion?: number;
  /** Reflection opacity; 0–1. */
  reflection?: number;
  /** Directional shoulder lighting, independent of backdrop geometry. */
  lighting?: {
    highlightStrength?: number;
    edgeStrength?: number;
    edgeColor?: [number, number, number];
    bounceStrength?: number;
    bounceColor?: [number, number, number];
  };
}
export interface SurfaceOptions {
  kind?: SurfaceKind;
  material?: Partial<SurfaceMaterial>;
  appearance?: 'light' | 'dark';
}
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
  /** Null until the element has been laid out, visible and built once. */
  readonly geometry: SurfaceGeometry | null;
  destroy(): void;
}
export const SURFACE_PRESETS: Readonly<Record<SurfaceKind, Readonly<SurfaceMaterial>>>;
export interface Surfaces {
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
