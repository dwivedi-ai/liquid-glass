/**
 * Root entry. For compatibility it still exposes the original `createGlass`
 * renderer (also available, unchanged, as `@ankit/liquid-glass/legacy`).
 * New work should use `createSurfaces`, the renderer the studies use; it is
 * re-exported here and lives at `@ankit/liquid-glass/surface`. The two
 * renderers do not share stylesheets or handles. See docs/guide/migration.md.
 */
export * from './surface.js';
export type GlassVariant = 'regular' | 'clear';
export type GlassAppearance = 'light' | 'dark';
export interface BackdropSample {
  luminance: number;
  density: number;
  color: [number, number, number];
}
export type BackdropSampler = (rect: DOMRect, element: HTMLElement) => BackdropSample | null;
export interface GlassPreferences {
  motion?: boolean;
  transparency?: boolean;
  contrast?: boolean;
}
export interface GlassOptions {
  variant?: GlassVariant;
  size?: 'small' | 'large';
  appearance?: GlassAppearance;
  preferredAppearance?: GlassAppearance;
  tint?: string;
  interactive?: boolean;
  clarity?: number;
}
export interface GlassDescriptor {
  readonly options: Readonly<GlassOptions>;
  interactive(enabled?: boolean): GlassDescriptor;
  tinted(color: string): GlassDescriptor;
  clarity(amount: number): GlassDescriptor;
  sized(size: 'small' | 'large'): GlassDescriptor;
  appearance(mode: GlassAppearance): GlassDescriptor;
}
export const Glass: Readonly<{ regular: GlassDescriptor; clear: GlassDescriptor }>;
export interface GlassHandle {
  element: HTMLElement;
  configure(
    value: Pick<GlassOptions, 'appearance' | 'preferredAppearance' | 'size' | 'clarity'>,
  ): void;
  refresh(): void;
  reveal(): void;
  setPresence(value: number, options?: { immediate?: boolean }): void;
  setLight(x: number, y: number): void;
  destroy(): void;
}
export interface GlassManager {
  readonly renderer: 'refractive' | 'css';
  readonly profile: string;
  setClarity(amount: number): void;
  mount(element: HTMLElement, options?: GlassOptions | GlassDescriptor): GlassHandle;
  scan(): GlassHandle[];
  refresh(): void;
  setPreferences(value: GlassPreferences): void;
  getPreferences(): Required<GlassPreferences>;
  setBackdropSampler(sampler: BackdropSampler): void;
  destroy(): void;
}
export function createGlass(options?: {
  root?: ParentNode;
  renderer?: 'auto' | 'css';
  clarity?: number;
  sampleBackdrop?: BackdropSampler;
}): GlassManager;
export function createGlassMenu(
  glass: GlassManager,
  trigger: HTMLElement,
  panel: HTMLElement,
): { open(): void; close(options?: { restoreFocus?: boolean }): void; destroy(): void };
export function createGlassRange(
  glass: GlassManager,
  input: HTMLInputElement,
): { update(): void; destroy(): void };
export function luminance(rgb: readonly number[]): number;
export function supportsDOMBackdrop(): boolean;
export interface DOMBackdrop {
  readonly canvas: HTMLCanvasElement;
  readonly ready: boolean;
  readonly error: Error | null;
  sample(rect: DOMRect): BackdropSample | null;
  refresh(): void;
  destroy(): void;
}
export function createDOMBackdrop(
  element: HTMLElement,
  options?: { onUpdate?: () => void; background?: string },
): DOMBackdrop | null;

export function createGlassSwitch(
  glass: GlassManager,
  input: HTMLInputElement,
): { destroy(): void };
