// Pack a minified ES module into a self-contained HTML document.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { transform } from 'esbuild';

const [input, headFile, output] = process.argv.slice(2);
if (!input || !headFile || !output) throw new Error('Usage: node tools/pack.mjs <module> <head> <output>');

const js = readFileSync(input);
const compressed = deflateSync(js, { level: 9 });
let head = readFileSync(headFile, 'utf8');
const moduleStart = /<script type="module">\s*$/;
if (!moduleStart.test(head)) throw new Error('The HTML head must end with an opening module script tag.');
head = head.replace(moduleStart, '');
const styles = /<style>([\s\S]*?)<\/style>/;
const css = head.match(styles);
if (css) {
  const { code } = await transform(css[1], { loader: 'css', minify: true });
  head = head.replace(styles, () => `<style>${code.trim()}</style>`);
}
head = head.trim();

const loader = `(async()=>{try{const t=document.getElementById('z').textContent,b=Uint8Array.from(atob(t),c=>c.charCodeAt(0));const s=document.createElement('script');s.type='module';s.textContent=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).text();document.body.appendChild(s)}catch(e){const f=document.getElementById('fatal');f.style.display='block';f.textContent=document.title+' needs a current browser.'}})()`;
const html = `${head}<script type="z" id="z">${compressed.toString('base64')}</script><script>${loader}</script></body></html>\n`;
writeFileSync(output, html);
console.log(`js: ${js.length} B · deflate: ${compressed.length} B · html: ${Buffer.byteLength(html)} B`);
