/** Original follow-on studies. Scene state belongs here; controls belong in lib/. */
import { createSegmented, createToggle, createCountdown } from '../../lib/components.js';
export function createExperiments(surfaces) {
  const $ = selector => document.querySelector(selector);
  const abort = new AbortController(), { signal } = abort;
  const greenNote = $('#green-note');
  surfaces.mount($('#green-send')).configure({material:{shoulder:16,displacement:8,blur:1,tint:.36,lighting:{highlightStrength:1.7,edgeStrength:.72,edgeColor:[28,71,43],bounceStrength:1.1,bounceColor:[191,255,173]}}});
  surfaces.mount($('#blue-form')).configure({material:{shoulder:18,displacement:9,blur:4,tint:.24}});
  surfaces.mount($('#blue-form .composer-send')).configure({material:{shoulder:10,displacement:5,blur:1,tint:.22,lighting:{highlightStrength:1.7,edgeStrength:.72,edgeColor:[35,79,105],bounceStrength:1.1,bounceColor:[197,235,255]}}});
  function resetGreen() { $('#green-send').disabled=false;$('#green-send-label').textContent='Send';$('#green-check').hidden=true;$('#green-status').textContent='A local preview. Nothing leaves this page.'; }
  $('#green-send').addEventListener('click',()=>{
    if(!greenNote.value.trim()){greenNote.focus();$('#green-status').textContent='Write a note first.';return;}
    $('#green-send-label').textContent='Sent';$('#green-check').hidden=false;$('#green-send').disabled=true;
    $('#green-status').textContent='Saved in this preview. Nothing was sent externally.';
  },{signal});
  greenNote.addEventListener('input',resetGreen,{signal});
  $('#green-edit').addEventListener('click',()=>{resetGreen();greenNote.focus();},{signal});
  $('#green-reset').addEventListener('click',()=>{greenNote.value='Made something worth sharing.';resetGreen();},{signal});
  const search = createToggle($('#blue-search'));
  $('#blue-form').addEventListener('submit',event=>{
    event.preventDefault();const value=$('#blue-message').value.trim();
    if(!value){$('#blue-message').focus();return;}
    $('#blue-status').textContent=`${search.pressed?'Search':'Message'} preview: “${value.slice(0,120)}” — captured locally.`;
  },{signal});
  $('#blue-attach').addEventListener('click',()=>$('#blue-file').click(),{signal});
  $('#blue-file').addEventListener('change',event=>{const file=event.target.files?.[0];if(file){$('#blue-filename').textContent=file.name+' · local attachment';$('#blue-filename').hidden=false;}event.target.value='';},{signal});
  const photo = $('#editor-image'), exposure = $('#editor-exposure');
  let treatment = 'original', comparing = false;
  function updatePhoto() {
    const filters = { original:'', mono:'grayscale(1)', warm:'sepia(.45) saturate(1.12)' };
    photo.style.filter = comparing ? 'none' : `${filters[treatment]} brightness(${exposure.value / 100})`;
    $('#exposure-value').textContent = `${Number(exposure.value) > 100 ? '+' : ''}${Number(exposure.value)-100}%`;
    $('#photo-caption').textContent = comparing ? 'Original · before adjustments' : `${{original:'Natural',mono:'Monochrome',warm:'Warm'}[treatment]} · your edit`;
  }
  const treatments = createSegmented($('#photo-treatments'), { onChange(value) { treatment=value; updatePhoto(); } });
  const compare = createToggle($('#photo-compare'), { onChange(value) { comparing=value; updatePhoto(); } });
  exposure.addEventListener('input', updatePhoto, { signal });
  $('#photo-reset').addEventListener('click', () => { exposure.value='100';treatments.select('original');compare.set(false);updatePhoto(); }, { signal });
  updatePhoto();
  const timer = createCountdown($('#focus-timer'), { duration:300, onComplete() { $('#timer-status').textContent='Session complete. Take a breath.'; } });
  const durations = createSegmented($('#timer-durations'), { onChange(value) { timer.reset(Number(value));$('#timer-status').textContent='A little time for yourself.'; } });
  $('#focus-timer').addEventListener('click', event => {
    if(event.target.closest('[data-countdown-toggle]')) $('#timer-status').textContent=timer.running?'Your session is underway.':'Paused. Continue when you’re ready.';
    if(event.target.closest('[data-countdown-reset]')) $('#timer-status').textContent='A little time for yourself.';
  }, { signal });
  surfaces.mount($('#focus-timer')).configure({material:{tint:.11,blur:1,shoulder:20,displacement:12}});
  const routes = {
    walk:{duration:'18 min',distance:'1.4 km',label:'Along the water',path:'M265 347L374 347Q404 347 404 317V256Q404 225 439 225H780Q812 225 812 195V170'},
    cycle:{duration:'6 min',distance:'1.6 km',label:'Through the gardens',path:'M265 347V455Q265 475 295 475H565Q594 475 594 445V297Q594 277 623 277H783Q812 277 812 247V170'},
    drive:{duration:'4 min',distance:'2.1 km',label:'Via North Avenue',path:'M265 347V130Q265 105 295 105H900Q930 105 930 135V210Q930 235 900 235H842Q812 235 812 205V170'},
  };
  const narrowMap = matchMedia('(max-width:600px)');
  const fitMap = () => $('.map-art').setAttribute('preserveAspectRatio', narrowMap.matches ? 'xMidYMid meet' : 'xMidYMid slice');
  narrowMap.addEventListener('change', fitMap, { signal }); fitMap();
  const routeSelector = createSegmented($('#route-modes'), { onChange(value) {
    const route=routes[value];$('#route-path').setAttribute('d',route.path);$('#route-path-halo').setAttribute('d',route.path);
    $('#route-duration').textContent=route.duration;$('#route-distance').textContent=route.distance;$('#route-description').textContent=route.label;
  } });
  const navigation = createToggle($('#route-start'), { onChange(active) {
    $('#route-start-label').textContent=active?'End preview':'Preview route';
    $('#route-announcement').textContent=active?'Route preview started. Follow the blue line to the conservatory.':'Route preview ended.';
    $('.map-stage').classList.toggle('navigating',active);
  } });
  return { timer, treatments, durations, routeSelector, destroy() { abort.abort();[timer,treatments,compare,durations,routeSelector,navigation,search].forEach(item=>item.destroy()); } };
}
