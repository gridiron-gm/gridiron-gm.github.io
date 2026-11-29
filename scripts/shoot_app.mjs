// Screenshot the built app (docs/) in headless Chrome at exact viewport widths.
//   node scripts/shoot_app.mjs name=SETUP@1920,1440,390 ...
// SETUP is JavaScript run in the page after data loads, e.g. "start('current'); UI.view='roster'".
// start(mode, team, seed) begins a new game; the page then renders and the full height is captured.
// Output: checks/screens/<name>-<width>.png (local only). Serves docs/ on port 8131.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'checks/screens'); mkdirSync(OUT, { recursive: true });
const srv = spawn('python3', ['-m', 'http.server', '8131'], { cwd: join(root, 'docs'), stdio: 'ignore' });
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=9339', '--user-data-dir=' + mkdtempSync(join(tmpdir(), 'ggapp-')), 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets; for (let i = 0; i < 40 && !targets; i++) { await sleep(250); try { targets = await (await fetch('http://127.0.0.1:9339/json')).json(); } catch {} }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const wait = {}, errors = [];
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.result || m); delete wait[m.id]; } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
const cdp = (method, params = {}) => new Promise(r => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
const ev = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
const HELPERS = `window.start = function (mode, team, seed) {
  var go = function (d) { newGame(d, team || 'NE', seed == null ? (mode === 'week1' ? 7 : 42) : seed, mode); reindex(); UI.view = 'hub'; UI.last = {}; };
  if (mode === 'week1') { var x = new XMLHttpRequest(); x.open('GET', 'data_w1.json', false); x.send(); go(JSON.parse(x.responseText)); } else go(DATA);
};`;
await cdp('Runtime.enable');
try {
  for (const arg of process.argv.slice(2)) {
    const name = arg.slice(0, arg.indexOf('=')), rest = arg.slice(arg.indexOf('=') + 1), at = rest.lastIndexOf('@');
    const setup = at > 0 ? rest.slice(0, at) : rest, widths = at > 0 ? rest.slice(at + 1).split(',').map(Number) : [1920, 1440, 390];
    for (const w of widths) {
      const mobile = w < 500, dpr = mobile ? 2 : 1;
      await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: dpr, mobile });
      await cdp('Page.navigate', { url: (process.env.BASE || 'http://localhost:8131/') + 'index.html' });
      for (let i = 0; i < 100; i++) { await sleep(120); try { if (await ev('!!(window.DATA && document.querySelector(".startpage"))')) break; } catch {} }
      await ev('localStorage.clear()');
      await ev(HELPERS + setup + '; render(); true');
      await ev('document.fonts.ready.then(function(){return true})');
      await sleep(250);
      const h = await ev('Math.max(document.documentElement.scrollHeight, (function(){ var s = document.querySelector(".overlay .sheet, .slide"); return s ? s.scrollHeight + 140 : 0; })())');
      await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: Math.min(h || 1800, mobile ? 4400 : 4800), deviceScaleFactor: dpr, mobile });
      await sleep(500);
      const sw = await ev('document.documentElement.scrollWidth');
      const shot = await cdp('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(OUT, `${name}-${w}.png`), Buffer.from(shot.data, 'base64'));
      console.log(`checks/screens/${name}-${w}.png  ${w}x${h}${sw > w ? '  OVERFLOW ' + sw : ''}`);
    }
  }
} finally { console.log('page errors: ' + (errors.join(' | ') || 'none')); ws.close(); chrome.kill(); srv.kill(); }
