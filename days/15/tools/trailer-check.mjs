// Checks recorded trailers by playing them back in Chrome: size and length, the frames the browser presents and any
// jump over 100 ms (a held frame), and the sound's peak and loudness (decoded in the page).
// Usage: node tools/trailer-check.mjs trailer/*.mp4
import { chromium } from 'playwright-core';
import { resolve, dirname, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { existsSync, writeFileSync, unlinkSync } from 'node:fs';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const b = await chromium.launch({ executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'] });   // (so the page can read the file's bytes)
let bad = 0;
for (const file of process.argv.slice(2)) {
  const html = resolve(dirname(file), '_view.html');
  writeFileSync(html, `<body style="margin:0;background:#000"><video id=v src="${basename(file)}" muted preload=auto style="width:100vw;height:100vh"></video>`);
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.goto(pathToFileURL(html).href);
  await p.waitForFunction(() => document.getElementById('v').readyState >= 3);
  const r = await p.evaluate(async () => {
    const v = document.getElementById('v'), log = [];
    const meta = { w: v.videoWidth, h: v.videoHeight, secs: +v.duration.toFixed(2) };
    const buf = await new Promise((res, rej) => { const x = new XMLHttpRequest(); x.open('GET', v.src); x.responseType = 'arraybuffer'; x.onload = () => res(x.response); x.onerror = rej; x.send(); });
    const au = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(buf);
    let peak = 0, sum = 0, n = 0; for (let c = 0; c < au.numberOfChannels; c++) { const d = au.getChannelData(c); for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sum += d[i] * d[i]; n++; } }
    await new Promise(res => { const cb = (now, m) => { log.push(+m.mediaTime.toFixed(3)); v.requestVideoFrameCallback(cb); }; v.requestVideoFrameCallback(cb); v.onended = res; v.play(); });
    return { ...meta, frames: log, peak: +peak.toFixed(2), rmsDb: +(10 * Math.log10(sum / n)).toFixed(1), audioSecs: +au.duration.toFixed(2) };
  });
  const ts = r.frames, jumps = []; for (let i = 1; i < ts.length; i++) if (ts[i] - ts[i - 1] > 0.1) jumps.push([ts[i - 1], ts[i]]);
  const ok = ts.length > r.secs * 24 && !jumps.length && r.peak > 0.2 && r.peak < 1;
  console.log(`${ok ? 'ok  ' : 'BAD '} ${basename(file)}  ${r.w}x${r.h}  ${r.secs} s  ${ts.length} frames presented  jumps>100ms ${JSON.stringify(jumps)}  audio ${r.audioSecs} s peak ${r.peak} rms ${r.rmsDb} dB`);
  if (!ok) bad++;
  await p.close(); unlinkSync(html);
}
await b.close(); process.exitCode = bad ? 1 : 0;
