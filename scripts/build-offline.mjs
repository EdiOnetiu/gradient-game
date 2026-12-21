import { createHash } from 'node:crypto';
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

for (const font of ['dm-sans', 'space-grotesk']) {
  copyFileSync(`node_modules/@fontsource-variable/${font}/LICENSE`, `build/${font}-license.txt`);
}
const files = [
  'index.html',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
  ...readdirSync('build/assets')
    .sort()
    .map((file) => 'assets/' + file),
];
const worker = readFileSync('scripts/worker.js', 'utf8');
const hash = createHash('sha256').update(worker);
for (const file of files) hash.update(file).update(readFileSync('build/' + file));
const version = hash.digest('hex');
writeFileSync(
  'build/sw.js',
  `const version = '${version}';\nconst files = ${JSON.stringify(files)};\n${worker}`,
);
