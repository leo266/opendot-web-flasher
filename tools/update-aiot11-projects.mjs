import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const root = path.resolve('public');
const repository = path.resolve('..');
const buildRoot = path.join(repository, 'rtd-four-kits', 'firmware-projects', 'aiot11');
const catalogPath = path.join(root, 'catalog.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const product = catalog.products.find(item => item.id === 's3-shield');
const kit = product.kits.find(item => item.id === 'kit11');
const factoryPath = path.join(root, 'firmware', 'opendot-aiot11-rgb.bin');
const projectNames = [
  'Project 1 — RGB strip only',
  'Project 2 — Servo only',
  'Project 3 — Camera conversation + servo',
  'Project 4 — Ultrasonic sensor only',
  'Project 5 — Integrated factory firmware',
];
const summaries = [
  'Eight-pixel RGB strip controls through XiaoZhi MCP.',
  'Servo movement controls through XiaoZhi MCP.',
  'GC0308 still-image conversation with servo MCP control.',
  'Ultrasonic distance measurement through XiaoZhi MCP.',
  'Factory application with RGB, servo, DHT11, camera, voice and MCP.',
];
const requirements = [
  ['Connect only the RGB strip: DIN48, 3V3 and GND.', 'Leave servo, DHT11 and ultrasonic sensor disconnected.', 'Keep LCD/audio fitted; remove the TF card; use CH343 USB-C.'],
  ['Connect only the servo: signal14, 3V3 and GND.', 'Leave RGB strip, DHT11 and ultrasonic sensor disconnected.', 'Keep LCD/audio fitted; remove the TF card; use CH343 USB-C.'],
  ['Connect only the servo: signal14, 3V3 and GND. GC0308 is fitted on the camera board.', 'Leave RGB strip, DHT11 and ultrasonic sensor disconnected.', 'Keep LCD/audio fitted; remove the TF card; use CH343 USB-C.'],
  ['Connect only the supplied ultrasonic sensor: TRIG48, ECHO46, 3V3 and GND.', 'The supplied sensor supports 3.3–5 V; direct ECHO is used at 3.3 V.', 'Leave RGB strip, servo and DHT11 disconnected; keep LCD/audio fitted.'],
  ['Factory wiring: RGB DIN48, servo signal14 and DHT11 DATA3; all use 3V3 and GND.', 'GC0308 camera, LCD, microphone and speaker remain fitted.', 'Remove the TF card and use CH343 USB-C.'],
];
const versions = [];
const newDemos = [];
const sha256 = data => createHash('sha256').update(data).digest('hex');

for (let index = 0; index < 5; index++) {
  const number = index + 1;
  const id = `aiot11-project${number}`;
  const fileName = `opendot-aiot11-project${number}.bin`;
  const source = number === 5
    ? factoryPath
    : path.join(buildRoot, 'firmware', `project${number}`, fileName);
  const destination = path.join(root, 'firmware', fileName);
  fs.copyFileSync(source, destination);
  const bytes = fs.readFileSync(destination);
  const version = bytes.subarray(0x20000 + 48, 0x20000 + 80).toString('utf8').split('\0')[0];
  const digest = sha256(bytes);
  const manifestName = `aiot11-project${number}.json`;
  const manifest = {
    name: projectNames[index],
    version,
    new_install_prompt_erase: true,
    new_install_improv_wait_time: 0,
    builds: [{chipFamily: 'ESP32-S3', parts: [{path: `../firmware/${fileName}`, offset: 0}]}],
  };
  fs.writeFileSync(path.join(root, 'manifests', manifestName), `${JSON.stringify(manifest, null, 2)}\n`);

  const demo = {
    id,
    name: projectNames[index],
    summary: summaries[index],
    description: summaries[index],
    version,
    chip: 'ESP32-S3',
    manifest: `manifests/${manifestName}`,
    sha256: digest,
    bytes: bytes.length,
    requirements: requirements[index],
    after: number === 5
      ? 'Project 5 is installed at the factory. Configure Wi-Fi or binding only if needed, then start the illustrated tests. Use BOOT for listening.'
      : 'Open the matching Step 3 test to complete Wi-Fi/account setup, then ask XiaoZhi to run the project MCP action.',
    lesson: `https://esp32-s3-all-in-one-shield.readthedocs.io/en/latest/kits/kit11/functions.html#kit11-project${number}`,
    status: number === 5 ? 'hardware-tested' : 'build-verified',
    notice: number === 5
      ? 'This is the integrated factory application. It was previously exercised with the supplied RGB, servo and DHT11 hardware; it does not include ultrasonic control.'
      : 'Build-verified focused configuration. A project-specific device write and visible hardware result are not claimed. Project 5 is the preinstalled integrated application.',
  };
  newDemos.push(demo);
  versions.push({id, version, file: fileName, bytes: bytes.length, sha256: digest});
}

kit.demos = newDemos.map(demo => demo.id);
kit.defaultDemo = 'aiot11-project5';
kit.factoryFirmware = true;
product.demos = product.demos.filter(demo => !['aiot11-rgb', 'aiot11-ultrasonic'].includes(demo.id));
const beforeCamera = product.demos.findIndex(demo => demo.id === 'camera-preview');
product.demos.splice(beforeCamera + 1, 0, ...newDemos);
fs.writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
console.log(JSON.stringify(versions, null, 2));
