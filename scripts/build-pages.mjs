import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';

const files = [
  'index.html',
  'labor-2d.html',
  'favicon.svg',
  'src/app.js',
  'src/audio.js',
  'src/input.js',
  'src/model.js',
  'src/render.js',
  'src/style.css',
  'src3d/app.js',
  'src3d/audio.js',
  'src3d/input.js',
  'src3d/math.js',
  'src3d/model.js',
  'src3d/render.js',
  'src3d/style.css',
  'src3d/world.js',
  'vendor/THREE-LICENSE.txt',
  'vendor/three.core.min.js',
  'vendor/three.module.min.js',
];
const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);

await rm(dist, { recursive: true, force: true });
for (const name of files) {
  const target = new URL(name, dist);
  await mkdir(new URL('.', target), { recursive: true });
  await copyFile(new URL(name, root), target);
}
await writeFile(new URL('.nojekyll', dist), '');
console.log(`GitHub Pages: ${files.length} Dateien in dist/.`);
