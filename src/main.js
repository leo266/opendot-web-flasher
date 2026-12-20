import {ESPLoader,Transport} from 'esptool-js';
import {md5} from '@noble/hashes/legacy.js';
import {bytesToHex} from '@noble/hashes/utils.js';
import {SerialSession} from './serial-session.js';
import {firmwareChoices,releasesFor,initialSelection} from './selection.js';
import './style.css';

const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
let catalog,product,kit,demo,verifiedImage,generation=0,busy=false;
const supported=!!navigator.serial&&window.isSecureContext;
const make=(tag,content)=>{const e=document.createElement(tag);e.textContent=content;return e;};
function appendLog(id,message){const e=$(id);e.textContent=(e.textContent+String(message).replace(/\x1b\[[0-9;]*m/g,'').replace(/(?:MAC|mac address)\s*:\s*(?:[a-f\d]{2}:){5}[a-f\d]{2}/gi,'MAC: [device identifier omitted]')).slice(-60000);e.scrollTop=e.scrollHeight;}
function log(s){appendLog('consoleLog',s+'\n');}
function status(message,type=''){$('actionStatus').textContent=message;$('actionStatus').className='action-status '+type;}
function showConsole(open=true){$('consolePanel').hidden=!open;$('consoleButton').textContent=open?'›_ Close Console':'›_ Open Console';$('consoleButton').setAttribute('aria-expanded',String(open));}
function progress(value,label){$('progressArea').hidden=false;$('progressBar').value=value;$('progressValue').textContent=value+'%';$('progressLabel').textContent=label;}
const session=new SerialSession({serial:navigator.serial,makeTransport:port=>new Transport(port,false),makeLoader:opts=>new ESPLoader(opts),md5:data=>bytesToHex(md5(data)),log,progress,onLost:()=>{status('Device disconnected. Check the cable, then reconnect.','error');updateControls();}});
function updateControls(){
  const connected=session.connected;
  $('connectButton').textContent=connected?'↔ Disconnect':'↔ Connect';$('connectButton').disabled=busy||!supported;
  $('flashButton').disabled=busy||!connected||!verifiedImage;
  $('deviceButton').disabled=busy||!catalog;
  $('firmwareSelect').disabled=busy||!kit||!kit.demos.length;
  $('versionSelect').disabled=busy||!demo;
  $('flashBaud').disabled=busy;$('eraseFlash').disabled=busy;
  $('monitorButton').disabled=busy||!connected;
  $('monitorButton').title='Application UART output is available at 115200 baud.';
  $('connectionStatus').textContent=busy?'Working…':connected?'Serial connected':'Not connected';$('connectionStatus').className='connection-status'+(connected?' connected':'');
}
function safeUrl(value,base=location.href){const u=new URL(value,base);if(u.origin!==location.origin)throw Error('Firmware must be hosted on this site.');return u.href;}
function fillOptions(select,items,placeholder){select.replaceChildren(new Option(placeholder,''));for(const [value,label]of items)select.add(new Option(label,value));}
function requirementList(target){target.replaceChildren();if(!demo)return;const ul=document.createElement('ul');for(const line of demo.requirements)ul.append(make('li',line));target.append(ul);if(demo.notice){const p=make('p',demo.notice);p.className='notice';target.append(p);}}
function updateUrl(){if(!kit)return;const q=new URLSearchParams({product:product.id,kit:kit.id});if(demo)q.set('demo',demo.id);history.replaceState(null,'','?'+q);}
async function selectDemo(next){
  const token=++generation;demo=next;verifiedImage=null;$('selectionDetails').hidden=false;$('afterPanel').hidden=!demo;$('notesButton').disabled=!demo;
  $('progressArea').hidden=true;$('progressBar').value=0;$('progressValue').textContent='0%';$('progressLabel').textContent='';
  status(session.connected?'Serial connected. Verify the selected firmware before flashing.':'Use the CH343 USB-C port and a USB data cable.');
  $('versionStep').classList.toggle('active',!!demo);$('demoTitle').textContent=demo?.name||(kit.demos.length?'Choose firmware':'Start with the hardware');
  $('description').textContent=demo?.description||(kit.demos.length?'Choose the firmware and version for your intended lesson.':'The 3-item kit has no display or audio modules. Follow its hardware tutorial before adding a demonstration.');
  $('lessonLink').href=kit.lesson||demo?.lesson;
  $('sourceLink').hidden=!demo?.source;$('sourceLink').href=demo?.source||'https://esp32-s3-all-in-one-shield.readthedocs.io/en/latest/firmware-downloads.html';
  $('installGuideLink').href=kit.installation||'guide.html';$('supportGuideLink').href=kit.installation||'guide.html';
  if(kit.factoryFirmware&&demo?.id===kit.defaultDemo)$('description').textContent+=' Factory firmware is preinstalled. Start with the tutorial function tests; use this installer for recovery or updates.';
  $('afterText').textContent=demo?.after||'';requirementList($('requirements'));updateUrl();
  if(!demo){$('integrity').textContent=kit.demos.length?'Select a firmware above.':'No firmware is required for the first hardware lesson.';$('integrity').className='';updateControls();return;}
  $('integrity').textContent='Checking firmware download…';$('integrity').className='';updateControls();
  try{
    const manifestUrl=safeUrl(demo.manifest),r=await fetch(manifestUrl,{cache:'no-store'});if(!r.ok)throw Error('Firmware manifest download failed.');
    const manifest=await r.json(),build=manifest.builds.find(b=>b.chipFamily===demo.chip);
    if(!build||build.parts.length!==1||build.parts[0].offset!==0)throw Error('Invalid merged firmware layout.');
    const response=await fetch(safeUrl(build.parts[0].path,manifestUrl),{cache:'no-store'});if(!response.ok)throw Error('Firmware download failed.');
    const bytes=new Uint8Array(await response.arrayBuffer()),hash=bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));
    if(hash!==demo.sha256||bytes.length!==demo.bytes)throw Error('Firmware integrity check failed. Reload the page and try again.');
    if(token!==generation)return;
    verifiedImage={bytes,offset:0,chip:demo.chip,flashSize:demo.flashSize||'16MB'};$('integrity').textContent='Firmware verified · '+demo.chip+' · '+(bytes.length/1048576).toFixed(2)+' MB · '+demo.version;$('integrity').className='verified';
  }catch(error){if(token!==generation)return;$('integrity').textContent=error.message;$('integrity').className='error';}
  updateControls();
}
function selectFirmware(id,wanted){
  const releases=releasesFor(product,kit,id);fillOptions($('versionSelect'),releases.map(d=>[d.id,d.version]),'Select version');
  const release=releases.find(d=>d.id===wanted)||releases[0]||null;$('versionSelect').value=release?.id||'';selectDemo(release);
}
function selectKit(p,k,wanted){
  product=p;kit=k;$('deviceButton').replaceChildren(make('span',k.name),make('span','⌄'));$('deviceButton').title=p.name+' — '+k.name;
  const choices=firmwareChoices(p,k);fillOptions($('firmwareSelect'),choices.map(d=>[d.id,d.name]),'Select firmware');
  const wantedDemo=p.demos.find(d=>d.id===(wanted||k.defaultDemo)&&k.demos.includes(d.id));const id=wantedDemo?(wantedDemo.firmware||wantedDemo.id):choices[0]?.id||'';
  $('firmwareSelect').value=id;$('firmwareStep').classList.toggle('active',choices.length>0);selectFirmware(id,wantedDemo?.id);
  for(const b of $('deviceList').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.product===p.id&&b.dataset.kit===k.id));
}
function renderDevices(){
  for(const p of catalog.products){$('deviceList').append(Object.assign(make('p',p.name),{className:'device-group-title'}));const grid=document.createElement('div');grid.className='device-grid';
  for(const k of p.kits){const b=document.createElement('button');b.className='device-card';b.dataset.product=p.id;b.dataset.kit=k.id;b.setAttribute('aria-pressed','false');const img=new Image();img.src=safeUrl(k.image);img.alt=k.name+' package contents';const hint=k.id==='kit11'?'5 projects / Project 5 preinstalled':k.demos.length?'Camera / voice / hardware lessons':'Hardware starter kit';b.append(img,make('strong',k.name),make('small',hint));b.onclick=()=>{selectKit(p,k);$('deviceDialog').close();};grid.append(b);}
    $('deviceList').append(grid);
  }
}
async function runOperation(fn){busy=true;updateControls();try{await fn();}catch(error){status(error.name==='NotFoundError'?'Port selection cancelled.':error.message,'error');log(error.message);}finally{busy=false;updateControls();}}
$('connectButton').onclick=()=>runOperation(async()=>{if(session.connected){await session.disconnect();status('Device disconnected.');}else{await session.connect();status('Serial connected. Select the matching firmware and version, then click Flash.');}});
$('flashButton').onclick=()=>{
  if(!verifiedImage||!session.connected)return;
  $('confirmSelection').textContent=kit.name+' · '+demo.name+' · '+demo.version;$('eraseNotice').textContent=$('eraseFlash').checked?'Erase Flash is ON: the entire flash, including saved Wi-Fi and settings, will be erased.':'Erase Flash is OFF: only sectors covered by the merged firmware are overwritten.';
  requirementList($('confirmRequirements'));$('ready').checked=false;$('installButton').disabled=true;$('confirmDialog').showModal();
};
$('ready').onchange=()=>$('installButton').disabled=!$('ready').checked;
$('installButton').onclick=()=>{const image=verifiedImage,eraseAll=$('eraseFlash').checked,baud=Number($('flashBaud').value);$('confirmDialog').close();showConsole();progress(0,'Preparing…');status('Installing. Keep the USB cable connected.');runOperation(async()=>{
  const result=await session.flash({...image,baud,eraseAll});
  status(result.reset?'Flashing complete! Write verified. Device reset; follow the tutorial.':'Firmware write verified. Press RESET with BOOT released, then follow the tutorial.','success');
}).then(()=>{if($('actionStatus').classList.contains('error'))$('progressLabel').textContent='Installation failed — check Console';});};
$('deviceButton').onclick=()=>$('deviceDialog').showModal();
$('firmwareSelect').onchange=()=>selectFirmware($('firmwareSelect').value);
$('versionSelect').onchange=()=>selectDemo(product.demos.find(d=>d.id===$('versionSelect').value&&kit.demos.includes(d.id))||null);
$('consoleButton').onclick=()=>showConsole($('consolePanel').hidden);
$('clearLog').onclick=()=>$('consoleLog').textContent='';
$('notesButton').onclick=()=>$('notesDialog').showModal();
$('supportButton').onclick=()=>$('supportDialog').showModal();
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>$(b.dataset.close).close();
for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',event=>{if(event.target===d){const r=d.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)d.close();}});
async function startMonitor(){$('monitorBaud').disabled=true;try{await session.monitor(Number($('monitorBaud').value),s=>appendLog('monitorLog',s));if(!$('monitorDialog').open)await session.stopMonitor();}catch(error){status(error.message,'error');$('monitorDialog').close();}finally{$('monitorBaud').disabled=false;}}
$('monitorButton').onclick=async()=>{$('monitorDialog').showModal();await startMonitor();};
$('monitorBaud').onchange=startMonitor;
$('closeMonitor').onclick=()=>$('monitorDialog').close();
$('monitorDialog').addEventListener('close',()=>{session.stopMonitor().catch(error=>log(error.message));});
$('clearMonitor').onclick=()=>$('monitorLog').textContent='';
$('serialForm').onsubmit=async event=>{event.preventDefault();try{await session.send($('serialInput').value);$('serialInput').value='';}catch(error){status(error.message,'error');}};
function theme(value){document.documentElement.dataset.theme=value;$('themeButton').textContent=value==='dark'?'☀':'☾';try{localStorage.setItem('opendot-theme',value);}catch{}}
try{theme(localStorage.getItem('opendot-theme')||'light');}catch{theme('light');}
$('themeButton').onclick=()=>theme(document.documentElement.dataset.theme==='dark'?'light':'dark');
$('compatibility').textContent=supported?'Desktop Chrome / Edge · Web Serial ready':'Open the HTTPS site in desktop Chrome or Edge to connect a device.';
try{const r=await fetch('./catalog.json',{cache:'no-store'});if(!r.ok)throw Error('Product catalog could not be downloaded.');catalog=await r.json();renderDevices();const initial=initialSelection(catalog,query);if(initial)selectKit(initial.product,initial.kit,initial.demo?.id);updateControls();}
catch(error){status(error.message,'error');}
