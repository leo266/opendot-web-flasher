import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const root=path.resolve('public');
const catalog=JSON.parse(fs.readFileSync(path.join(root,'catalog.json'),'utf8'));
let count=0;
const ids=new Set();
for(const product of catalog.products){
  if(ids.has(product.id))throw Error('Duplicate product id');ids.add(product.id);
  const demos=new Map(product.demos.map(d=>[d.id,d]));
  if(demos.size!==product.demos.length)throw Error('Duplicate demo id');
  for(const kit of product.kits){for(const id of kit.demos)if(!demos.has(id))throw Error('Unknown demo '+id);if(!fs.existsSync(path.join(root,kit.image)))throw Error('Missing kit image');}
  for(const demo of product.demos){
    const manifestFile=path.resolve(root,demo.manifest);if(!manifestFile.startsWith(root+path.sep))throw Error('Unsafe manifest path');
    const manifest=JSON.parse(fs.readFileSync(manifestFile,'utf8'));const build=manifest.builds.find(b=>b.chipFamily===demo.chip);
    if(manifest.version!==demo.version)throw Error('Manifest version mismatch: '+demo.id);
    if(!demo.source?.startsWith('https://github.com/leo266/esp32-s3-all-in-one-shield/releases/download/'))throw Error('Missing complete source archive: '+demo.id);
    if(!build||build.parts.length!==1||build.parts[0].offset!==0)throw Error('Bad merged image layout');
    const file=path.resolve(path.dirname(manifestFile),build.parts[0].path);if(!file.startsWith(root+path.sep))throw Error('Unsafe firmware path');
    const data=fs.readFileSync(file);if(data.length!==demo.bytes||createHash('sha256').update(data).digest('hex')!==demo.sha256)throw Error('Firmware mismatch');
    if(!demo.lesson.startsWith('https://'))throw Error('Missing HTTPS lesson');count++;
  }
}
console.log(`Validated ${catalog.products.length} products and ${count} firmware manifests, layouts and SHA-256 hashes.`);
