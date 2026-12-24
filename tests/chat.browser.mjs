/** End-to-end checks through a scratch Chrome CDP target, never a user profile.
 * Requires the static server at :4340 and scratch Chrome CDP at :9224. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
const origin = process.env.SITE_URL || 'http://localhost:4340';
const QA = process.env.QA_DIR || '/tmp/liquid-chat-qa';
const targets = await (await fetch(`http://localhost:${process.env.CDP_PORT || 9224}/json/list`)).json();
const ws = new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
let id=0, passed=0;
const pending=new Map(), errors=[];
ws.addEventListener('message',event=>{
  const m=JSON.parse(event.data);
  if(m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if(pending.has(m.id)){const [resolve,reject]=pending.get(m.id);pending.delete(m.id);m.error?reject(m.error):resolve(m.result);}
});
const call=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,[resolve,reject]);ws.send(JSON.stringify({id,method,params}));});
const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value;};
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const check=(value,name)=>{assert.ok(value,name);console.log(`✓ ${name}`);passed++;};
const click=async selector=>{
  const p=await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...p});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...p});
  await pause(100);
};
const key=async key=>{
  const codes={Enter:13,Escape:27,ArrowDown:40,ArrowUp:38,Tab:9};
  await call('Input.dispatchKeyEvent',{type:'keyDown',key,code:key,windowsVirtualKeyCode:codes[key]||0,...(key==='Enter'?{text:'\r'}:{})});
  await call('Input.dispatchKeyEvent',{type:'keyUp',key,code:key,windowsVirtualKeyCode:codes[key]||0});
  await pause(50);
};
const shot=async name=>{const s=await call('Page.captureScreenshot',{format:'png'});const b=Buffer.from(s.data,'base64');await writeFile(`${QA}/chat-${name}.png`,b);return PNG.sync.read(b);};
const navigate=async path=>{await call('Page.navigate',{url:origin+path});await pause(900);};
try {
  await mkdir(QA,{recursive:true});
  await call('Page.enable');await call('Runtime.enable');
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Emulation.setEmulatedMedia',{features:[]});
  await navigate('/site/chat/');
  await evaluate('localStorage.removeItem("liquid-chat-v1")');await navigate('/site/chat/');
  check(await evaluate('liquidChat.surfaces.renderer==="refractive"'),'enhanced material initializes');
  check(await evaluate('document.querySelector("#composer").dataset.surfaceDisplacement==="12.0"'),'composer uses explicit 12px peak displacement');
  check(await evaluate('document.querySelectorAll("h1").length===1 && document.documentElement.scrollWidth===innerWidth'),'desktop semantic heading and no overflow');
  await shot('desktop-light');
  await click('#appearance-button');
  check(await evaluate('!document.querySelector("#popover").hidden && !document.querySelector("#popover button").matches(":focus-visible")'),'pointer menu opens without a keyboard focus ring');
  await shot('appearance-menu');
  await click('[data-option="theme:dark"]');
  check(await evaluate('document.documentElement.dataset.theme==="dark"'),'dark appearance switches');
  await pause(250);await shot('desktop-dark');
  await click('#appearance-button');await click('[data-option="theme:light"]');
  await click('#appearance-button');await click('[data-option="wallpaper:paper"]');
  check(await evaluate('document.documentElement.dataset.wallpaper==="paper"'),'flat paper canvas is selectable');
  await shot('desktop-paper');
  await click('#appearance-button');await click('[data-option="wallpaper:pearl"]');
  await evaluate('document.querySelector("#model-button").focus()');await key('Enter');
  check(await evaluate('document.activeElement.dataset.option==="model:Auto"'),'keyboard opening moves focus into model choices');
  await key('ArrowDown');await key('Enter');
  check(await evaluate('liquidChat.state.model==="Quick"'),'keyboard selection changes response style');
  await click('[data-prompt]');
  check(await evaluate('document.querySelector("#prompt").value.length>0 && !document.querySelector("#send-button").hidden'),'suggestion fills editable composer');
  await click('#send-button');await pause(750);
  check(await evaluate('document.querySelectorAll(".message").length===2 && document.querySelector(".reply-heading small").textContent==="Sample reply"'),'send renders an explicitly labeled local reply');
  check(await evaluate('JSON.parse(localStorage.getItem("liquid-chat-v1")).chats.length===6'),'conversation persists locally');
  await click('[data-action="search"]');
  await evaluate('document.querySelector("#chat-search").value="sunset";document.querySelector("#chat-search").dispatchEvent(new Event("input"))');
  check(await evaluate('document.querySelectorAll("#search-results button").length===1'),'search matches conversation content');
  await evaluate('document.querySelector("#chat-search").value="no-such-chat-123";document.querySelector("#chat-search").dispatchEvent(new Event("input"))');
  check(await evaluate('document.querySelector("#search-results p").textContent.includes("No conversations")'),'search empty state');
  await key('Escape');
  check(await evaluate('!document.querySelector("#search-dialog").open'),'Escape dismisses search even when its field contains text');
  await click('[data-chat="seed-0"]');await pause(350);await shot('conversation');
  const protection = () => evaluate(`(()=>{
    const style = getComputedStyle(document.querySelector('#composer'));
    return [parseFloat(style.getPropertyValue('--surface-tint')),parseFloat(style.getPropertyValue('--surface-blur'))];
  })()`);
  await evaluate(`document.querySelector('#messages p').textContent='Scrolling text. '.repeat(350);
    window.feed=document.querySelector('#conversation-scroll');
    feed.scrollTo({top:feed.scrollHeight-320-feed.clientHeight,behavior:'instant'})`);
  await pause(750);
  const busy = await protection();
  await evaluate(`feed.scrollTo({top:feed.scrollHeight,behavior:'instant'})`);
  await pause(750);
  const clear = await protection();
  check(busy[0]>clear[0]+0.05 && busy[1]>clear[1]+1 && clear[1]===0.65,
    'composer increases tint and blur over messages and clears over the bottom margin');
  await click('#temporary-button');
  await evaluate('document.querySelector("#prompt").value="Temporary decision";document.querySelector("#prompt").dispatchEvent(new Event("input"))');
  await click('#send-button');await pause(650);
  check(await evaluate('liquidChat.state.temporary && JSON.parse(localStorage.getItem("liquid-chat-v1")).chats.length===6'),'temporary conversation is not persisted');
  await click('[data-action="new"]');
  await evaluate('const dt=new DataTransfer();dt.items.add(new File(["hello"],"example.txt",{type:"text/plain"}));document.querySelector("#file-input").files=dt.files;document.querySelector("#file-input").dispatchEvent(new Event("change"))');
  check(await evaluate('!document.querySelector("#attachment-list").hidden'),'file metadata appears in composer');
  await click('[data-remove-file]');
  check(await evaluate('document.querySelector("#attachment-list").hidden'),'attachment can be removed');
  await click('[data-action="library"]');
  check(await evaluate('document.querySelector("#library-dialog").open && document.querySelector(".library-file").textContent.includes("example.txt")'),'session library shows local attachment metadata');
  await key('Escape');await click('#voice-button');
  check(await evaluate('document.querySelector("#voice-dialog").open && document.querySelector("#voice-dialog p").textContent.includes("No microphone")'),'voice preview is explicitly non-recording');
  await key('Escape');
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});await pause(450);
  check(await evaluate('document.documentElement.scrollWidth===innerWidth && document.querySelector("#sidebar").inert'),'mobile layout has no horizontal overflow and hidden sidebar is inert');
  await shot('mobile-light');
  await click('.sidebar-open');
  check(await evaluate('document.querySelector("#main").inert && !document.querySelector("#sidebar").inert'),'mobile drawer makes background inert');
  await shot('mobile-sidebar');
  await key('Escape');
  check(await evaluate('!document.querySelector("#main").inert && document.activeElement.classList.contains("sidebar-open")'),'Escape closes drawer and restores focus');
  await click('#appearance-button');await click('[data-option="theme:dark"]');await pause(200);await shot('mobile-dark');
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-reduced-transparency',value:'reduce'}]});
  check(await evaluate('getComputedStyle(document.querySelector(".surface-warp")).backdropFilter==="none" && getComputedStyle(document.querySelector(".sidebar")).transitionDuration==="0s"'),'reduced transparency and motion remove filtering and motion');
  await call('Emulation.setEmulatedMedia',{features:[]});
  await navigate('/site/chat/?renderer=css');
  check(await evaluate('liquidChat.surfaces.renderer==="css" && document.querySelectorAll("[data-surface-ready]").length===0'),'CSS fallback initializes without SVG displacement');
  await shot('mobile-fallback');
  await call('Emulation.setDeviceMetricsOverride',{width:800,height:500,deviceScaleFactor:1,mobile:false});
  await navigate('/tests/fixtures/surface.html');
  const warped=await shot('optics-refractive');
  await evaluate('document.querySelector(".surface-warp").style.backdropFilter="none"');await pause(100);
  const plain=await shot('optics-undisplaced');
  let changed=0, total=0, centerDiff=0, centerN=0;
  for(let y=101;y<108;y++)for(let x=170;x<550;x++){
    const i=(y*warped.width+x)*4;
    const d=Math.abs(warped.data[i]-plain.data[i])+Math.abs(warped.data[i+1]-plain.data[i+1])+Math.abs(warped.data[i+2]-plain.data[i+2]);
    changed+=d>15?1:0;total++;
  }
  for(let y=135;y<150;y++)for(let x=180;x<500;x++){
    const i=(y*warped.width+x)*4;
    centerDiff+=Math.abs(warped.data[i]-plain.data[i])+Math.abs(warped.data[i+1]-plain.data[i+1])+Math.abs(warped.data[i+2]-plain.data[i+2]);centerN+=3;
  }
  console.log(`Optical evidence: ${Math.round(changed/total*100)}% shoulder pixels change; interior mean channel delta ${(centerDiff/centerN).toFixed(2)}.`);
  check(changed/total>.12,'live DOM shoulder actually refracts, measured against displacement disabled');
  check(centerDiff/centerN<3,'flat interior stays optically neutral');
  check(errors.length===0,`no browser runtime exceptions (${errors.join('; ')})`);
  console.log(`\n${passed} chat and material checks passed. Screenshots: ${QA}`);
} finally { ws.close(); }
