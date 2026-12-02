// Concatenates src/ into one self-contained index.html (no runtime downloads).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = new URL('../src/', import.meta.url);
const files = readdirSync(dir).filter(f => f.endsWith('.js')).sort();
const js = files.map(f => `// ---- ${f}\n` + readFileSync(new URL(f, dir), 'utf8')).join('\n');
const guard = "window.addEventListener('error', e => { const f = document.getElementById('fatal'); f.style.display = 'block'; f.textContent = 'Something went wrong: ' + e.message; });\n";
const body = guard + js;
const check = join(tmpdir(), 'dhatw-check.js');
writeFileSync(check, body);
execFileSync(process.execPath, ['--check', check], { stdio: 'inherit' });
if (/\bhttps?:\/\//.test(body.replace(/\/\/.*$/gm, ''))) throw new Error('runtime URL found in source');
const html = readFileSync(new URL('00_head.html', dir), 'utf8') + body + readFileSync(new URL('99_tail.html', dir), 'utf8');
writeFileSync(new URL('../index.html', import.meta.url), html);
console.log(`index.html: ${(html.length / 1024).toFixed(1)} KB from ${files.length} files`);
