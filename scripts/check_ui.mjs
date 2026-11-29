// Browser checks with real mouse and keyboard events (headless Chrome):
//  - offer arrows: every rapid click changes the value, press-and-hold repeats, the dialog is not rebuilt
//  - Computer layout: hover tooltips, arrow keys move through players, Enter opens, C continues
//  - the Auto / Computer / Phone switch is remembered
//   node scripts/check_ui.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srv = spawn('python3', ['-m', 'http.server', '8132'], { cwd: join(root, 'docs'), stdio: 'ignore' });
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--remote-debugging-port=9340', '--user-data-dir=' + mkdtempSync(join(tmpdir(), 'ggarr-')), 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets; for (let i = 0; i < 40 && !targets; i++) { await sleep(250); try { targets = await (await fetch('http://127.0.0.1:9340/json')).json(); } catch {} }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const wait = {}; const errors = [];
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.result || m); delete wait[m.id]; } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description); });
const cdp = (method, params = {}) => new Promise(r => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
const ev = async x => (await cdp('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.value;
let pass = 0, fail = 0; const ok = (l, c, x) => { if (c) pass++; else { fail++; console.log('  FAIL', l, x || ''); } };
try {
  await cdp('Runtime.enable');
  for (const w of [1440, 390]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: 1000, deviceScaleFactor: 1, mobile: w < 500 });
    await cdp('Page.navigate', { url: (process.env.BASE || 'http://localhost:8132/') + 'index.html' });
    for (let i = 0; i < 100; i++) { await sleep(120); if (await ev('!!(window.DATA && document.querySelector(".startpage"))')) break; }
    await ev('localStorage.clear(); newGame(DATA, "NE", 42, "current"); reindex(); UI.view = "ext"; var p = extList()[0]; openModal(offerModal(p.id, "extend")); render(); document.querySelector(".sheet").setAttribute("data-mark", "1"); true');
    const center = async sel => ev(`(function(){ var r = document.querySelector('${sel}').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
    var click = async ([x, y], hold) => { await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); if (hold) await sleep(hold); await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); };
    for (const [k, step] of [['years', 1], ['total', 0.5], ['bonus', 0.5], ['gtd', 0.5]]) {
      if (k === 'years') await ev('UI.offer.years = 1; refreshOffer(); true');
      const up = await center(`.stp[data-step="${k}"][data-dir="1"]`), vals = [];
      for (let i = 0; i < 5; i++) { await click(up); vals.push(+(await ev(`document.querySelector('[data-field="${k}"]').value`))); }
      ok(`${w}px ${k}: 5 rapid clicks each add ${step} (input shows it)`, vals.every((v, i) => i === 0 || Math.abs(v - vals[i - 1] - step) < 1e-9), vals.join(','));
      const dn = await center(`.stp[data-step="${k}"][data-dir="-1"]`), before = +(await ev(`UI.offer.${k}`));
      await click(dn);
      ok(`${w}px ${k}: a down click takes ${step} off`, Math.abs(+(await ev(`UI.offer.${k}`)) - (before - step)) < 1e-9);
    }
    await ev('UI.offer.total = 20; refreshOffer(); true');
    const upT = await center('.stp[data-step="total"][data-dir="1"]');
    await click(upT, 1400);
    const held = await ev('UI.offer.total');
    ok(`${w}px press-and-hold keeps going (20 → ${held} after 1.4 s)`, held >= 25);
    await sleep(400);
    ok(`${w}px it stops when released`, await ev('UI.offer.total') === held);
    ok(`${w}px the dialog was never rebuilt`, await ev('!!document.querySelector(".sheet[data-mark]")'));
    const live = await ev('document.getElementById("offer-live").textContent');
    ok(`${w}px the contract table follows the numbers`, live.includes(await ev('fmtM(Cap.buildExtension(P(UI.offer.id), offerTerms(UI.offer), extensionStart()).slice(-1)[0].cap)')));
    // typing updates in place too
    await ev('var i = document.querySelector("[data-field=total]"); i.focus(); i.value = "33"; i.dispatchEvent(new Event("input", { bubbles: true })); true');
    ok(`${w}px typing a number updates in place and keeps focus`, await ev('UI.offer.total') === 33 && await ev('document.activeElement && document.activeElement.dataset.field') === 'total' && await ev('!!document.querySelector(".sheet[data-mark]")'));
  }
  // ---------- Computer layout: tooltips and keyboard ----------
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.navigate', { url: (process.env.BASE || 'http://localhost:8132/') + 'index.html' });
  for (let i = 0; i < 100; i++) { await sleep(120); if (await ev('!!(window.DATA && document.querySelector(".startpage"))')) break; }
  await ev('localStorage.clear(); newGame(DATA, "NE", 42, "current"); reindex(); UI.view = "roster"; render(); true');
  ok('1440px Auto picks the Computer layout', await ev('document.body.classList.contains("computer")'));
  const key = async (k, code) => { await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: code || k, windowsVirtualKeyCode: { ArrowDown: 40, ArrowUp: 38, Enter: 13, c: 67 }[k] }); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: code || k }); await sleep(60); };
  await ev('document.activeElement && document.activeElement.blur(); true');
  const s0 = await ev('UI.sel'), o = await ev('UI._order');
  await key('ArrowDown'); await key('ArrowDown');
  ok('arrow keys move through players (the docked card follows)', await ev('UI.sel') === o[2] && await ev('document.querySelector(".dock h2").textContent.replace(/\\s/g,"")') === (await ev(`P("${o[2]}").name`)).replace(/\s/g, ''));
  await key('ArrowUp');
  ok('arrow up goes back', await ev('UI.sel') === o[1] && s0 === o[0]);
  await key('Enter');
  ok('Enter opens the player card', await ev('!!document.querySelector("aside.slide")'));
  await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(60);
  const wk = await ev('S.week');
  await key('c', 'KeyC'); await sleep(200);
  ok('C continues (sims the week, or asks first if something is unfinished)', await ev('S.week') === wk + 1 || await ev('!!(UI.modal && UI.modal.confirm)'));
  await ev('UI.modal = null; UI.view = "roster"; render(); true');
  const [hx, hy] = await ev('(function(){ var r = document.querySelector(".ttable tbody .pn").getBoundingClientRect(); return [r.left + 10, r.top + 5]; })()');
  await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: hx, y: hy }); await sleep(120);
  ok('hovering a player shows a tooltip', await ev('(function(){ var t = document.querySelector(".tip"); return !!t && t.style.display === "block" && /OVR/.test(t.textContent); })()'));
  // layout switch
  await ev('UI.settings = true; render(); true');
  const [px, py] = await ev('(function(){ var r = document.querySelector(".pop [data-l=phone]").getBoundingClientRect(); return [r.left + 10, r.top + 10]; })()');
  await click([px, py]); await sleep(150);
  ok('choosing Phone switches the layout and is remembered', !(await ev('document.body.classList.contains("computer")')) && await ev('localStorage.getItem("gridiron-layout")') === 'phone');
  await ev('setLayoutPref("auto"); render(); true');
} finally { console.log(`${pass} passed, ${fail} failed; page errors: ${errors.join(' | ') || 'none'}`); ws.close(); chrome.kill(); srv.kill(); process.exitCode = fail ? 1 : 0; }
