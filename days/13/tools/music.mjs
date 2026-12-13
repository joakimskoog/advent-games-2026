// Render the music offline to shots/music.wav (and print its levels): node tools/music.mjs [secs] [from] [bpm]
// Uses the game's own Snd graph on an OfflineAudioContext, at the drive's mix level.
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [secs = 40, from = '', bpm = 176] = process.argv.slice(2);
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe });
const page = await (await browser.newContext()).newPage();
await page.goto(pathToFileURL(resolve('dev.html')).href + '?skip=1');
await page.waitForFunction(() => window.stats);
const out = await page.evaluate(async ([secs, from, bpm]) => {
  const rate = 44100, c = new OfflineAudioContext(2, rate * secs, rate);
  const len = rate * 2, b = c.createBuffer(1, len, rate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const live = { ctx: Snd.ctx, on: Snd.on, music: Snd.music };
  Snd.music = { on: false }; Snd.setup(c); Snd.noise = b; Snd.master.gain.value = .85;
  Snd.musicStart(1, bpm, from || undefined); Snd.musG.gain.value = MUSIC_VOL; Snd.musicTick(secs - .5);
  Snd.ctx = c;
  const buf = await c.startRendering();
  Object.assign(Snd, live);
  const L = buf.getChannelData(0); let peak = 0, sum = 0; for (const x of L) { peak = Math.max(peak, Math.abs(x)); sum += x * x; }
  const pcm = new Int16Array(L.length); for (let i = 0; i < L.length; i++) pcm[i] = Math.max(-1, Math.min(1, L[i])) * 32767;
  return { peak, rms: Math.sqrt(sum / L.length), pcm: Array.from(new Uint8Array(pcm.buffer)), steps: MUSIC.seq.length, rate };
}, [+secs, from, +bpm]);
await browser.close();
const data = Buffer.from(out.pcm), head = Buffer.alloc(44);
head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
head.writeUInt32LE(out.rate, 24); head.writeUInt32LE(out.rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
mkdirSync('shots', { recursive: true }); writeFileSync('shots/music.wav', Buffer.concat([head, data]));
console.log(`shots/music.wav: ${secs} s at ${bpm} bpm, peak ${out.peak.toFixed(2)}, rms ${out.rms.toFixed(3)} (${(20 * Math.log10(out.rms)).toFixed(1)} dBFS), song loop ${(out.steps / 2 * 60 / bpm).toFixed(0)} s`);
