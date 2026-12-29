// Steruje grą w Chrome bez okna: prawdziwe kliknięcia i klawisze przez CDP. Bez zależności (node z emsdk).
const {spawn} = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const spij = ms => new Promise(r => setTimeout(r, ms));
module.exports = async ({w = 1600, h = 900, misja = ''} = {}) => {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'sm2d-'));
  const ch = spawn(process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + prof, `--window-size=${w},${h}`, '--mute-audio', '--no-first-run', 'about:blank'], {stdio: ['ignore', 'ignore', 'pipe']});
  const ws = await new Promise((ok, zle) => { let s = ''; ch.stderr.on('data', d => { s += d; const m = /ws:\/\/\S+/.exec(s); if (m) ok(m[0]); }); setTimeout(() => zle(new Error('Chrome nie wstał')), 15000).unref(); });
  const port = new URL(ws).port, t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page');
  const s = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => s.onopen = r);
  let n = 0; const czeka = new Map(), bledy = [];
  s.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { czeka.get(m.id)(m); czeka.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') bledy.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') bledy.push(JSON.stringify(m.params.args.map(a => a.value))); };
  const cdp = (method, params = {}) => new Promise(r => { const id = ++n; czeka.set(id, r); s.send(JSON.stringify({id, method, params})); });
  await cdp('Runtime.enable'); await cdp('Page.enable'); await cdp('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 1, mobile: false});
  await cdp('Page.navigate', {url: 'file:///' + path.join(__dirname, '../build', process.env.PLIK || 'spacemine2d.html').replace(/\\/g, '/') + (misja ? '?misja=' + misja : '')});
  const P = {bledy, spij, cdp,
    js: async x => { const r = await cdp('Runtime.evaluate', {expression: x, returnByValue: true, awaitPromise: true}); if (r.result.exceptionDetails) throw new Error(x.slice(0, 120) + ': ' + r.result.exceptionDetails.exception.description); return r.result.result.value; },
    mysz: (type, x, y) => cdp('Input.dispatchMouseEvent', {type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1}),
    klik: async (x, y) => { await cdp('Input.dispatchMouseEvent', {type: 'mouseMoved', x, y}); await P.mysz('mousePressed', x, y); await P.mysz('mouseReleased', x, y); await spij(60); },
    klawisz: async (code, ms) => { const key = code.replace('Key', '').toLowerCase(); await cdp('Input.dispatchKeyEvent', {type: 'keyDown', code, key}); await spij(ms); await cdp('Input.dispatchKeyEvent', {type: 'keyUp', code, key}); },
    zdjecie: async plik => { const r = await cdp('Page.captureScreenshot', {format: 'png'}); fs.writeFileSync(plik, Buffer.from(r.result.data, 'base64')); },
    az: async (x, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await P.js(x)) return true; await spij(100); } return false; },
    koniec: async () => { s.close(); ch.kill(); await spij(300); try { fs.rmSync(prof, {recursive: true, force: true}); } catch {} }};
  return P;
};
