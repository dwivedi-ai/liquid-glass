import type { Surfaces, SurfaceKind, SurfaceMaterial } from './surface.js';
/** Advance a damped spring; pure. Defaults are critically damped (no overshoot). */
export function stepSpring(
  state: { p: number; v: number }, target: number, dt: number, stiffness?: number, damping?: number,
): { p: number; v: number };
export interface MorphMenuController {
  open(): void;
  close(options?: { restoreFocus?: boolean }): void;
  toggle(): void;
  /** progress 0 (trigger) to 1 (menu) and its velocity per second; `open` is the target. */
  readonly state: { progress: number; velocity: number; open: boolean; settled: boolean };
  /** Restores attributes and inline styles and unmounts the shell surface. */
  destroy(): void;
}
/**
 * One glass surface that grows from a trigger into a menu and back.
 * `root` is `.liquid-morph` > `.liquid-morph-shell` > (`button.liquid-morph-trigger`, `.liquid-morph-menu`).
 */
export function createMorphMenu(surfaces: Surfaces, root: HTMLElement, options?: {
  onSelect?: (item: HTMLElement) => void;
  onToggle?: (open: boolean) => void;
  /** Spring stiffness; higher is faster. Default 460 (within 2% of the target in roughly 280 ms). */
  stiffness?: number;
  /** 0 (default) is critically damped. Up to 0.9 adds overshoot; use only with a measured reason. */
  bounce?: number;
  /** Diffusion and tint of the open menu; the trigger's own recipe is the closed end. */
  openMaterial?: Partial<Pick<SurfaceMaterial, 'blur' | 'tint'>>;
  kind?: SurfaceKind;
}): MorphMenuController;
