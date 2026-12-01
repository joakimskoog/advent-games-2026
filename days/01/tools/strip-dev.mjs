// Remove the marked dev hooks before minification.
import { readFileSync, writeFileSync } from 'node:fs';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('Usage: node tools/strip-dev.mjs <input> <output>');

const source = readFileSync(input, 'utf8');
const starts = [...source.matchAll(/^[ \t]*window\.__dev = \{/gm)];
const ends = [...source.matchAll(/^[ \t]*\/\/ __dev end[ \t]*$/gm)];
if (starts.length !== 1 || ends.length !== 1 || starts[0].index >= ends[0].index) {
  throw new Error('Expected one window.__dev block with an ordered // __dev end marker.');
}
const end = ends[0].index + ends[0][0].length;
writeFileSync(output, source.slice(0, starts[0].index) + source.slice(end));
