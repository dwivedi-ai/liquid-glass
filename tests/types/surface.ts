// Consumer of the active renderer, resolved through the package's export map.
import {
  createSurfaces, SURFACE_PRESETS,
  type SurfaceContext, type SurfaceHandle, type SurfaceKind, type SurfaceMaterial, type Surfaces,
} from '@ankit/liquid-glass/surface';

const surfaces: Surfaces = createSurfaces({
  root: document,
  renderer: 'auto',
  materials: { control: { tint: 0.2, lighting: { edgeColor: [10, 20, 30] } } },
});
const renderer: 'refractive' | 'css' = surfaces.renderer;
createSurfaces({ renderer: 'svg', backdrop: '.scene' }).destroy();
const button = document.createElement('button');
const handle: SurfaceHandle = surfaces.mount(button, { kind: 'lens', appearance: 'dark' });
handle.configure({ material: { lighting: { highlightStrength: 1.4 } } });
handle.configure({ kind: 'panel', appearance: 'auto', size: 'large' });
const context: SurfaceContext = { luminance: 0.4, density: 0.2, color: [20, 40, 80] };
handle.setContext(context);
handle.setContext(null);
const protection: number = handle.context?.protection ?? 0;
createSurfaces({ sampleBackdrop: (rect, element) => ({ luminance: rect.top > 0 && element.isConnected ? 0.2 : 0.9 }) }).destroy();
void protection;
// @ts-expect-error luminance is a number
handle.setContext({ luminance: 'bright' });
handle.refresh();
handle.destroy();
surfaces.scan();
surfaces.refresh();
surfaces.unmount(button);
surfaces.destroy();
const kind: SurfaceKind = 'notice';
const preset: Readonly<SurfaceMaterial> = SURFACE_PRESETS[kind];
void renderer; void preset;

// @ts-expect-error appearance is a closed set
surfaces.mount(button, { appearance: 'sepia' });
// @ts-expect-error colors are RGB triples
handle.configure({ material: { lighting: { edgeColor: '#fff' } } });
// @ts-expect-error presets are read-only
SURFACE_PRESETS.control.tint = 1;
