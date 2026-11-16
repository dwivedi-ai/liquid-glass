// The root entry keeps the original createGlass API. `/legacy` is the same module
// under a name that will not change when a future major moves the root entry.
import { createGlass, Glass, createGlassMenu, createGlassRange, createGlassSwitch,
  createDOMBackdrop, supportsDOMBackdrop, luminance, type BackdropSampler, type GlassManager,
  createSurfaces } from '@ankit/liquid-glass';
import * as legacy from '@ankit/liquid-glass/legacy';
import { surfaceAt, fresnel, reflectedLight, appearanceFor, clamp, smoothstep } from '@ankit/liquid-glass/optics';

const sample: BackdropSampler = () => ({ luminance: 0.5, density: 0.2, color: [120, 140, 170] });
const glass: GlassManager = createGlass({ sampleBackdrop: sample, clarity: 0.5 });
const same: GlassManager = legacy.createGlass({ renderer: 'css' });
const button = document.createElement('button');
glass.mount(button, Glass.regular.interactive().tinted('#1254bd').sized('small').clarity(0.7));
legacy.Glass.clear.appearance('dark');
glass.mount(button, { appearance: 'dark', interactive: false });
glass.setClarity(0.4);
glass.mount(button).configure({ appearance: 'dark', clarity: 0.5 });
createGlassMenu(glass, button, document.createElement('div')).close({ restoreFocus: false });
createGlassRange(glass, document.createElement('input')).update();
createGlassSwitch(glass, document.createElement('input')).destroy();
createDOMBackdrop(document.createElement('div'))?.destroy();
const supported: boolean = supportsDOMBackdrop();
const y: number = luminance([255, 255, 255]);
// The active renderer is also reachable from the root, additively.
createSurfaces({ renderer: 'css' }).destroy();
const point = surfaceAt(4, 4, { width: 100, height: 40, radius: 20, bevel: 8 });
const light = reflectedLight(point);
const tone: 'light' | 'dark' = appearanceFor({ luminance: y }, 'light');
void [supported, fresnel(point.nz), light.key, tone, clamp(2), smoothstep(0, 1, 0.5)];
glass.destroy(); same.destroy();

// @ts-expect-error the legacy manager has no createSurfaces-style unmount
glass.unmount(button);
