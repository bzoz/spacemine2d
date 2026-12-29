// Spacemine 2D: stan gry, budowanie, panele, pętla. Fizyka: S (symulacja z gry VR w WebAssembly).
let S;
const el = (t, k, tekst) => { const e = document.createElement(t); if (k) e.className = k; if (tekst != null) e.textContent = tekst; return e; };
const $ = id => document.getElementById(id);
const PORTY = {power: 'Zasilanie', out: 'Wyjście', in: 'Wejście', gas: 'Gaz', coolant: 'Chłodzenie', data: 'Dane', n2: 'Azot', o2: 'Tlen', h2: 'Wodór', a: 'Gaz A', b: 'Gaz B', bus: 'Szyna', tank: 'Zbiornik'};
const nazwaPortu = p => p.kind === 'power' && /^o\d$/.test(p.id) ? 'Wyjście ' + p.id[1] : PORTY[p.id] || p.id;
const ODMOWA = ['', 'za wolno', 'za szybko', 'za daleko od osi', 'krzywo', 'statek znosi w bok'];
const typy = {};

const G = {
  plik: null, uklad: null, uklad2: null, poza: null, zegar: 0, tempo: 1, zoom: 1, kamera: {x: 0, z: 0}, lotDuzy: false,
  wybor: null, reka: null, kabel: null, mysz: null, nadModul: null, nadLinia: null, nadGniazdo: null, krok: null, zepsute: false,
  czlek: {x: LX + 60, d: 1, v: 0, pochyl: 0, cel: null},
  modul: id => G.plik.modules.find(m => m.id === id),
  moduly: t => G.plik.modules.filter(m => m.type === t),
  linia: id => id && G.plik.lines.find(l => l.id === id),
  typ(t) { if (!(t in typy)) { const d = JSON.parse(S.file(`modules/${t}.json`)); typy[t] = d.error ? null : d; } return typy[t]; },
  v(n) { const i = sygn.get(n); if (i != null) return i < wart.length ? wart[i] : S.get(n); sygn.set(n, sygn.size); swieze = false; return S.get(n); },
  element(ref) { return elementy.get(ref); },
  wlaczone(ref) { const i = elementy.get(ref); return !!i && G.v(i.signals[0]) > .5; },
  usterki: id => S.faults(id, 0),
  zywa(l) { return l.kind === 'power' ? G.v(`bus.${l.id}.volts`) > 20 : l.kind === 'gas' ? G.v(`node.${l.id}.bar`) > 1 : l.kind === 'coolant' ? G.v(`coolant.${l.id}.flow`) > 5 : false; },
  azot() { const m = G.moduly('tank_n2_80l')[0]; if (!m) return null; const i = G.element(m.id + ':gauge'); return i ? G.v(i.signals[0]) : null; },
  pasuje(l) {
    if (!G.kabel) return false; const m = G.modul(G.kabel.m), p = m && G.typ(m.type).ports.find(p => p.id === G.kabel.port);
    return !!p && p.kind === l.kind && (p.kind !== 'gas' || !p.pressure || p.pressure === (l.pressure || 'low'));
  },
  wolne() {
    const r = G.reka; if (!r) return [];
    if (r.startsWith('rura:')) return ['M1', 'M2', 'M3', 'M4'].filter(b => wolnyTor(b) >= 0).map(b => ({id: b, r: {x: LX, y: WIERSZE[b].y, w: CW * 6, h: BAND}}));
    const t = G.typ(r), zaj = new Set(G.plik.modules.map(m => m.slot || m.mount));
    if (t.size === 'rcs') return G.uklad2.hull.mounts.filter(m => m.kind === 'rcs' && !zaj.has(m.id) && miejsce(m.id)).map(m => ({id: m.id, mount: true, r: miejsce(m.id)}));
    const koliduje = id => zaj.has(id) || (id.includes('/') ? zaj.has(id.split('/')[0]) : zaj.has(id + '/a') || zaj.has(id + '/b'));
    return G.uklad2.hull.slots.filter(s => s.size === t.size && !koliduje(s.id) && miejsce(s.id)).map(s => ({id: s.id, r: miejsce(s.id)}));
  },
  stan(m) {
    const p = panele.get(m.id); if (!p) return m.ports && Object.keys(m.ports).length ? 'wl' : '';
    let wl = null;
    for (const i of p.items) {
      if (i.type === 'breaker' && i.signals[1] && G.v(i.signals[1]) > .5) return 'zle';
      if (i.id === 'fault' && G.v(i.signals[0]) > .5) return 'zle';
      if (wl === null && ['power', 'switch', 'valve', 'shutoff', 'open', 'connect'].includes(i.id) && i.signals.length) wl = G.v(i.signals[0]) > .5;
    }
    return wl ? 'wl' : '';
  },
  odczyt(m) {
    const e = n => { const i = G.element(m.id + ':' + n); return i ? G.v(i.signals[0]) : NaN; };
    let v;
    if (m.type.startsWith('battery')) return isNaN(v = e('charge')) ? null : {t: Math.round(v * 100) + ' %', u: v};
    if (m.type.startsWith('tank_')) return isNaN(v = e('gauge')) ? null : {t: v.toFixed(0) + ' bar', u: Math.min(1, v / 200)};
    if (m.type.startsWith('regulator')) return isNaN(v = e('out_gauge')) ? null : {t: v.toFixed(1) + (m.slot.includes('/') ? '' : ' bar')};
    if (m.type === 'autopilot_unit') { const i = G.element(m.id + ':mode'); return i ? {t: i.positions[Math.round(G.v(i.signals[0]))] || ''} : null; }
    if (m.type === 'gyro_package') return {t: G.v('gyros.ready') > .5 ? 'GOTOWE' : e('power') > .5 ? 'ROZRUCH' : '—'};
    if (m.type === 'radar_unit') return {t: G.v('radar.lock') > .5 ? 'NAMIAR' : '—'};
    if (m.type === 'lighting_unit') return {t: G.v('lighting.on_battery') > .5 ? 'BATERIA' : e('power') > .5 ? 'SZYNA' : '—'};
    return null;
  },
};
window.G = G;
let sygn = new Map(), wart = [], swieze = false, elementy = new Map(), panele = new Map(), misja = null, nr = 0, koniec = null, odswiez = [], czasStart = 0, azotStart = null, widzianyLot = false;
const klaw = new Set();

// --- dźwięk -------------------------------------------------------------------
let au, szum;
function dzwiek() {
  if (au) return; au = new AudioContext(); const b = au.createBuffer(1, au.sampleRate * 2, au.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = au.createBufferSource(), f = au.createBiquadFilter(); n.buffer = b; n.loop = true; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .5; szum = au.createGain(); szum.gain.value = 0; n.connect(f).connect(szum).connect(au.destination); n.start();
}
function ton(f, t = .05, g = .07, typ = 'square') { if (!au) return; const o = au.createOscillator(), a = au.createGain(); o.type = typ; o.frequency.setValueAtTime(f, au.currentTime); o.frequency.exponentialRampToValueAtTime(f * .6, au.currentTime + t); a.gain.setValueAtTime(g, au.currentTime); a.gain.exponentialRampToValueAtTime(.0005, au.currentTime + t); o.connect(a).connect(au.destination); o.start(); o.stop(au.currentTime + t); }

let kTim; function mow(t) { const k = $('komunikat'); k.textContent = t; k.classList.add('wl'); clearTimeout(kTim); kTim = setTimeout(() => k.classList.remove('wl'), 4200); }

// --- statek ---------------------------------------------------------------------
function przebuduj(zmiana, carry = 1) {
  const przed = JSON.stringify(G.plik);
  if (zmiana) zmiana(G.plik);
  const r = JSON.parse(S.build(JSON.stringify(G.plik), carry));
  if (r.error) { G.plik = JSON.parse(przed); mow('Tak się nie da: ' + r.error); return false; }
  G.uklad2 = JSON.parse(S.layout());
  elementy = new Map(); panele = new Map();
  for (const p of G.uklad2.panels) { panele.set(p.id, p); for (const i of p.items) elementy.set(p.id + ':' + i.id, i); }
  swieze = false; czytaj(); rysujPanel(); return true;
}
function czytaj() {
  if (!swieze) { S.watch([...sygn.keys()].join('\n')); swieze = true; }
  const p = S.read() >> 3; wart = S.M.HEAPF64.slice(p, p + sygn.size);
  const q = S.pose();
  G.poza = {x: q[0], z: q[1], kat: q[2], vx: q[3], vz: q[4], obrot: q[5], dok: q[6], odl: q[7], bok: q[8], zbl: q[9], skos: q[10], odmowa: q[11], masa: q[12], t: q[13], portX: q[14], portZ: q[15], odbicia: q[17], stukniecia: q[18], dysze: q.slice(19, 59).map(n => n > 2 ? n : 0)};
}
const wolnyTor = b => { const z = new Set(G.plik.lines.filter(l => l.magistrala === b).map(l => l.lane || 0)); for (let i = 0; i < 8; i++) if (!z.has(i)) return i; return -1; };
const nowyId = (p, jest) => { for (let i = 1; ; i++) if (!jest(p + i)) return p + i; };

function rura15() {                                     // rura dla nowego bloku dysz: ta, którą mają inne bloki, potem ta za reduktorem 15 bar
  const z = (t, port) => G.moduly(t).map(m => G.linia((m.ports || {})[port])).find(Boolean);
  return z('rcs_quad', 'gas') || z('regulator_15bar', 'out') || G.plik.lines.filter(l => l.kind === 'gas' && l.pressure !== 'high').find(l => !G.moduly('regulator_7bar').some(m => (m.ports || {}).out === l.id));
}
function dlaczego() {                                   // czemu dysze milczą: pierwsza przyczyna po drodze od dyszy do butli
  const bl = G.moduly('rcs_quad'), st = G.moduly('rcs_driver')[0], el1 = (m, e) => G.element(m.id + ':' + e);
  if (!bl.length) return 'Nie ma dysz, więc nie ma czym się odepchnąć.';
  if (!st) return 'Nie ma sterownika dysz.';
  if (!G.wlaczone(st.id + ':power')) return !(st.ports || {}).power ? 'Sterownik dysz nie jest podłączony do prądu.' : G.v(el1(st, 'breaker').signals[1]) > .5 ? 'Bezpiecznik sterownika dysz jest wybity.' : G.v(`load.${st.id}:load.on`) > .5 ? 'Do sterownika dysz nie dochodzi prąd.' : 'Sterownik dysz jest wyłączony.';
  if (!G.wlaczone(st.id + ':ring')) return 'Na sterowniku dysz przełącznik WŁĄCZONY jest wyłączony.';
  const l = bl.map(m => G.linia((m.ports || {}).gas)).find(Boolean); if (!l) return 'Bloki dysz nie są wpięte w żadną rurę.';
  if (G.v(`node.${l.id}.bar`) < 3) return (G.azot() ?? 0) < 3 ? 'Butla azotu jest pusta albo jej nie ma.' : `W rurze ${l.id} nie ma ciśnienia. Sprawdź zawory butli i reduktor.`;
  if (G.wlaczone(st.id + ':cold')) return 'Dysze zamarzły. Włącz GRZAŁKI DYSZ na sterowniku.';
  return bl.length < 4 ? 'W tę stronę nie ma dyszy. Załóż wszystkie cztery bloki.' : 'Dysze nie odpowiadają. Sprawdź sterownik i osie na jego panelu.';
}
function postaw(g) {
  const r = G.reka;
  if (r.startsWith('rura:')) {
    const [, kind, pressure] = r.split(':'), id = nowyId({power: 'E', gas: 'G', coolant: 'C'}[kind], i => G.linia(i));
    if (przebuduj(p => p.lines.push({id, kind, magistrala: g.id, lane: wolnyTor(g.id), from_x: -3, to_x: 3, ...(pressure ? {pressure} : {})}))) { ton(240, .12); G.reka = null; wybierz('line:' + id); }
  } else {
    const pref = {battery_1500wh: 'bat', tank_n2_80l: 'tank', regulator_15bar: 'reg', rcs_driver: 'drv', gyro_package: 'gyro', autopilot_unit: 'ap', lighting_unit: 'light', rcs_quad: 'q'}[r] || r.replace(/[^a-z]/g, '').slice(0, 6);
    const id = nowyId(pref, i => G.modul(i)), m = {id, type: r, ports: {}}; let auto = false;
    if (g.mount) { m.mount = g.id; const l = rura15(); if (l) { m.ports.gas = l.id; auto = true; } } else m.slot = g.id;
    if (przebuduj(p => p.modules.push(m))) { ton(130, .14, .12); if (g.mount && !auto) mow('Blok stoi, ale nie ma rury 15 bar, do której mógłby się wpiąć.'); if (!(g.mount && G.wolne().length)) { G.reka = null; if (!g.mount) wybierz(id); } }
  }
  rysujSklad();
}
function wepnij(l) { const {m, port} = G.kabel; G.kabel = null; if (przebuduj(() => { const x = G.modul(m); x.ports = {...x.ports, [port]: l.id}; })) ton(420, .06); }
function odepnij(m, port) { przebuduj(() => { delete G.modul(m).ports[port]; }); ton(200, .06); }
function wyjmij(id) {
  if (przebuduj(p => { p.modules = p.modules.filter(m => m.id !== id); for (const m of p.modules) for (const k in m.ports) if (String(m.ports[k]).startsWith(id + ':')) delete m.ports[k]; if (p.cockpit) p.cockpit = p.cockpit.filter(c => !JSON.stringify(c).includes(id)); })) { ton(100, .12, .1); wybierz(null); }
}
function usunLinie(id) { if (przebuduj(p => { p.lines = p.lines.filter(l => l.id !== id); for (const m of p.modules) for (const k in m.ports) if (m.ports[k] === id) delete m.ports[k]; })) wybierz(null); }

// --- panel wybranej rzeczy ------------------------------------------------------------
function wybierz(id) {
  G.wybor = id; G.kabel = null; const m = id && G.modul(id), r = m && miejsce(m.slot || m.mount); if (r) G.czlek.cel = r.x + r.w / 2; rysujPanel(); }
const stanEl = i => { if (/^(load|light|bus)\.[^.]+$/.test(i.control)) { const o = G.v(i.control + '.on'); if (!isNaN(o)) return o; } return G.v(i.signals[0]); };
const nr3 = v => isNaN(v) ? '—' : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);

function wierszElementu(i, pid) {
  if (i.type === 'ball' || i.type === 'scope') return null;
  const w = el('div', 'wiersz'), n = el('span', '', i.label || i.id); w.append(n); w.dataset.ref = pid + ':' + i.id;
  const ustaw = v => { S.set(i.control, v); ton(v ? 520 : 380, .04); };
  if (['toggle', 'guarded_toggle', 'lit_button', 'hand_wheel', 'breaker'].includes(i.type) && i.control) {
    const b = el('button', 'dzw' + (i.type === 'breaker' ? ' bezp' : '')); b.setAttribute('role', 'switch'); b.setAttribute('aria-label', i.label);
    if (i.type === 'breaker') n.textContent = 'Bezpiecznik ' + i.label;
    b.onclick = () => ustaw(stanEl(i) > .5 ? 0 : 1); w.append(b);
    odswiez.push(() => { const on = stanEl(i) > .5, zl = i.type === 'breaker' && i.signals[1] && G.v(i.signals[1]) > .5; b.classList.toggle('wl', on); b.classList.toggle('wybity', !!zl); b.setAttribute('aria-checked', on); if (i.type === 'breaker') n.textContent = 'Bezpiecznik ' + i.label + (zl ? ': WYBITY' : ''); });
  } else if (i.type === 'button' && i.control) { const b = el('button', 'przyc', 'WCIŚNIJ'); b.onclick = () => { ustaw(1); setTimeout(() => S.set(i.control, 0), 250); }; w.append(b); if (i.signals.length) odswiez.push(() => b.classList.toggle('wl', G.v(i.signals[0]) > .5)); }
  else if (i.type === 'rotary' && i.control) {
    const g = el('div', 'galka'), a = el('button', 'przyc', '‹'), b = el('b'), c = el('button', 'przyc', '›'), war = i.values.length ? i.values : i.positions.map((_, k) => k);
    const gdzie = () => { const v = G.v(i.signals[0]); let j = 0; war.forEach((x, k) => { if (Math.abs(x - v) < Math.abs(war[j] - v)) j = k; }); return j; };
    a.setAttribute('aria-label', 'Wstecz'); c.setAttribute('aria-label', 'Dalej'); a.onclick = () => ustaw(war[Math.max(0, gdzie() - 1)]); c.onclick = () => ustaw(war[Math.min(war.length - 1, gdzie() + 1)]); g.append(a, b, c); w.append(g); odswiez.push(() => { b.textContent = i.positions[gdzie()] || ''; });
  } else if (!['meter', 'needle', 'counter', 'clock'].includes(i.type)) { const l = el('i', 'lampka' + (i.type !== 'lamp' || /fault|over|cold|gimbal|on_battery/.test(i.id) ? ' zle' : '')); w.append(l); odswiez.push(() => l.classList.toggle('wl', G.v(i.signals[0]) > .5)); }
  else { const m = el('div', 'miernik'), b = el('b'), t = el('span', 'liczba'); if (i.type === 'meter') { m.append(b); w.append(m); } w.append(t);
    odswiez.push(() => { const v = G.v(i.signals[0]); t.textContent = i.type === 'needle' ? i.signals.map(s => nr3(G.v(s))).join('  ') : nr3(v); if (i.type === 'meter') b.style.width = Math.max(0, Math.min(1, (v - i.min) / (i.max - i.min || 1))) * 100 + '%'; }); }
  return w;
}

function rysujPanel() {
  const p = $('panel'); p.replaceChildren(); odswiez = [];
  const id = G.wybor, m = id && G.modul(id), l = id && id.startsWith('line:') && G.linia(id.slice(5));
  if (!m && !l) { p.append(el('h2', '', 'Nic nie jest wybrane'), el('p', 'opis', 'Kliknij moduł albo linię w przekroju statku. Tu pojawią się jego przełączniki i wskaźniki.')); return; }
  const t = m && G.typ(m.type);
  if (m) { p.append(el('h2', '', t.name), el('p', 'opis', ((t.manual || [])[0] || '').split(/(?<=[.!?]) /).reduce((a, x) => a.length < 60 ? a + ' ' + x : a, '').trim())); }
  else p.append(el('h2', '', {power: 'Szyna prądowa ', gas: l.pressure === 'high' ? 'Rura 200 bar ' : 'Rura 15 bar ', coolant: 'Rura chłodzenia ', data: 'Linia danych '}[l.kind] + l.id), el('p', 'opis', l.kind === 'power' ? 'Wszystko, co jest w nią wpięte, bierze z niej prąd.' : 'Łączy wszystkie gniazda, które są w nią wpięte.'));
  const pan = panele.get(m ? m.id : id);
  if (pan) for (const i of pan.items) { const w = wierszElementu(i, pan.id); if (w) p.append(w); }
  if (l && l.kind === 'gas') { const w = el('div', 'wiersz'), t2 = el('span', 'liczba'); w.append(el('span', '', 'Ciśnienie, bar'), t2); p.append(w); odswiez.push(() => { t2.textContent = nr3(G.v(`node.${l.id}.bar`)); }); }
  if (m) {
    const gn = t.ports.filter(q => q.kind !== 'tank'); if (gn.length) p.append(el('h3', '', 'Przyłącza'));
    for (const q of gn) {
      const w = el('div', 'wiersz'), cel = (m.ports || {})[q.id], b = el('button', 'przyc', cel ? cel : 'Podłącz'), k = el('i', 'lampka'); k.style.background = KOL[q.kind] || KOL[q.kind + ':' + (q.pressure || 'low')] || '#888';
      w.append(el('span', '', nazwaPortu(q) + (q.pressure === 'high' ? ', 200 bar' : q.pressure === 'low' ? ', 15 bar' : '')), k, b);
      b.title = cel ? 'Przełóż do innej linii' : ''; b.onclick = () => { G.kabel = {m: m.id, port: q.id}; G.reka = null; pokazStatek(); mow(G.plik.lines.some(G.pasuje) ? 'Kliknij podświetloną linię.' : 'Nie ma linii, która pasuje do tego gniazda. Połóż ją ze składu.'); };
      if (cel) { const o = el('button', 'przyc', '✕'); o.setAttribute('aria-label', 'Odłącz'); o.onclick = () => odepnij(m.id, q.id); w.append(o); } p.append(w);
    }
    p.append(el('h3', '', 'Obsługa'));
    const wy = el('div'), te = el('button', 'przyc', 'Sprawdź testerem'), us = el('button', 'przyc', 'Wyjmij moduł'); us.style.marginLeft = '6px';
    te.onclick = () => { ton(900, .1, .05, 'sine'); wy.replaceChildren(); const f = S.faults(m.id, 0).trim(); if (!f) { wy.append(el('p', 'opis', 'Tester nie znalazł usterek.')); return; }
      for (const w of f.split('\n')) wy.append(el('p', '', 'Usterka: ' + (USTERKI[w.split(' ')[1]] || w.split(' ')[1])));
      const n = el('button', 'przyc wl', 'Wymień na nową część'); n.onclick = () => { S.faults(m.id, 1); ton(300, .2); wy.replaceChildren(el('p', 'opis', 'Część wymieniona. Sprawdź jeszcze bezpiecznik.')); }; wy.append(n); };
    us.onclick = () => wyjmij(m.id); p.append(te, us, wy);
    if (t.manual && t.manual.length > 1) { const d = el('details'), s = el('summary', '', 'Instrukcja'); d.style.marginTop = '14px'; s.style.cursor = 'pointer'; d.append(s); for (const x of t.manual) d.append(el('p', 'opis', x)); p.append(d); }
  } else { const b = el('button', 'przyc', 'Usuń linię'); b.style.marginTop = '14px'; b.onclick = () => usunLinie(l.id); p.append(b); }
  odswiez.forEach(f => f()); zaznaczCel();
}
const USTERKI = {short: 'zwarcie', stuck_open: 'zacięty w pozycji otwartej', stuck_closed: 'zacięty w pozycji zamkniętej', creep: 'reduktor przepuszcza gaz', seized: 'zatarty', dead: 'martwy układ', glitch: 'zawieszony układ', arc: 'iskrzenie', leak: 'nieszczelność', burnt: 'spalony', spent: 'zużyty wkład'};
function zaznaczCel() { for (const w of document.querySelectorAll('#panel .wiersz')) w.classList.toggle('cel', !!G.krok?.ref && w.dataset.ref === G.krok.ref); }

function rysujSklad() {
  const s = $('sklad'), top = s.scrollTop; s.replaceChildren();
  for (const [g, l] of SKLAD) { s.append(el('h3', '', g)); for (const [t, n] of l) {
    const b = el('button', 'poz'), rura = t.startsWith('rura:'); b.dataset.typ = t; b.append(el('span', '', n));
    if (rura) { const i = el('i'); i.style.background = KOL[t.slice(5)]; b.append(i); } else { const x = G.typ(t); if (!x) continue; b.append(el('small', '', x.mass + ' kg')); b.title = x.name; }
    b.classList.toggle('wybr', G.reka === t); b.classList.toggle('cel', !!G.krok && (G.krok.typ === t || G.krok.typ2 === t) && !G.moduly(t).length && G.reka !== t);
    b.onclick = () => { G.reka = G.reka === t ? null : t; G.kabel = null; if (G.reka) { pokazStatek(); if (!G.wolne().length) { mow('Na ten moduł nie ma już wolnego miejsca.'); G.reka = null; } } rysujSklad(); };
    s.append(b); } }
  s.scrollTop = top;
}

function rysujMisje() {
  const m = $('misja'); m.replaceChildren(); const k = G.krok;
  if (koniec) { m.append(el('h2', '', 'Zadokowano'), el('p', '', `Prędkość styku ${koniec.v.toFixed(2)} m/s, czas ${Math.floor(koniec.t / 60)} min ${Math.round(koniec.t % 60)} s, zużyty azot ${koniec.n} bar.`)); m.append(el('p', 'rada', 'Możesz odcumować i latać dalej.')); const b = el('button', 'przyc wl', 'Wybierz misję'); b.onclick = menu; m.append(b); return; }
  if (!k) { m.append(el('h2', '', misja.nazwa), el('p', '', 'Statek jest twój. Buduj ze składu, przepinaj linie i lataj. Usterki znajdziesz testerem na panelu modułu.')); const b = el('button', 'przyc', 'Zepsuj coś'); b.onclick = zepsuj; m.append(b); return; }
  m.append(el('div', 'krok', `Krok ${nr + 1} z ${misja.kroki.length}`), el('h2', '', k.t), el('p', '', k.say), el('p', 'rada', k.hint)); const q = el('p'); q.id = 'pomoc'; m.append(q);
}
let odKiedy = 0;
function wejdz(i) {
  nr = i; odKiedy = 0; G.krok = misja.kroki[i] || null; if (G.krok?.psuj) G.zepsute = false;
  if (G.krok?.psuj) { G.tempo = 1; pasek(); S.advance(10); G.zepsute = S.inject(...G.krok.psuj) === 1; ton(70, .4, .2, 'sawtooth'); }
  if (G.krok?.lot && !widzianyLot) { widzianyLot = true; if (i === 0) { G.lotDuzy = true; pasek(); } }
  if (!G.krok && misja.kroki.length) { koniec = {v: G.v('dock.last_knock_ms') || styk, t: G.poza.t - czasStart, n: Math.max(0, Math.round((azotStart || 200) - (G.azot() || 0)))}; ton(660, .3, .08, 'sine'); try { localStorage.removeItem('spacemine2d.' + Object.keys(MISJE).find(k => MISJE[k] === misja)); } catch {} }
  rysujMisje(); rysujSklad(); zaznaczCel();
}
let styk = 0;
function zepsuj() {                                     // losowa usterka w tym, co stoi na statku
  const w = []; for (const m of G.plik.modules) {
    if (m.type === 'rcs_quad') w.push([`thruster.${m.id}:${['+X', '-X', '+Y', '-Y'][Math.random() * 4 | 0]}`, 'stuck_open']);
    else if (m.type.startsWith('regulator')) w.push([`link.${m.id}:reg`, 'creep']); else if (m.type === 'gyro_package') w.push(['gyros', 'seized']); else if (m.type === 'autopilot_unit') w.push(['autopilot', 'glitch']); else if (m.type === 'radar_unit') w.push(['radar', 'glitch']); else if (m.type === 'co2_scrubber') w.push([`fan.${m.id}`, 'seized']);
    w.push([`load.${m.id}:load`, 'short']); }
  while (w.length) { const [k] = w.splice(Math.random() * w.length | 0, 1); if (S.inject(...k)) { ton(70, .4, .2, 'sawtooth'); mow('Coś się właśnie zepsuło. Znajdź to i napraw.'); return k; } }
  mow('Na statku nie ma nic, co mogłoby się zepsuć.');
}

function pokazStatek() { if (G.lotDuzy) { G.lotDuzy = false; pasek(); } }
function pasek() {
  const p = $('pasek'); p.replaceChildren(); const d = (t, f, wl, ti) => { const b = el('button', 'przyc' + (wl ? ' wl' : ''), t); b.onclick = () => { f(); b.blur(); }; if (ti) b.title = ti; p.append(b); return b; };
  d(G.lotDuzy ? 'Przekrój statku (M)' : 'Widok lotu (M)', zamien);
  const ap = G.moduly('autopilot_unit')[0], i = ap && G.element(ap.id + ':mode');
  if (i && G.lotDuzy) for (const [n, x] of [[0, 'BEZP.'], [2, 'PRĘDK.'], [3, 'UTRZ.'], [6, 'PORT']]) { const b = d(x, () => S.set(i.control, n), false, ['Drążek wprost na dysze', '', 'Puszczony drążek zatrzymuje obrót', 'Trzyma ustawienie', '', '', 'Ustawia dach równo do portu. Potrzebuje radaru z anteną DACH.'][n]); b.dataset.tryb = n; }
  if (G.poza?.dok === 2) d('Odcumuj', odcumuj);
  p.append(el('span', 'odstep'));
  for (const t of [1, 5, 20]) d('×' + t, () => { G.tempo = t; pasek(); }, G.tempo === t, 'Tempo czasu (T)');
  d('Misje', menu);
}
function odcumuj() { S.undock(); klaw.clear(); ton(90, .3, .2); mow('Zatrzaski puściły, sprężyny odpychają statek od stacji.'); }
function zamien() { G.lotDuzy = !G.lotDuzy; $('dymek').hidden = true; G.reka = G.kabel = null; pasek(); rysujSklad(); }

// --- pętla ------------------------------------------------------------------------------
let ostatni = 0, dziesiata = 0, reszta = 0, gra = false;
let cisza = 0;
function sterowanie() {
  const k = n => klaw.has(n) ? 1 : 0; let x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), z = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'), o = k('KeyQ') - k('KeyE');
  if ((x || z) && !G.moduly('translation_controller').length) { mow('Nie ma drążka przesuwu.'); x = z = 0; }
  if (o && !G.moduly('rotation_controller').length) { mow('Nie ma drążka obrotu.'); o = 0; }
  if ((x || z || o) && G.poza.dok) { if (G.poza.dok === 2) mow('Statek jest połączony ze stacją. Najpierw odcumuj.'); x = z = o = 0; }
  if ((x || z || o) && !G.poza.dysze.some(d => d > 0)) { cisza ||= G.zegar; if (G.zegar - cisza > .7) mow(dlaczego()); } else cisza = 0;
  if ((x || z || o) && G.tempo > 1) { G.tempo = 1; pasek(); }
  if (klaw.has('ShiftLeft') || klaw.has('ShiftRight')) { if (performance.now() % 400 > 90) x = z = o = 0; }
  S.stick(Math.sign(x), Math.sign(z), Math.sign(o), 1);
}
function klatka(t) {
  requestAnimationFrame(klatka); const dt = Math.min(.1, (t - ostatni) / 1000 || 0); ostatni = t; if (!gra) return;
  G.zegar += dt; sterowanie();
  reszta += dt * 1000 * G.tempo; const ms = Math.floor(reszta / 10) * 10; reszta -= ms;
  const byl = G.poza.dok, odb = G.poza.odbicia, stu = G.poza.stukniecia; if (byl === 0 && G.poza.zbl > 0) styk = G.poza.zbl;
  if (ms) S.advance(ms); czytaj();
  if (G.poza.dok === 1 && byl === 0) { ton(90, .3, .25); mow('Zatrzaski chwyciły.'); klaw.clear(); }
  if (byl !== G.poza.dok) pasek();
  if (G.poza.odbicia > odb) { ton(60, .3, .25); mow('Pierścienie się odbiły: ' + (ODMOWA[G.poza.odmowa] || 'spróbuj jeszcze raz') + '.'); } else if (G.poza.stukniecia > stu) { ton(50, .4, .3); mow('Kadłub uderzył w stację. Odsuń się.'); }
  if (szum) szum.gain.setTargetAtTime(G.poza.dysze.some(d => d > 0) ? .11 : 0, au.currentTime, .02);
  const c = G.czlek; if (c.cel != null) { const r = c.cel - c.x; c.v += (Math.max(-260, Math.min(260, r * 3)) - c.v) * Math.min(1, dt * 6); c.x += c.v * dt; if (Math.abs(r) > 6) c.d = Math.sign(r); c.pochyl += ((c.v / 700) * c.d - c.pochyl) * Math.min(1, dt * 6); }
  zapisT += dt; if (zapisT > 5) { zapisT = 0; zapisz(); }
  dziesiata += dt; if (dziesiata > .1) { dziesiata = 0; odswiez.forEach(f => f()); { const p = G.krok?.pomoc?.(G) || (nr > 3 && misja.statek === 'empty_ship' && G.v('bus.E1.volts') < 20 ? 'Szyna E1 nie ma prądu. Sprawdź akumulator, jego kabel i wyłącznik szyny.' : ''), q = $('pomoc'); if (q && q.textContent !== p) q.textContent = p; }
    if (G.krok && G.krok.gdy(G)) odKiedy ||= G.zegar; else odKiedy = 0;
    if (odKiedy && G.zegar - odKiedy >= (G.krok.trzymaj || 0)) { ton(620, .1, .06, 'sine'); wejdz(nr + 1); }
    for (const b of document.querySelectorAll('[data-tryb]')) b.classList.toggle('wl', Math.round(G.v('autopilot.mode')) === +b.dataset.tryb); }
  rysuj($('duzy'), G.lotDuzy ? rysujLot : rysujStatek, false); rysuj($('maly'), G.lotDuzy ? rysujStatek : rysujLot, true);
}
function rysuj(cv, f, maly) {
  const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); f(c, w, h, G, maly);
}

// --- mysz i klawisze --------------------------------------------------------------------------
const wR = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
function traf(e) {
  const b = $('duzy').getBoundingClientRect(), u = G.uklad, p = {x: (e.clientX - b.left - u.ox) / u.s, y: (e.clientY - b.top - u.oy) / u.s}, o = {p}; G.mysz = p;
  if (G.reka) o.gniazdo = G.wolne().find(g => wR(p, g.r));
  for (const m of G.plik.modules) { if (!m.mount) for (const g of gniazdaPortow(G, m)) if (Math.hypot(g.x - p.x, g.y - p.y) < 9) o.port = {m: m.id, port: g.id, g}; const r = miejsce(m.slot || m.mount); if (r && wR(p, r)) o.modul = m; }
  let best = 6.5; for (const l of G.plik.lines) if (WIERSZE[l.magistrala] && p.x > LX - 25 && p.x < LX + CW * 6 + 25) { const d = Math.abs(liniaY(l) - p.y) + (G.kabel && !G.pasuje(l) ? 9 : 0); if (d < best) { best = d; o.linia = l; } }
  if (G.kabel && !o.linia) { const W = ['M1', 'M2', 'M3', 'M4'].find(b => wR(p, {x: LX, y: WIERSZE[b].y, w: CW * 6, h: BAND})), l = G.plik.lines.filter(l => l.magistrala === W && G.pasuje(l)); if (l.length === 1) o.linia = l[0]; }
  return o;
}
function myszki() {
  const cv = $('duzy'), dy = $('dymek'); let dol = null;
  cv.onpointermove = e => { if (!gra || G.lotDuzy) { dy.hidden = true; return; } const o = traf(e); G.nadGniazdo = o.gniazdo?.id; G.nadModul = !G.reka && o.modul?.id; G.nadLinia = !G.reka && o.linia?.id;
    let t = ''; if (G.reka) t = o.gniazdo ? 'Postaw tutaj' : ''; else if (o.port && !G.kabel) { const c = (G.modul(o.port.m).ports || {})[o.port.port]; t = nazwaPortu(o.port.g) + (c ? ' → ' + c : ': wolne, przeciągnij do linii'); } else if (o.linia) t = 'Linia ' + o.linia.id; else if (o.modul) t = G.typ(o.modul.type).name;
    dy.hidden = !t; dy.textContent = t; const b = cv.getBoundingClientRect(); dy.style.left = Math.min(e.clientX - b.left + 14, b.width - 240) + 'px'; dy.style.top = e.clientY - b.top + 16 + 'px'; cv.style.cursor = t ? 'pointer' : 'default'; };
  cv.onpointerdown = e => { dzwiek(); if (!gra || G.lotDuzy || e.button) return; const o = traf(e); dol = [e.clientX, e.clientY];
    if (G.reka) { if (o.gniazdo) postaw(o.gniazdo); else { G.reka = null; rysujSklad(); } dol = null; return; }
    if (G.kabel) { if (o.linia && G.pasuje(o.linia)) { wepnij(o.linia); dol = null; return; } if (o.linia) mow('Ta linia nie pasuje do gniazda.'); G.kabel = null; }
    if (o.port) { wybierz(o.port.m); G.kabel = {m: o.port.m, port: o.port.port}; } else if (o.linia) wybierz('line:' + o.linia.id); else wybierz(o.modul ? o.modul.id : null); };
  cv.onpointerup = e => { if (!G.kabel || !dol || Math.hypot(e.clientX - dol[0], e.clientY - dol[1]) < 8) return; const o = traf(e); if (o.linia && G.pasuje(o.linia)) wepnij(o.linia); else { if (o.linia) mow('Ta linia nie pasuje do gniazda.'); G.kabel = null; } };
  cv.onwheel = e => { if (G.lotDuzy) { G.zoom = Math.max(.3, Math.min(5, G.zoom * Math.exp(-e.deltaY * .001))); e.preventDefault(); } };
  $('maly').onclick = zamien;
  const LOT = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'];
  onkeydown = e => { if (!gra || e.ctrlKey || e.metaKey) return; dzwiek(); if (LOT.includes(e.code)) { klaw.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); } if (e.repeat) return;
    if (e.code === 'KeyM') zamien(); if (e.code === 'KeyT') { G.tempo = {1: 5, 5: 20, 20: 1}[G.tempo]; pasek(); } if (e.code === 'Escape') { G.reka = G.kabel = null; rysujSklad(); } };
  onkeyup = e => klaw.delete(e.code); onblur = () => klaw.clear();
}

// --- zapis: sam, co 5 s, w pamięci przeglądarki -----------------------------------------------------
let zapisT = 0;
function zapisz() {
  if (!gra || koniec || G.poza.dok) return; const p = G.poza;
  const k = Object.keys(MISJE).find(k => MISJE[k] === misja);
  try { localStorage.setItem('spacemine2d.' + k, JSON.stringify({w: 1, k, kiedy: Date.now(), nr, plik: G.plik, stan: S.state(), x: p.x, z: p.z, kat: p.kat * 180 / Math.PI, t: p.t - czasStart, azot: azotStart})); } catch {}
}
const zapisy = () => Object.keys(MISJE).map(k => { try { const z = JSON.parse(localStorage.getItem('spacemine2d.' + k)); return z && z.w === 1 ? z : null; } catch { return null; } }).filter(Boolean).sort((a, b) => b.kiedy - a.kiedy);

// --- start ---------------------------------------------------------------------------------------
function menu() {
  zapisz(); gra = false; klaw.clear(); if (szum) szum.gain.value = 0; const s = $('start'), d = el('div', 'srodek'), l = el('div', 'misje'); s.replaceChildren(d); s.hidden = false; s.style.display = '';
  d.append(el('h1', '', 'Spacemine 2D'), el('p', '', 'Statek w przekroju: wstawiasz moduły, prowadzisz kable i rury, naprawiasz, a potem nim lecisz.'), l);
  for (const z of zapisy()) { const b = el('button'), n = MISJE[z.k].kroki; b.append(el('b', '', 'Graj dalej'), el('span', '', MISJE[z.k].nazwa + (n[z.nr] ? ': ' + n[z.nr].t : '')), el('small', '', n.length ? `krok ${z.nr + 1} z ${n.length}` : '')); b.onclick = () => { dzwiek(); zacznij(z.k, z); }; l.append(b); }
  for (const k in MISJE) { const m = MISJE[k], b = el('button'); b.append(el('b', '', m.nazwa), el('span', '', m.opis), el('small', '', m.czas)); b.onclick = () => { dzwiek(); zacznij(k); }; l.append(b); }
}
function zacznij(k, z) {
  const s = $('start'); s.replaceChildren(el('p', '', 'Uruchamiam układy statku…')); s.style.display = '';
  setTimeout(() => {
    misja = MISJE[k]; koniec = null; G.zepsute = false; widzianyLot = false; styk = 0; sygn = new Map(); G.reka = G.kabel = G.wybor = G.krok = null; G.lotDuzy = false; G.tempo = 1; G.zoom = 1; G.kamera.gotowa = false;
    G.plik = z ? z.plik : JSON.parse(S.file(`ships/${misja.statek}.json`)); if (!przebuduj(null, 0)) return;
    S.place(...misja.start);
    if (z) { S.apply(z.stan); let a = z.x, b = z.z; for (let i = 0; i < 2; i++) { S.place(a, b, z.kat); const q = S.pose(); a += z.x - q[0]; b += z.z - q[1]; } S.advance(50); }
    else if (misja.gotowy) { for (const r of G.plik.switched_on || []) { const [a, v] = r.split('='); S.item(a, v ? +v : 1); } S.advance(42000); S.item('gyro1:align', 1); S.advance(14000); S.item('ap1:mode', 2); S.item('radar1:antenna', 1); S.place(...misja.start); S.advance(300); }
    czytaj(); czasStart = G.poza.t - (z ? z.t : 0); azotStart = z ? z.azot : G.azot(); s.style.display = 'none'; gra = true; if (z && z.nr) { G.zepsute = true; widzianyLot = z.nr > misja.kroki.findIndex(k => k.lot); } wejdz(z ? z.nr : 0); pasek(); rysujPanel();
  }, 30);
}
(async () => {
  try {
    const M = await SpacemineSim(), c = (n, r, a = []) => M.cwrap('most_' + n, r, a.map(x => x === 's' ? 'string' : 'number'));
    const poseP = c('pose', 'number');
    S = {M, file: c('file', 'string', ['s']), build: c('build', 'string', ['s', 'n']), layout: c('layout', 'string'), watch: c('watch', 'number', ['s']), read: c('read', 'number'), get: c('get', 'number', ['s']), set: c('set', 'number', ['s', 'n']), item: c('item', 'number', ['s', 'n']), inject: c('inject', 'number', ['s', 's']), faults: c('faults', 'string', ['s', 'n']), stick: c('stick', null, ['n', 'n', 'n', 'n']), advance: c('advance', null, ['n']), place: c('place', null, ['n', 'n', 'n']), state: c('state', 'string'), undock: c('undock', null), apply: c('apply', 'number', ['s']), pose: () => { const p = poseP() >> 3; return M.HEAPF64.slice(p, p + 64); }};
    window.S = S; myszki(); requestAnimationFrame(klatka); const q = new URLSearchParams(location.search).get('misja'); if (MISJE[q]) zacznij(q); else menu();
  } catch (e) { $('start').replaceChildren(el('p', '', 'Nie udało się uruchomić symulacji: ' + e.message + '. Potrzebna jest aktualna przeglądarka Chrome, Edge albo Firefox.')); }
})();
