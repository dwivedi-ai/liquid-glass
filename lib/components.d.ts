/** Framework-independent behaviors; pair with native markup and the material API. */
export interface LiquidTrack {
  id: string;
  title: string;
  artist: string;
  src: string;
  art: string;
}
export interface PlayerController {
  /** Resolves false when playback is denied, fails, or the controller is destroyed. */
  play(): Promise<boolean>;
  pause(): void;
  destroy(): void;
}
export function createPlayer(root: HTMLElement, options: {
  tracks: LiquidTrack[];
  onError?: (error: Error | DOMException) => void;
}): PlayerController;

export interface SegmentedController {
  readonly value: string;
  select(value: string): void;
  destroy(): void;
}
export function createSegmented(root: HTMLElement, options?: {
  onChange?: (value: string) => void;
}): SegmentedController;

export interface ToggleController {
  readonly pressed: boolean;
  set(pressed: boolean): void;
  destroy(): void;
}
export function createToggle(root: HTMLButtonElement, options?: {
  onChange?: (pressed: boolean) => void;
}): ToggleController;

export interface DismissibleListController {
  dismiss(notice: HTMLElement): Promise<void>;
  destroy(): void;
}
export function createDismissibleList(root: HTMLElement, options?: {
  onDismiss?: (id: string, removedNotice: HTMLElement) => void;
}): DismissibleListController;

/** Native countdown controls driven by a wall-clock deadline. */
export interface CountdownController {
  readonly remaining: number;
  readonly running: boolean;
  start(): void;
  pause(): void;
  reset(duration?: number): void;
  destroy(): void;
}
export function createCountdown(root: HTMLElement, options?: {
  duration?: number;
  onComplete?: () => void;
}): CountdownController;
