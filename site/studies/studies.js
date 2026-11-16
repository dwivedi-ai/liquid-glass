/** Material studies exercising the same public material/components API. */
import { createSurfaces } from '../../lib/surface.js';
import { createPlayer, createSegmented, createToggle, createDismissibleList } from '../../lib/components.js';
import { icon } from '../../lib/icons.js';
import { createExperiments } from './experiments.js';
const $ = selector => document.querySelector(selector);
const escape = text => String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function icons(root=document) { root.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon)); }
icons();
const surfaces = createSurfaces({ renderer:new URLSearchParams(location.search).get('renderer') || 'auto' });
let toastTimer;
function toast(text) { $('#toast').textContent=text;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,3000); }
const player=createPlayer($('#music-player'),{
  tracks:[
    {id:'blue-hour',title:'Blue Hour',artist:'Liquid Sessions',src:new URL('./assets/blue-hour.mp3', import.meta.url).href,art:new URL('./assets/cobalt-flow.png', import.meta.url).href},
    {id:'afterglow',title:'Afterglow',artist:'Liquid Sessions',src:new URL('./assets/afterglow.mp3', import.meta.url).href,art:new URL('./assets/crimson-canopy.png', import.meta.url).href},
  ],onError:()=>toast('Audio could not play. Try the play button again.'),
});
$('#music-shift').addEventListener('click',()=>$('.music-stage').classList.toggle('shifted'));

// The monochrome woven scene is original, deterministic procedural artwork.
const woven=$('#woven-backdrop');
function drawWeave() {
  const width=Math.round(woven.clientWidth),height=Math.round(woven.clientHeight);
  if(!width||!height)return;
  woven.width=width;woven.height=height;
  const ctx=woven.getContext('2d'),image=ctx.createImageData(width,height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const u=x/width,v=y/height;
    const field=Math.sin(u*9+Math.sin(v*5))*Math.cos(v*6-u*2);
    const light=.24+.25*(Math.sin(u*4.7-v*2.5)+1)/2;
    const warp=Math.sin(x*.72+Math.sin(y*.013)*3);
    const weft=Math.sin(y*.79+Math.sin(x*.011)*3);
    const cross=(warp*.5+.5)*(weft*.5+.5);
    const tone=Math.max(9,Math.min(110,12+field*15+light*100*cross+light*21));
    const i=(y*width+x)*4;image.data[i]=image.data[i+1]=image.data[i+2]=tone;image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
}
const weaveObserver=new ResizeObserver(drawWeave);weaveObserver.observe(woven);drawWeave();
$('#ask-form').addEventListener('submit',event=>{
  event.preventDefault();const text=$('#ask-input').value.trim();
  if(!text){$('#ask-input').focus();return;}
  $('#ask-answer').textContent=`“${text}” — captured locally. This study demonstrates the input and glass; no AI service is connected.`;$('#ask-answer').hidden=false;
});
$('#ask-close').addEventListener('click',()=>{$('#command-group').hidden=true;$('#ask-answer').hidden=true;$('#ask-reopen').hidden=false;surfaces.refresh();$('#ask-reopen').focus();});
$('#ask-reopen').addEventListener('click',()=>{$('#command-group').hidden=false;$('#ask-reopen').hidden=true;surfaces.refresh();$('#ask-input').focus();});
$('#ask-mic').addEventListener('click',()=>toast('Voice control preview. No microphone is recording.'));
$('#ask-attach').addEventListener('click',()=>$('#ask-file').click());
$('#ask-file').addEventListener('change',event=>{const file=event.target.files?.[0];if(file){$('#ask-answer').textContent=`${file.name} · attached locally, not uploaded.`;$('#ask-answer').hidden=false;}event.target.value='';});

const toggles=[
  createToggle($('#rotation-control'),{onChange:pressed=>$('#control-status').textContent=pressed?'Rotation locked':'Rotation unlocked'}),
  createToggle($('#bell-control'),{onChange:pressed=>$('#control-status').textContent=pressed?'Notifications muted':'Notifications unmuted'}),
];
let focusMode='Focus',mirror='Off',layout='Balanced';
const dialog=$('#study-dialog');
function showDialog(title,html) {$('#dialog-title').textContent=title;$('#dialog-content').innerHTML=html;icons($('#dialog-content'));if(!dialog.open)dialog.showModal();}
$('#dialog-close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
function choice(label,type,selected) {return `<button class="dialog-option" data-choice="${type}" data-label="${escape(label)}">${escape(label)}${selected?`<span class="liquid-icon">${icon('check')}</span>`:''}</button>`;}
$('#focus-control').addEventListener('click',()=>showDialog('Choose a focus',`<p>A local preview of a focused state.</p>${['Focus','Personal','Work','Sleep'].map(label=>choice(label,'focus',label===focusMode)).join('')}`));
$('#mirror-control').addEventListener('click',()=>showDialog('Screen mirroring',`<p>Choose a simulated display. No devices are connected.</p>${['Off','Studio Display','Living Room'].map(label=>choice(label,'mirror',label===mirror)).join('')}`));
$('#layout-control').addEventListener('click',()=>showDialog('Window layout',`<div class="layout-preview ${layout==='Balanced'?'balanced':''}"><span></span><span></span></div>${['Balanced','Focused'].map(label=>choice(label,'layout',label===layout)).join('')}`));
dialog.addEventListener('click',event=>{
  const button=event.target.closest('[data-choice]');if(!button)return;
  const label=button.dataset.label;
  if(button.dataset.choice==='focus'){focusMode=label;$('#focus-label').textContent=label;$('#control-status').textContent=label==='Focus'?'Focus is off':`${label} focus on`;$('#focus-control').setAttribute('aria-label',`Change focus mode, current: ${label}`);}
  if(button.dataset.choice==='mirror'){mirror=label;$('#mirror-control').setAttribute('aria-pressed',String(label!=='Off'));$('#control-status').textContent=label==='Off'?'Mirroring is off':`Preview: ${label}`;}
  if(button.dataset.choice==='layout'){layout=label;$('#control-status').textContent=`${label} layout selected`;}
  dialog.close();
});

const notices=[
  {id:'bitcoin',kind:'transactions',day:'today',action:'Swap',asset:'Bitcoin',symbol:'₿',account:'Wallet-01',amount:'+0.1023 BTC',to:'TB3wq8e…9sWZRzs',time:'12:33',unread:true,icon:'swap'},
  {id:'ethereum',kind:'transactions',day:'today',action:'Deposit',asset:'Ethereum',symbol:'Ξ',account:'TB1rw0r…6sQPLnz',amount:'+3.453 ETH',to:'Wallet-01',time:'12:23',unread:true,icon:'down'},
  {id:'tether',kind:'transactions',day:'yesterday',action:'Deposit',asset:'USDT',symbol:'₮',account:'TB1rw0r…6sQPLnz',amount:'+1,200.00 USDT',to:'Wallet-01',time:'20:15',icon:'down'},
  {id:'bnb',kind:'alerts',day:'yesterday',action:'Send',status:'canceled',asset:'Binance Coin',symbol:'◇',account:'TB1rw0r…6sQPLnz',amount:'−12.500 BNB',to:'Wallet-01',time:'20:02',icon:'up'},
];
let dismissed=new Set(),unreadOnly=false;
function noticeMarkup(n){return `<article class="liquid-notice" data-surface="notice" data-notice-id="${n.id}" data-kind="${n.kind}" data-day="${n.day}" ${n.status?'data-status="canceled"':''} aria-label="${n.action} ${n.asset}"><div class="liquid-notice-head"><span>${n.action}${n.status?'<span class="notice-status">Canceled</span>':''}</span><time>${n.time}</time>${n.unread?'<span class="liquid-unread-dot" aria-label="Unread"></span>':''}</div><div class="liquid-notice-body"><span class="liquid-token"><span class="transaction-direction">${icon(n.icon)}</span>${n.symbol}</span><div class="liquid-notice-name">${n.asset}<small>${n.account}</small></div><div class="liquid-notice-value">${n.amount}<small>To: &nbsp;${n.to}</small></div></div><button class="liquid-action liquid-notice-dismiss" data-dismiss aria-label="Dismiss ${n.asset} notification"><span class="liquid-icon">${icon('close')}</span></button></article>`;}
function updateVisible(){
  const category=filters.value;
  let visible=0,yesterday=false;
  $('#notice-list').querySelectorAll('[data-notice-id]').forEach(el=>{
    const n=notices.find(n=>n.id===el.dataset.noticeId);
    el.hidden=(category!=='all'&&n.kind!==category)||(unreadOnly&&!n.unread);
    if(!el.hidden){visible++;if(n.day==='yesterday')yesterday=true;}
  });
  $('.notice-yesterday').hidden=!yesterday;
  $('#notifications-empty').hidden=visible>0;
  $('#clear-notices').disabled=visible===0;
  surfaces.refresh();
}
function populate(){
  $('#notice-list').querySelectorAll('[data-surface]').forEach(el=>surfaces.unmount(el));
  let html='';let yesterday=false;
  notices.filter(n=>!dismissed.has(n.id)).forEach(n=>{if(n.day==='yesterday'&&!yesterday){html+='<div class="notice-yesterday">Yesterday</div>';yesterday=true;}html+=noticeMarkup(n);});
  if(!yesterday)html+='<div class="notice-yesterday" hidden>Yesterday</div>';
  $('#notice-list').innerHTML=html;surfaces.scan();updateVisible();
}
const filters=createSegmented($('#notification-filters'),{onChange:updateVisible});
const dismissals=createDismissibleList($('#notice-list'),{onDismiss:(id,element)=>{dismissed.add(id);surfaces.unmount(element);updateVisible();}});
populate();
$('#clear-notices').addEventListener('click',()=>{[...$('#notice-list').querySelectorAll('[data-notice-id]:not([hidden])')].forEach(el=>void dismissals.dismiss(el));});
function resetNotices(){dismissed.clear();unreadOnly=false;filters.select('all');populate();}
$('#restore-notices').addEventListener('click',resetNotices);$('#notifications-reset').addEventListener('click',resetNotices);
$('#notification-settings').addEventListener('click',()=>showDialog('Notifications',`<label class="dialog-toggle">Show unread only<input id="unread-only" type="checkbox" ${unreadOnly?'checked':''}></label><p>These are sample transactions. No wallet or account is connected.</p>`));
dialog.addEventListener('change',event=>{if(event.target.id==='unread-only'){unreadOnly=event.target.checked;updateVisible();}});

const experiments = createExperiments(surfaces);

const snippets={
  tinted:{title:'Tinted primary action',code:`<button class="liquid-tinted-action" data-surface="control"\n        data-surface-appearance="light">Send</button>\n\n// Tune tint separately from diffusion and shoulder displacement.\nsurfaces.mount(button).configure({ material: {\n  shoulder: 16, displacement: 8, blur: 1, tint: .36\n}});\n// App CSS supplies the green transmission and dark green label.`},
  composer:{title:'Light message composer',code:`<form class="liquid-composer" data-surface="composer"\n      data-surface-appearance="light">\n  <textarea aria-label="Message" placeholder="Message ChatGPT"></textarea>\n  <div class="composer-actions">…</div>\n</form>\n\n// Text entry uses the native caret; no extra perimeter.\n// Inner actions use fills, not another backdrop filter.\n// Your app owns submission and attachment handling.`},
  editor:{title:'Photo adjustments',code:`// Keep media below the glass; never filter the shared parent.\nphoto.style.filter = 'grayscale(1) brightness(1.1)';\n\n// Native range input + the existing segmented controller.\ncreateSegmented(treatments, { onChange: updatePhoto });\n// Toolbar: class="liquid-editor" data-surface="ink"`},
  timer:{title:'Focus countdown',code:`import { createCountdown } from '@ankit/liquid-glass/components';\nconst timer = createCountdown(element, {\n  duration: 300,\n  onComplete() { announce('Session complete'); }\n});\n// Native buttons: data-countdown-toggle / data-countdown-reset\n// Timer output: data-countdown-output, role="timer"\n// Cleanup: timer.destroy();`},
  routes:{title:'Route preview',code:`// One material, with the map as ordinary SVG content underneath.\ncreateSegmented(modes, { onChange(mode) {\n  routePath.setAttribute('d', routes[mode].path);\n  duration.textContent = routes[mode].duration;\n}});\n// Card: class="liquid-route-card" data-surface="panel"\n// The application supplies the route data.`},
  player:{title:'Media player',code:`import { createSurfaces } from '@ankit/liquid-glass/surface';\nimport { createPlayer } from '@ankit/liquid-glass/components';\nimport '@ankit/liquid-glass/surface.css';\nimport '@ankit/liquid-glass/components.css';\n\nconst surfaces = createSurfaces();\nconst player = createPlayer(element, { tracks });\n\n// Markup: class="liquid-player" data-surface="media"\n// Native audio, range input and semantic buttons.\n// On teardown: player.destroy(); surfaces.destroy();`},
  command:{title:'Compact command bar',code:`<form class="liquid-command"\n      data-surface="ink" data-surface-appearance="dark">\n  <button type="button" aria-label="Add a file">+</button>\n  <input aria-label="Ask AI" placeholder="Ask AI">\n  <button type="submit">Ask</button>\n</form>\n\n// One lens around the group. Ordinary HTML inside it.\ncreateSurfaces().scan();`},
  controls:{title:'Round controls',code:`<button class="liquid-circle"\n        data-surface="lens" data-surface-appearance="dark"\n        aria-label="Rotation lock" aria-pressed="false">\n  <!-- SVG icon -->\n</button>\n\nimport { createToggle } from '@ankit/liquid-glass/components';\nconst control = createToggle(button, {\n  onChange(pressed) { /* your application state */ }\n});`},
  notifications:{title:'Notifications & selection',code:`import { createDismissibleList, createSegmented }\n  from '@ankit/liquid-glass/components';\n\nconst list = createDismissibleList(container, {\n  onDismiss(id, element) { surfaces.unmount(element); }\n});\nconst tabs = createSegmented(tabBar, { onChange: filter });\n\n// Notice: class="liquid-notice" data-surface="notice"\n// One flat indicator moves inside the shared tab-bar lens.`},
};
function showCode(key='player'){
  const snippet=snippets[key];showDialog(snippet.title,`<p>The studies use these same public library components. Full markup, configuration and credits are included with the package.</p><pre><code>${escape(snippet.code)}</code></pre><button class="dialog-copy" data-copy-snippet="${key}">Copy example</button><p><a href="${new URL('../../docs/research/reference-recreations.md', import.meta.url).href}" target="_blank" rel="noopener">Read the integration guide ↗</a></p>`);
}
document.querySelectorAll('[data-snippet]').forEach(button=>button.addEventListener('click',()=>showCode(button.dataset.snippet)));
$('#open-code').addEventListener('click',()=>showCode());
dialog.addEventListener('click',async event=>{const button=event.target.closest('[data-copy-snippet]');if(button){try{await navigator.clipboard.writeText(snippets[button.dataset.copySnippet].code);button.textContent='Copied';}catch{button.textContent='Select the code to copy';}}});
window.liquidStudies={surfaces,player,filters,dismissals,resetNotices,experiments};
window.addEventListener('pagehide',event=>{if(event.persisted)return;experiments.destroy();player.destroy();filters.destroy();dismissals.destroy();toggles.forEach(toggle=>toggle.destroy());weaveObserver.disconnect();surfaces.destroy();clearTimeout(toastTimer);});
