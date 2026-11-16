import {
  createGlass,
  Glass,
  createDOMBackdrop,
  createGlassMenu,
  createGlassRange,
  createGlassSwitch,
  type BackdropSampler,
} from '../lib/index';
const sample: BackdropSampler = () => ({ luminance: 0.5, density: 0.2, color: [120, 140, 170] });
const glass = createGlass({ sampleBackdrop: sample, clarity: 0.5 });
const button = document.createElement('button');
glass.mount(button, Glass.regular.interactive().tinted('#1254bd').sized('small').clarity(0.7));
glass.mount(button, { appearance: 'dark', interactive: false });
createGlassMenu(glass, button, document.createElement('div'));
createGlassRange(glass, document.createElement('input'));
createDOMBackdrop(document.createElement('div'))?.destroy();
createGlassSwitch(glass, document.createElement('input'));
glass.setClarity(0.4);
glass.mount(button).configure({ appearance: 'dark', clarity: 0.5 });
glass.destroy();
