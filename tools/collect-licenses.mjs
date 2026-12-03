import fs from 'node:fs';
import path from 'node:path';

// Keep license texts for the runtime dependencies distributed in the JS bundle.
const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8'));
const sections = ['Third-party notices for opendot Web Flasher\nGenerated from the locked runtime dependency tree.\n'];
for (const [relative, info] of Object.entries(lock.packages)) {
  if (!relative || info.dev || !relative.startsWith('node_modules/')) continue;
  const meta = JSON.parse(fs.readFileSync(path.join(relative, 'package.json'), 'utf8'));
  const names = fs.readdirSync(relative).filter(n => /^(licen[cs]e|copying|notice)([._-].*)?$/i.test(n) && fs.statSync(path.join(relative, n)).isFile());
  sections.push(`\n${'='.repeat(72)}\n${meta.name} ${meta.version}\nLicense: ${meta.license || info.license || 'See text below'}\n`);
  if (!names.length && meta.name === '@lit-labs/ssr-dom-shim' && meta.license === 'BSD-3-Clause') {
    // This package ships an SPDX header, while the Lit distribution carries the text.
    const header = fs.readFileSync(path.join(relative, 'index.js'), 'utf8').match(/^\/\*\*[\s\S]*?\*\//)?.[0];
    if (!header) throw Error('Missing shim copyright header');
    sections.push(header + '\n' + fs.readFileSync('node_modules/lit/LICENSE', 'utf8'));
    continue;
  }
  if (!names.length) throw Error(`Missing local license text for ${meta.name}`);
  for (const name of names) sections.push(`\n--- ${name} ---\n${fs.readFileSync(path.join(relative, name), 'utf8')}\n`);
}
fs.mkdirSync('public/licenses', {recursive: true});
fs.writeFileSync('public/licenses/THIRD_PARTY.txt', sections.join('').trimEnd()+'\n');
console.log(`Collected license notices for ${sections.filter(x=>x.startsWith('\n===')).length} runtime packages.`);
