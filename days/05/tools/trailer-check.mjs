// Checks a recorded trailer plays smoothly: logs the frames the browser presents and any jump over 100 ms.
// Usage: node tools/trailer-check.mjs tech/trailer-16x9.mp4
import { chromium } from 'playwright-core';
import { resolve, dirname, basename } from 'node:path'; import { pathToFileURL } from 'node:url'; import { writeFileSync, unlinkSync } from 'node:fs';
const [file] = process.argv.slice(2);
const html = resolve(dirname(file), '_view.html');
writeFileSync(html, `<body style="margin:0;background:#000"><video id=v src="${basename(file)}" muted preload=auto style="width:100vw;height:100vh"></video>`);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
await p.goto(pathToFileURL(html).href);
await p.waitForFunction(() => document.getElementById('v').readyState >= 3);
const r = await p.evaluate(() => new Promise(res => { const v = document.getElementById('v'), log = [];
  const cb = (now, m) => { log.push([+m.mediaTime.toFixed(3), m.presentedFrames]); v.requestVideoFrameCallback(cb); }; v.requestVideoFrameCallback(cb);
  v.onended = () => res(log); v.play(); }));
const ts = r.map(x => x[0]); let big = []; for (let i = 1; i < ts.length; i++) if (ts[i] - ts[i - 1] > .1) big.push([ts[i - 1], ts[i]]);
console.log('frames presented', r.length, 'first', ts.slice(0, 5), 'last', ts.slice(-3), 'jumps >100ms', JSON.stringify(big));
await b.close(); unlinkSync(html);
