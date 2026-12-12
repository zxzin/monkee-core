import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { createLid, expressions } from './src/eyes.ts';
const require = createRequire(import.meta.url);
const { build } = require('esbuild');
const values = Object.fromEntries(
  expressions
    .filter((x) => x !== 'auto')
    .map((name) => [name, [-1, 1].map((side) => createLid(side)(name, 0, 0, false, true))]),
);
const text = (name) => readFile(name, 'utf8');
const notice = (await text('LICENSE')).trim();
await mkdir('dist', { recursive: true });
await copyFile('src/monkee.d.ts', 'dist/monkee.d.ts');
await build({
  entryPoints: ['src/character.ts'],
  bundle: true,
  format: 'iife',
  banner: { js: `/*! Monkee Core · https://github.com/zxzin/monkee-core\n${notice}\n*/` },
  minify: true,
  target: 'es2022',
  outfile: 'dist/monkee.js',
});
const [runtime, css, js, shell] = await Promise.all(
  ['dist/monkee.js', 'studio.css', 'studio.js', 'studio.html'].map(text),
);
if (/<\/script/i.test(runtime + js)) throw new Error('Invalid script delimiter');
const page = shell
  .replace('/*RUNTIME*/', () => runtime)
  .replace('/*STYLE*/', () => css)
  .replace('/*STUDIO*/', () => js.replace(/\/\*EYES\*\/\s*\{\}/, () => JSON.stringify(values)));
await writeFile('index.html', page);
console.log('Runtime', Buffer.byteLength(runtime), 'bytes. Studio', Buffer.byteLength(page), 'bytes.');
