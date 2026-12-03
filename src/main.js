import 'esp-web-tools/dist/web/install-button.js';
import './style.css';

const $ = (id) => document.getElementById(id);
let catalog, selectedProduct, selectedKit, selectedDemo, generation = 0;
const query = new URLSearchParams(location.search);
function text(tag, value, className) { const el=document.createElement(tag);el.textContent=value;if(className)el.className=className;return el; }
function safeUrl(path) { const url=new URL(path,location.href);if(url.origin!==location.origin)throw new Error('Installer files must be hosted on this site.');return url.href; }
function clearInstaller() {$('installer').replaceChildren();$('ready').checked=false;$('ready').disabled=true;}
function selectKit(kit) {
  selectedKit=kit;
  for(const b of $('kits').children)b.setAttribute('aria-pressed',String(b.dataset.id===kit.id));
  $('hero').src=safeUrl(kit.image);$('hero').alt=kit.name+' package contents';$('kitName').textContent=kit.name;
  $('demos').replaceChildren();
  for(const id of kit.demos) {
    const demo=selectedProduct.demos.find(d=>d.id===id);
    const b=document.createElement('button');b.className='demo';b.dataset.id=id;b.setAttribute('aria-pressed','false');
    b.append(text('strong',demo.name),text('span',demo.summary));b.addEventListener('click',()=>selectDemo(demo));$('demos').append(b);
  }
  const wanted=query.get('demo');selectDemo(selectedProduct.demos.find(d=>kit.demos.includes(d.id)&&d.id===wanted)||selectedProduct.demos.find(d=>d.id===kit.demos[0]));
}
async function selectDemo(demo) {
  const token=++generation;selectedDemo=demo;clearInstaller();
  for(const b of $('demos').children)b.setAttribute('aria-pressed',String(b.dataset.id===demo?.id));
  $('facts').replaceChildren();$('requirements').replaceChildren();
  if(!demo) {
    $('demoTitle').textContent='Start with the hardware';$('description').textContent='The 3-item kit has no screen or audio modules. Follow the hardware lesson before adding a display or voice demonstration.';
    $('integrity').textContent='No firmware is required for the first hardware lesson.';$('afterText').textContent='Follow the hardware manual to assemble and connect your kit.';$('lessonLink').href=selectedKit.lesson;return;
  }
  $('demoTitle').textContent=demo.name;$('description').textContent=demo.description;$('afterText').textContent=demo.after;$('lessonLink').href=demo.lesson;$('tutorialLink').href=demo.lesson;
  const ul=document.createElement('ul');for(const line of demo.requirements)ul.append(text('li',line));$('requirements').append(ul);
  if(demo.status!=='validated')$('requirements').append(text('p',demo.notice,'notice'));
  for(const [k,v] of [['Target',demo.chip],['Version',demo.version],['Image','Merged firmware · 0x0']]){$('facts').append(text('dt',k),text('dd',v));}
  $('integrity').textContent='Checking the selected firmware download…';$('integrity').className='checking';
  const state=new URLSearchParams({product:selectedProduct.id,kit:selectedKit.id,demo:demo.id});history.replaceState(null,'','?'+state);
  try {
    const manifestUrl=safeUrl(demo.manifest);const mr=await fetch(manifestUrl);if(!mr.ok)throw new Error('Firmware information could not be downloaded.');
    const manifest=await mr.json();const build=manifest.builds.find(b=>b.chipFamily===demo.chip);
    if(!build||build.parts.length!==1||build.parts[0].offset!==0)throw new Error('The firmware layout does not match this demonstration.');
    const binUrl=new URL(build.parts[0].path,manifestUrl);if(binUrl.origin!==location.origin)throw new Error('Firmware must come from this site.');
    const br=await fetch(binUrl);if(!br.ok)throw new Error('The firmware file could not be downloaded.');const bytes=await br.arrayBuffer();
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
    if(digest!==demo.sha256||bytes.byteLength!==demo.bytes)throw new Error('The download failed its integrity check. Reload the page and try again.');
    if(token!==generation)return;
    $('integrity').textContent='Firmware verified · '+(bytes.byteLength/1048576).toFixed(2)+' MB';$('integrity').className='verified';
    const element=document.createElement('esp-web-install-button');element.setAttribute('manifest',manifestUrl);
    const button=text('button','Connect and install','primary');button.slot='activate';button.disabled=true;button.id='connectButton';element.append(button);
    const unsupported=text('span','Web Serial is unavailable. Open this page in desktop Chrome or Edge.','notice');unsupported.slot='unsupported';element.append(unsupported);
    const notAllowed=text('span','Open the published HTTPS site to connect a device.','notice');notAllowed.slot='not-allowed';element.append(notAllowed);
    $('installer').append(element);$('ready').disabled=false;
    $('ready').onchange=()=>button.disabled=!$('ready').checked;
  } catch(err) {if(token!==generation)return;$('integrity').textContent=err.message;$('integrity').className='notice';}
}
function selectProduct(id) {
  selectedProduct=catalog.products.find(p=>p.id===id)||catalog.products[0];$('kits').replaceChildren();
  for(const kit of selectedProduct.kits){const b=text('button',kit.name,'kit');b.dataset.id=kit.id;b.setAttribute('aria-pressed','false');b.onclick=()=>selectKit(kit);$('kits').append(b);}
  selectKit(selectedProduct.kits.find(k=>k.id===query.get('kit'))||selectedProduct.kits[0]);
}
try {
  const r=await fetch('./catalog.json');if(!r.ok)throw new Error('The product list could not be loaded.');catalog=await r.json();
  for(const p of catalog.products){const option=text('option',p.name);option.value=p.id;$('product').append(option);}
  const id=query.get('product')||catalog.products[0].id;$('product').value=catalog.products.some(p=>p.id===id)?id:catalog.products[0].id;
  $('product').onchange=()=>selectProduct($('product').value);selectProduct($('product').value);
  $('compatibility').textContent=('serial' in navigator && window.isSecureContext)?'Ready for desktop Chrome / Edge · USB data connection':'Use desktop Chrome or Edge over HTTPS for USB installation.';
} catch(err){$('compatibility').textContent=err.message;$('compatibility').className='notice';}
