// Concatenates src/ into one self-contained page: index.html (release) and dev.html (dev links on).
// Release drops *_dev.js files and sets DEV = false, so dev query parameters do nothing there.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = new URL('../src/', import.meta.url);
const all = readdirSync(dir).filter(f => f.endsWith('.js')).sort();
const guard = "window.addEventListener('error', e => { const f = document.getElementById('fatal'); f.style.display = 'block'; f.textContent = 'Something went wrong: ' + e.message; });\n";
const head = readFileSync(new URL('00_head.html', dir), 'utf8'), tail = readFileSync(new URL('99_tail.html', dir), 'utf8');
for (const dev of [false, true]) {
  const files = all.filter(f => dev || !f.endsWith('_dev.js'));
  const body = guard + `const DEV = ${dev};\n` + files.map(f => `// ---- ${f}\n` + readFileSync(new URL(f, dir), 'utf8')).join('\n');
  const check = join(tmpdir(), `christmas-cookie-clicker-check-${dev ? 'dev' : 'rel'}.js`);
  writeFileSync(check, body);
  execFileSync(process.execPath, ['--check', check], { stdio: 'inherit' });
  if (/\bhttps?:\/\//.test(body.replace(/\/\/.*$/gm, ''))) throw new Error('runtime URL found in source');
  const html = head + body + tail, out = dev ? 'dev.html' : 'index.html';
  writeFileSync(new URL('../' + out, import.meta.url), html);
  console.log(`${out}: ${(html.length / 1024).toFixed(1)} KB from ${files.length} files`);
}
