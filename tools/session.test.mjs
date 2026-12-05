import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {md5} from '@noble/hashes/legacy.js';
import {bytesToHex} from '@noble/hashes/utils.js';
import {SerialSession} from '../src/serial-session.js';
import {firmwareChoices,releasesFor,initialSelection} from '../src/selection.js';

const catalog=JSON.parse(fs.readFileSync('public/catalog.json'));
test('starter kit only offers its screen-free AP camera and rejects an incompatible deep link',()=>{
  const s=initialSelection(catalog,new URLSearchParams('product=s3-shield&kit=kit3&demo=aiot11'));
  assert.equal(s.demo,null);assert.deepEqual(firmwareChoices(s.product,s.kit),[{id:'ap-camera',name:'Wi-Fi AP Camera'}]);
  assert.equal(initialSelection(catalog,new URLSearchParams('kit=kit3&demo=ap-camera')).demo.id,'ap-camera');
  assert.ok(!s.kit.demos.includes('camera-preview')&&!s.kit.demos.includes('voice-vision'));
  assert.equal(initialSelection(catalog,new URLSearchParams('kit=missing')),null);
});
test('version grouping only exposes releases included by the chosen kit',()=>{
  const p={demos:[{id:'old',firmware:'camera',name:'Camera',version:'1'},{id:'new',firmware:'camera',name:'Camera',version:'2'},{id:'other',name:'Other'}]};
  const k={demos:['old','new']};assert.deepEqual(firmwareChoices(p,k),[{id:'camera',name:'Camera'}]);
  assert.deepEqual(releasesFor(p,k,'camera').map(d=>d.version),['1','2']);assert.deepEqual(releasesFor(p,{demos:['old']},'camera').map(d=>d.version),['1']);
});
function fixture({chip='ESP32-S3',size='16MB',writeError,resetError,writeGate}={}){
  const events=[],logs=[],progress=[];
  const port={readable:null,async open(){events.push('open');this.readable=new ReadableStream();},async close(){events.push('close');assert.ok(!this.readable?.locked,'serial stream must be unlocked');this.readable=null;},async setSignals(){events.push('signals');}};
  const loader={chip:{CHIP_NAME:chip},async main(){events.push('detect');},async detectFlashSize(){events.push('size');return size;},async writeFlash(options){events.push('write');assert.equal(options.flashMode,'keep');assert.equal(options.flashFreq,'keep');assert.equal(options.flashSize,'keep');assert.equal(options.fileArray[0].address,0);assert.equal(options.calculateMD5Hash(new TextEncoder().encode('abc')),'900150983cd24fb0d6963f7d28e17f72');options.reportProgress(0,3,3);if(writeGate)await writeGate;if(writeError)throw Error(writeError);},async after(){events.push('reset');if(resetError)throw Error(resetError);}};
  const session=new SerialSession({serial:{async requestPort(){return port;}},makeTransport:()=>({async disconnect(){events.push('cleanup');if(port.readable)await port.close();}}),makeLoader:()=>loader,md5:data=>bytesToHex(md5(data)),log:s=>logs.push(s),progress:(v,s)=>progress.push([v,s])});
  return{session,events,logs,progress};
}
const image={bytes:new Uint8Array([0xe9,0,1,2]),offset:0,chip:'ESP32-S3',baud:460800,eraseAll:true};
test('wrong chip never erases/writes and releases the port for recovery',async()=>{
  const f=fixture({chip:'ESP32-C3'});await f.session.connect();await assert.rejects(f.session.flash(image),/requires ESP32-S3/);assert.ok(!f.events.includes('write'));assert.ok(!f.events.includes('size'));assert.ok(f.events.includes('cleanup'));assert.equal(f.session.busy,false);assert.equal(f.session.connected,true);
});
test('wrong flash capacity is rejected before writing',async()=>{const f=fixture({size:'8MB'});await f.session.connect();await assert.rejects(f.session.flash(image),/requires 16MB/);assert.ok(!f.events.includes('write'));});
test('verification failure cannot produce 100 percent or a success reset',async()=>{
  const f=fixture({writeError:'MD5 mismatch'});await f.session.connect();await assert.rejects(f.session.flash(image),/MD5 mismatch/);assert.ok(!f.events.includes('reset'));assert.ok(!f.progress.some(([v])=>v===100));assert.ok(f.events.includes('cleanup'));assert.equal(f.session.busy,false);
});
test('successful write verifies bytes before final reset and recovery',async()=>{
  const f=fixture();await f.session.connect();assert.deepEqual(await f.session.flash(image),{verified:true,reset:true,restored:true});assert.ok(f.events.indexOf('write')<f.events.indexOf('reset'));assert.ok(f.progress.some(([v])=>v===100));
});
test('reset failure preserves verified status and requests manual reset',async()=>{const f=fixture({resetError:'reset failed'});await f.session.connect();const r=await f.session.flash(image);assert.equal(r.verified,true);assert.equal(r.reset,false);assert.ok(f.logs.some(s=>s.includes('Press RESET')));});
test('an idle serial monitor can be cancelled without holding its reader lock',async()=>{const f=fixture();await f.session.connect();await f.session.monitor(115200,()=>{});assert.equal(f.session.port.readable.locked,true);await f.session.stopMonitor();assert.equal(f.session.port.readable.locked,false);await f.session.flash(image);});
test('concurrent flashing, disconnect and serial writes are blocked',async()=>{
  let release;const gate=new Promise(r=>release=r),f=fixture({writeGate:gate});await f.session.connect();const first=f.session.flash(image);
  await assert.rejects(f.session.flash(image),/idle device/);await assert.rejects(f.session.disconnect(),/flashing to finish/);await assert.rejects(f.session.send('hello'),/idle device/);release();await first;
});
test('bad image offset is rejected without closing the connected port',async()=>{const f=fixture();await f.session.connect();await assert.rejects(f.session.flash({...image,offset:4096}),/offset 0/);assert.ok(!f.events.includes('close'));});
