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
   * The element whose rendering is behind this surface, or a selector for it
   * (nearest matching ancestor first, then the manager root). Used only by the
   * mirror renderer. An ancestor contributes its own CSS background layers; any
   * other element is mirrored live and requires Gecko's element image. In Gecko,
   * data-surface-overlay="element-id" adds a live sibling layer over the backdrop.
   * Equivalent markup: `data-surface-backdrop="<selector>"` on the surface, or
   * `data-surface-backdrop-root` on the ancestor.
   */
  backdrop?: Element | string;
  /**
   * Overrides for the kind's recipe. `configure()` merges field by field,
   * including inside `lighting`; `null` removes an override. Non-finite or
   * mistyped values are ignored with one console warning and never reach CSS.
   */
  material?: SurfaceMaterialOverrides;
  /**
   * `'auto'` lets a small surface switch polarity from its backdrop context,
   * with hysteresis. `null` returns the element to its authored
   * `data-surface-appearance`. Without a context, `'auto'` keeps the authored value.
   */
  appearance?: 'light' | 'dark' | 'auto' | null;
  /** Large surfaces never switch polarity. Default: `sidebar` and `panel` are large. */
  size?: 'small' | 'large';
}
/**
 * What the HOST knows about the content behind a surface. Script cannot read
 * composited page pixels, so the library never infers this by itself.
 */
export interface SurfaceContext {
  /** Relative luminance of the backdrop, 0 (black) to 1 (white). */
  luminance?: number;
  /** How busy the backdrop is, 0 (flat) to 1 (dense text or detail). Default 0. */
  density?: number;
  /** Nearby sRGB color, 0–255. Used to derive luminance when it is omitted. */
  color?: [number, number, number];
}
export type SurfaceSampler = (rect: DOMRect, element: HTMLElement) => SurfaceContext | null | undefined;
export interface SurfaceContextState {
  luminance: number | null;
  density: number;
  color: [number, number, number] | null;
  appearance: 'light' | 'dark' | null;
  /** 0–1: how much bounded tint/diffusion protection is applied. */
  protection: number;
  tint: number;
  blur: number;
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
  /** Push a context for this surface; `null` returns to the manager sampler or the authored recipe. */
  setContext(context: SurfaceContext | null): void;
  readonly context: SurfaceContextState | null;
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
  /** Base path for surfaces without a declared backdrop. */
  readonly renderer: 'refractive' | 'css';
  /**
   * True when surfaces with a declared backdrop are refracted by mirroring it
   * (automatic in Gecko and WebKit for supported sources). Each surface
   * reports its own path in `data-surface-renderer`.
   */
  readonly mirror: boolean;
  destroy(): void;
}
export function createSurfaces(options?: {
  root?: Document | HTMLElement;
  /**
   * `'auto'` enables SVG backdrop displacement on Chromium only. `'css'` forces the
   * diffusion-only path. `'refractive'` skips the engine check; use it only on an
   * engine you have verified, because other engines parse the filter and render nothing.
   * 'mirror' uses an HTML copy, 'svg' a local SVG for declared ancestor backgrounds.
   */
  renderer?: 'auto' | 'css' | 'refractive' | 'mirror' | 'svg';
  materials?: Partial<Record<SurfaceKind, Partial<SurfaceMaterial>>>;
  /** Called on build and refresh() for surfaces without a pushed context. */
  sampleBackdrop?: SurfaceSampler;
  /**
   * Default backdrop for every surface that does not declare its own: an
   * element or a selector resolved in the manager root. See SurfaceOptions.backdrop.
   */
  backdrop?: Element | string;
}): Surfaces;
