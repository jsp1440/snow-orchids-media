// Builds the 90-second trailer: story paintings (Ken Burns) + story narration + cuts from the
// 60-second Three.js cinematic, scored with song-1. Free tools only: Playwright (caption cards) + FFmpeg.
//
//   node tools/make-trailer.mjs            -> animation/output/snow-orchids-trailer-90s.mp4
//
// Needs animation/output/snow-orchids-60s.mp4 (node tools/render-mp4.mjs --song 1).
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ANIM = path.resolve(HERE, '..');
const ROOT = path.resolve(ANIM, '..');
const OUT = path.join(ANIM, 'output', 'snow-orchids-trailer-90s.mp4');
const CINE = path.join(ANIM, 'output', 'snow-orchids-60s.mp4');
const FPS = 30, W = 1920, H = 1080, XF = 0.5, TOTAL = 90;
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'trailer-'));
const P = (n) => path.join(ROOT, 'paintings', 'story', n + '.jpg');
// A narration id (c2-p065-03) or a file under animation/ (audio/trailer-six-flowers.mp3).
const N = (n) => (n.endsWith('.mp3') ? path.join(ANIM, n) : path.join(ROOT, 'audio', n.split('-')[0], n + '.mp3'));

// kind: 'img' (painting, Ken Burns) | 'clip' (cut from the 3D cinematic) | 'card' (end card)
// narr: [[clipId, offsetWithinSegment], ...]   cap: on-screen caption
const SEGMENTS = [
  { kind: 'img', src: 'ch1-village', dur: 5.2, kb: 'in', narr: [['c1-p000-01', 0.6]] },
  { kind: 'img', src: 'cover', dur: 5.4, kb: 'out' },
  { kind: 'img', src: 'ch1-portrait-team', dur: 6.4, kb: 'in', narr: [['c1-p054-03', 0.3]] },
  { kind: 'img', src: 'ch2-blue-book', dur: 3.4, kb: 'in', narr: [['audio/trailer-winterbreath-saga.mp3', 0.25]] },
  { kind: 'img', src: 'ch3-sleigh-northern-lights', dur: 5.4, kb: 'out', narr: [['audio/trailer-six-flowers.mp3', 0.2]] },
  // The journey: 3D flight, then the matching story painting.
  { kind: 'clip', start: 1.4, dur: 7.2 },
  { kind: 'img', src: 'ch3-fairy-slipper', dur: 2.6, kb: 'in' },
  { kind: 'clip', start: 11.4, dur: 7.2 },
  { kind: 'img', src: 'ch4-snow-leopard', dur: 2.6, kb: 'out' },
  { kind: 'clip', start: 21.0, dur: 8.4 },
  { kind: 'img', src: 'ch5-waterfall-orchid', dur: 2.6, kb: 'in' },
  { kind: 'clip', start: 31.4, dur: 7.2 },
  { kind: 'img', src: 'ch6-phantom-orchid', dur: 2.6, kb: 'out' },
  { kind: 'clip', start: 41.4, dur: 7.2 },
  { kind: 'img', src: 'ch7-cover', dur: 2.6, kb: 'in' },
  { kind: 'img', src: 'ch8p-andes', dur: 3.0, kb: 'out', cap: '…and one more, high in the Andes' },
  { kind: 'img', src: 'ch8p-orchid', dur: 2.8, kb: 'in' },
  { kind: 'img', src: 'ch9-bowl-glows-v2', dur: 3.6, kb: 'in', cap: 'Can five winter blooms help Blitzen fly again?' },
  { kind: 'clip', start: 50.6, dur: 9.4 },
  { kind: 'card', src: 'cover', dur: 0 }, // duration solved below so the trailer is exactly 90 s
];
const fixed = SEGMENTS.reduce((a, s) => a + s.dur, 0);
SEGMENTS.at(-1).dur = +(TOTAL - fixed + XF * (SEGMENTS.length - 1)).toFixed(3);
if (SEGMENTS.at(-1).dur < 4) throw new Error('end card too short: ' + SEGMENTS.at(-1).dur);

const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });

// ---------- caption / end-card overlays (transparent PNGs, project fonts) ----------
async function renderOverlays() {
  const font = (f) => 'file://' + path.join(ANIM, 'vendor', 'fonts', f);
  const css = `
    @font-face{font-family:Cinzel;font-weight:700;src:url(${font('cinzel-latin-700-normal.woff2')})}
    @font-face{font-family:Cinzel;font-weight:400;src:url(${font('cinzel-latin-400-normal.woff2')})}
    @font-face{font-family:Corm;font-style:italic;src:url(${font('cormorant-garamond-latin-500-italic.woff2')})}
    html,body{margin:0;width:${W}px;height:${H}px;background:transparent;overflow:hidden}
    .cap{position:absolute;left:0;right:0;bottom:0;height:300px;display:flex;align-items:flex-end;justify-content:center;
      padding-bottom:86px;box-sizing:border-box;background:linear-gradient(transparent,rgba(2,4,14,.72));
      font:italic 500 66px/1.1 Corm,serif;color:#fff6e0;text-shadow:0 0 18px rgba(255,210,120,.55),0 2px 4px #000}
    .card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;
      background:radial-gradient(ellipse at center,rgba(3,6,20,.55),rgba(3,6,20,.88));color:#fff;text-align:center}
    .t1{font:700 54px/1 Cinzel,serif;letter-spacing:.32em;color:#ffe7ae;text-shadow:0 0 30px rgba(255,200,90,.6)}
    .t2{font:400 76px/1.15 Cinzel,serif;letter-spacing:.08em;margin-top:22px;color:#fff;text-shadow:0 0 34px rgba(150,190,255,.55)}
    .rule{width:520px;height:2px;margin:44px 0 36px;background:linear-gradient(90deg,transparent,#f0c66b,transparent)}
    .t3{font:italic 500 60px/1.2 Corm,serif;color:#fff2d6}
    .t4{font:italic 500 40px/1.2 Corm,serif;color:#c8d2f0;margin-top:18px}
    .t5{font:400 46px/1.2 Cinzel,serif;letter-spacing:.06em;color:#ffe7ae;margin-top:16px;text-shadow:0 0 22px rgba(255,200,90,.5)}`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const shot = async (html, file) => {
    const f = path.join(TMP, 'ov.html');
    fs.writeFileSync(f, `<!doctype html><meta charset=utf-8><style>${css}</style>${html}`);
    await page.goto('file://' + f);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: file, omitBackground: true });
  };
  for (const [i, s] of SEGMENTS.entries()) {
    if (s.cap) await shot(`<div class=cap>${s.cap}</div>`, path.join(TMP, `ov${i}.png`));
    if (s.kind === 'card') await shot(`<div class=card><div class=t1>SANTA CLAUS</div>
      <div class=t2>AND THE QUEST FOR<br>THE SNOW ORCHIDS</div><div class=rule></div>
      <div class=t3>Read the full story at</div><div class=t5>snoworchids.orchidcontinuum.org</div></div>`,
      path.join(TMP, `ov${i}.png`));
  }
  await browser.close();
}

// ---------- one intermediate clip per segment ----------
function renderSegment(s, i) {
  const out = path.join(TMP, `seg${String(i).padStart(2, '0')}.mp4`);
  const frames = Math.round(s.dur * FPS);
  const enc = ['-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-frames:v', String(frames), out];
  if (s.kind === 'clip') {
    ff(['-ss', String(s.start), '-t', String(s.dur + 0.2), '-i', CINE, '-vf', `fps=${FPS},scale=${W}:${H},setsar=1`, ...enc]);
    return out;
  }
  // Ken Burns on a 2x-supersampled still (avoids zoompan's integer-pixel jitter).
  const z = s.kind === 'card' ? `1.0+0.05*on/${frames}` : s.kb === 'out' ? `1.12-0.12*on/${frames}` : `1.0+0.12*on/${frames}`;
  let vf = `scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2},` +
    `zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=${FPS},setsar=1`;
  const inputs = ['-loop', '1', '-framerate', String(FPS), '-t', String(s.dur + 0.2), '-i', P(s.src)];
  const ov = path.join(TMP, `ov${i}.png`);
  if (fs.existsSync(ov)) {
    inputs.push('-loop', '1', '-framerate', String(FPS), '-t', String(s.dur + 0.2), '-i', ov);
    const fin = s.kind === 'card' ? 0.6 : 0.5, fout = s.kind === 'card' ? s.dur + 1 : s.dur - 0.9;
    vf = `[0:v]${vf}[bg];[1:v]format=rgba,fade=in:st=${fin}:d=0.7:alpha=1,fade=out:st=${fout}:d=0.5:alpha=1[ov];[bg][ov]overlay=0:0,format=yuv420p`;
    ff([...inputs, '-filter_complex', vf, ...enc]);
  } else {
    ff([...inputs, '-vf', vf, ...enc]);
  }
  return out;
}

// ---------- assemble: crossfades + music + narration ----------
function assemble(files) {
  const args = [];
  files.forEach((f) => args.push('-i', f));
  let fc = '', prev = '[0:v]', t = SEGMENTS[0].dur;
  for (let i = 1; i < files.length; i++) {
    const off = (t - XF).toFixed(3);
    const tr = SEGMENTS[i].kind === 'card' ? 'fadeblack' : 'fade';
    fc += `${prev}[${i}:v]xfade=transition=${tr}:duration=${XF}:offset=${off}[x${i}];`;
    prev = `[x${i}]`;
    t = t - XF + SEGMENTS[i].dur;
  }
  // Segment start times on the final timeline (for narration placement).
  const starts = []; let acc = 0;
  SEGMENTS.forEach((s, i) => { starts.push(acc); acc += s.dur - XF; });
  const narr = [];
  SEGMENTS.forEach((s, i) => (s.narr || []).forEach(([id, o]) => narr.push({ file: N(id), at: starts[i] + o })));
  let ai = files.length;
  args.push('-i', path.join(ROOT, 'song-1.mp3'));
  const musicIdx = ai++;
  // Music sits under the narration for the story set-up, then swells for the journey.
  const lastNarrEnd = Math.max(...narr.map((n) => n.at + durOf(n.file)));
  const up0 = lastNarrEnd.toFixed(2), up1 = (lastNarrEnd + 1.5).toFixed(2);
  fc += `[${musicIdx}:a]atrim=0:${TOTAL},asetpts=N/SR/TB,volume='if(lt(t,${up0}),0.32,if(lt(t,${up1}),0.32+0.68*(t-${up0})/1.5,1))':eval=frame,` +
    `afade=t=in:d=0.6,afade=t=out:st=${TOTAL - 4}:d=4[mus];`;
  const labels = ['[mus]'];
  narr.forEach((n, k) => {
    args.push('-i', n.file);
    const ms = Math.round(n.at * 1000);
    fc += `[${ai}:a]aresample=48000,volume=2.6,adelay=${ms}|${ms}[n${k}];`;
    labels.push(`[n${k}]`); ai++;
  });
  fc += `${labels.join('')}amix=inputs=${labels.length}:normalize=0:duration=first,alimiter=limit=0.95[aout]`;
  args.push('-filter_complex', fc, '-map', prev, '-map', '[aout]',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', String(TOTAL), '-movflags', '+faststart', OUT);
  ff(args);
}
function durOf(f) {
  return parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
}

if (!fs.existsSync(CINE)) throw new Error('Missing ' + CINE + ' — render the 60 s cinematic first.');
console.log('end card', SEGMENTS.at(-1).dur.toFixed(2), 's; temp', TMP);
await renderOverlays();
const files = SEGMENTS.map((s, i) => { process.stdout.write(`segment ${i + 1}/${SEGMENTS.length}\r`); return renderSegment(s, i); });
console.log('\nassembling…');
assemble(files);
fs.rmSync(TMP, { recursive: true, force: true });
console.log('wrote', OUT, (fs.statSync(OUT).size / 1e6).toFixed(1), 'MB');
