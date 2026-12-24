import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webRoot = path.join(root, 'app/src/main/assets/www');

await rm(webRoot, { recursive: true, force: true });
await mkdir(webRoot, { recursive: true });

for (const directory of ['css', 'config', 'data', 'engine', 'ui']) {
  await cp(path.join(root, directory), path.join(webRoot, directory), { recursive: true });
}

for (const directory of ['biomes', 'deaths', 'enemies', 'hero', 'skilltree', 'skills', 'ui']) {
  await cp(path.join(root, 'assets', directory), path.join(webRoot, 'assets', directory), { recursive: true });
}

const html = await readFile(path.join(root, 'index.html'), 'utf8');
const moduleTag = '<script type="module" src="main.js"></script>';
if (!html.includes(moduleTag)) {
  throw new Error('Não foi possível encontrar a entrada JavaScript modular no index.html.');
}
await writeFile(
  path.join(webRoot, 'index.html'),
  html.replace(moduleTag, '<script src="game.js" defer></script>'),
);

await build({
  entryPoints: [path.join(root, 'main.js')],
  outfile: path.join(webRoot, 'game.js'),
  bundle: true,
  format: 'iife',
  target: 'chrome90',
  legalComments: 'none',
});
