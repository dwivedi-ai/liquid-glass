import { createSurfaces } from '@ankit/liquid-glass/surface';
import { createMorphMenu, stepSpring, type MorphMenuController } from '@ankit/liquid-glass/morph';

const surfaces = createSurfaces();
const menu: MorphMenuController = createMorphMenu(surfaces, document.createElement('div'), {
  onSelect(item: HTMLElement) { void item.dataset.action; },
  onToggle(open: boolean) { void open; },
  stiffness: 460, bounce: 0, openMaterial: { blur: 10, tint: 0.4 }, kind: 'control',
});
menu.open(); menu.toggle(); menu.close({ restoreFocus: false });
const { progress, velocity, open, settled } = menu.state;
const next: { p: number; v: number } = stepSpring({ p: progress, v: velocity }, open ? 1 : 0, 1 / 60);
void [next, settled];
menu.destroy();
// @ts-expect-error the state is read-only
menu.state = { progress: 1, velocity: 0, open: true, settled: true };
