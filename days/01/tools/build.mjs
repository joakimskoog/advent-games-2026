import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';

const dev = process.argv[2] === 'dev';
const work = mkdtempSync(join(tmpdir(), 'lantern-eve-'));
const three = '0.180.0';
const read = path => readFileSync(path, 'utf8');
const node = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit' });

try {
  const archive = process.env.HIKE_THREE_TARBALL
    ? readFileSync(process.env.HIKE_THREE_TARBALL)
    : execFileSync('curl', ['-fsSL', '--max-time', '45', `https://registry.npmjs.org/three/-/three-${three}.tgz`],
      { maxBuffer: 16 * 1024 * 1024 });
  if (createHash('sha512').update(archive).digest('base64') !==
    'o+qycAMZrh+TsE01GqWUxUIKR1AL0S8pq7zDkYOQw8GqfX8b8VoCKYUoHbhiX5j+7hr8XsuHDVU6+gkQJQKg9w==') {
    throw new Error('Three.js archive integrity check failed.');
  }
  execFileSync('tar', ['-xz', '-C', work, 'package/LICENSE', 'package/build/three.module.js', 'package/build/three.core.js'], { input: archive });
  const license = read(join(work, 'package/LICENSE'));
  const head = read('src/00_head.html').replace('<meta charset="utf-8">',
    () => `<meta charset="utf-8">\n<!-- Three.js ${three}\n${license}-->`);
  const sources = ['01_core', '02_geometry', '03_snow', '04_village', '05_plow', '06_arcade', '07_night', '14_radio', '16_game'];
  if (dev) sources.push('17_bot');
  const entry = join(work, 'entry.mjs');
  writeFileSync(entry, ['import * as THREE from "./package/build/three.module.js";', ...sources.map(name => read(`src/${name}.js`))].join('\n'));
  node('--check', entry);
  const runtime = dev ? entry : join(work, 'release.mjs');
  if (!dev) node('tools/strip-dev.mjs', entry, runtime);
  const { outputFiles: [bundle] } = await build({ entryPoints: [runtime], bundle: true, minify: !dev,
    define: { PLOW_DEV: String(dev) }, format: 'esm', target: 'es2022', legalComments: 'inline', write: false });
  if (dev) {
    writeFileSync('dev.html', head + bundle.text.replace(/<\/script/gi, '<\\/script') + read('src/99_tail.html'));
    console.log('wrote dev.html');
  } else {
    const min = join(work, 'min.mjs'), shell = join(work, 'head.html');
    writeFileSync(min, bundle.contents);
    writeFileSync(shell, head);
    node('--check', min);
    node('tools/pack.mjs', min, shell, 'index.html');
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
