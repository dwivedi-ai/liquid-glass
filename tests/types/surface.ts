// Consumer of the active renderer, resolved through the package's export map.
import {
  createSurfaces, SURFACE_PRESETS,
  type SurfaceHandle, type SurfaceKind, type SurfaceMaterial, type Surfaces,
} from '@ankit/liquid-glass/surface';

const surfaces: Surfaces = createSurfaces({
  root: document,
  renderer: 'auto',
  materials: { control: { tint: 0.2, lighting: { edgeColor: [10, 20, 30] } } },
});
const renderer: 'refractive' | 'css' = surfaces.renderer;
const button = document.createElement('button');
const handle: SurfaceHandle = surfaces.mount(button, { kind: 'lens', appearance: 'dark' });
handle.configure({ material: { lighting: { highlightStrength: 1.4 } } });
handle.configure({ kind: 'panel', appearance: 'light' });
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
