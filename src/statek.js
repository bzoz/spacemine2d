// Przekrój statku. Układ w jednostkach rysunku; wiersze: sufit, lewa ściana, korytarz, prawa ściana, podłoga.
const KOL = {power: '#f08a24', 'gas:high': '#c2405c', 'gas:low': '#e8cf3f', coolant: '#4aa3df', data: '#9a62d0', control: '#8aa', tank: '#8aa'};
const kolor = l => KOL[l.kind] || KOL[l.kind + ':' + (l.pressure || 'low')] || '#888';
const CW = 134, RY = 14, BAND = 40, CH = 66, KOR = 74, LX = 70;
const WIERSZE = (() => {
  const o = {}; let y = 78;
  for (const [n, h] of [['ceiling', CH], ['M1', BAND], ['left.high', CH], ['left.mid', CH], ['left.low', CH], ['M4', BAND], ['korytarz', KOR], ['M2', BAND], ['right.high', CH], ['right.mid', CH], ['right.low', CH], ['M3', BAND], ['floor', CH]]) { o[n] = {y, h}; y += h; }
  o.dol = y; return o;
})();
const RYS = {w: LX * 2 + CW * 6 + 40, h: WIERSZE.dol + 78};
const xm = x => LX + (x + 3) * CW;                    // metry kadłuba -> rysunek

function miejsce(id) {                                 // prostokąt gniazda albo mocowania
  let m;
  if ((m = /^(floor|ceiling)\.(\d)$/.exec(id))) return kom(m[2] - 1, WIERSZE[m[1]]);
  if ((m = /^(left|right)\.(\d)\.(high|mid|low)(?:\/([ab]))?$/.exec(id))) {
    const r = kom(m[2] - 1, WIERSZE[m[1] + '.' + m[3]]);
    if (m[4]) { r.w = r.w / 2 - 1; if (m[4] === 'b') r.x += r.w + 2; }
    return r;
  }
  if ((m = /^cockpit\.(\d)$/.exec(id))) return kom(5, WIERSZE[['left.high', 'left.mid', 'left.low', 'right.high', 'right.mid', 'right.low'][m[1] - 1]]);
  if ((m = /^stick\.(left|right)$/.exec(id))) return {x: LX + CW * 5 + (m[1] === 'left' ? 6 : 58), y: WIERSZE.korytarz.y + 8, w: 48, h: KOR - 16};
  if ((m = /^rcs\.(aft|fwd)\.(top|bottom|left|right)$/.exec(id))) {
    const gora = m[2] === 'top' || m[2] === 'left', bok = m[2] === 'left' || m[2] === 'right';
    const x = xm(m[1] === 'aft' ? -2.45 : .55) + (bok ? 104 : 0);
    return {x, y: gora ? 22 : WIERSZE.dol + 14, w: 62, h: 42};
  }
  return null;
}
function kom(k, w) { return {x: LX + k * CW + 5, y: w.y + 4, w: CW - 26, h: w.h - 8}; }
function liniaY(l) {                                   // im mniej linii w kanale, tym większe odstępy: łatwiej trafić
  const w = WIERSZE[l.magistrala]; if (!w) return 0;
  const t = G.plik.lines.filter(x => x.magistrala === l.magistrala).map(x => x.lane || 0).sort((a, b) => a - b), od = Math.min(11, 30 / Math.max(1, t.length - 1));
  return w.y + BAND / 2 + (t.indexOf(l.lane || 0) - (t.length - 1) / 2) * od;
}

function gniazdaPortow(G, m) {                         // punkty przyłączy modułu
  const r = miejsce(m.slot || m.mount), typ = G.typ(m.type); if (!r || !typ) return [];
  const p = typ.ports.filter(p => KOL[p.kind] || p.kind === 'gas');
  const zewn = !!m.mount, pol = /\/[ab]$/.test(m.slot || '');
  const ile = p.length;
  return p.map((p, i) => ({gesto: ile > 5, id: p.id, kind: p.kind, pressure: p.pressure, x: zewn ? r.x + r.w / 2 : r.x + r.w, y: zewn ? (r.y < 100 ? r.y + r.h : r.y) : r.y + 9 + i * Math.min(13, (r.h - 14) / Math.max(1, ile - 1)),
    gx: zewn ? r.x + r.w / 2 : r.x + r.w + 4 + (i % 4) * 4 - (pol && /a$/.test(m.slot) ? 1 : 0), r}));
}
function trasa(G, m, g, cel) {                         // łamana od gniazda do linii albo innego modułu
  const l = G.linia(cel);
  if (l && WIERSZE[l.magistrala]) return [[g.x, g.y], [g.gx, g.y], [g.gx, liniaY(l)]];
  const [id, port] = String(cel).split(':'), n = G.modul(id), q = n && gniazdaPortow(G, n).find(q => q.id === port);
  if (n && miejsce(n.slot)) { const r = miejsce(n.slot), yy = q ? q.y : r.y + r.h / 2, kx = q ? q.gx : r.x + r.w; return [[g.x, g.y], [g.gx, g.y], [g.gx, WIERSZE.korytarz.y + 5], [kx, WIERSZE.korytarz.y + 5], [kx, yy], [r.x + r.w, yy]]; }
  return null;
}

function rysujStatek(c, w, h, G, maly) {
  c.fillStyle = '#0a0d12'; c.fillRect(0, 0, w, h);
  const s = Math.min(w / RYS.w, (h - (maly ? 0 : 54)) / RYS.h), ox = (w - RYS.w * s) / 2, oy = maly ? (h - RYS.h * s) / 2 : 4;
  if (!maly) G.uklad = {s, ox, oy};
  c.save(); c.translate(ox, oy); c.scale(s, s);
  const x0 = LX, x1 = LX + CW * 6, y0 = WIERSZE.ceiling.y, y1 = WIERSZE.dol, puls = .5 + .5 * Math.sin(G.zegar * 5);
  // kadłub: poszycie z dziobem i rufą
  c.beginPath(); c.moveTo(x0 - 6, y0 - 8); c.lineTo(x1 - 12, y0 - 8); c.quadraticCurveTo(x1 + 44, y0 + 6, x1 + 44, y0 + 130);
  c.lineTo(x1 + 44, y1 - 130); c.quadraticCurveTo(x1 + 44, y1 - 6, x1 - 12, y1 + 8); c.lineTo(x0 - 6, y1 + 8); c.quadraticCurveTo(x0 - 18, y1 + 6, x0 - 18, y1 - 10); c.lineTo(x0 - 18, y0 + 10); c.quadraticCurveTo(x0 - 18, y0 - 6, x0 - 6, y0 - 8);
  c.fillStyle = '#2b333d'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#a9adaa'; c.stroke();
  c.fillStyle = '#12304a'; c.strokeStyle = '#77848f'; c.lineWidth = 2;                       // okna kokpitu
  for (const y of [WIERSZE['left.mid'].y, WIERSZE['right.mid'].y]) { c.beginPath(); c.roundRect(x1 + 20, y - 8, 18, 82, 8); c.fill(); c.stroke(); }
  // pierścień dokujący na dachu kokpitu i właz na rufie
  c.fillStyle = '#7f878a'; c.fillRect(xm(2.38) - 32, y0 - 24, 64, 14); c.fillStyle = '#c9b458'; c.fillRect(xm(2.38) - 38, y0 - 29, 76, 6);
  c.fillStyle = '#59636b'; c.beginPath(); c.roundRect(x0 - 26, WIERSZE.korytarz.y, 14, KOR, 4); c.fill();
  // światło w kolumnach
  for (let k = 0; k < 6; k++) {
    const lit = G.v(`light.s${k + 1}.lit`) > .5, aw = G.v('lighting.on_battery') > .5, j = lit ? Math.max(.35, G.v('lighting.brightness') || 1) : 0;
    const x = x0 + k * CW;
    c.fillStyle = lit ? `rgb(${58 + 92 * j},${62 + 84 * j},${64 + 66 * j})` : aw ? '#4a2420' : '#1a2027'; c.fillRect(x, y0, CW, y1 - y0);
    c.fillStyle = '#0002'; c.fillRect(x + CW - 18, y0, 18, y1 - y0);
    const K = WIERSZE.korytarz;
    if (lit || aw) { const g = c.createLinearGradient(0, K.y, 0, K.y + K.h); g.addColorStop(0, lit ? `rgba(255,238,196,${.75 * j})` : 'rgba(255,70,50,.5)'); g.addColorStop(1, 'rgba(255,238,196,0)'); c.fillStyle = g; c.fillRect(x + 14, K.y, CW - 28, K.h); c.fillStyle = lit ? '#fff3d2' : '#ff6a55'; c.fillRect(x + 40, K.y, CW - 80, 3); }
  }
  for (const b of ['M1', 'M4', 'M2', 'M3']) { c.fillStyle = '#0e1318d0'; c.fillRect(x0, WIERSZE[b].y, x1 - x0, BAND); }
  c.fillStyle = '#39424b'; c.fillRect(x0, WIERSZE.korytarz.y + KOR - 5, x1 - x0, 5);
  for (let k = 1; k < 6; k++) { c.fillStyle = k === 3 ? '#0007' : '#0003'; c.fillRect(x0 + k * CW - 1, y0, k === 3 ? 3 : 1, y1 - y0); }
  if (!maly) { c.fillStyle = '#aab3ba'; c.font = '13px Bahnschrift, sans-serif'; c.textAlign = 'center';
    for (const [n, t] of [['ceiling', 'SUFIT'], ['left.mid', 'LEWA ŚCIANA'], ['korytarz', 'KORYTARZ'], ['right.mid', 'PRAWA ŚCIANA'], ['floor', 'PODŁOGA']]) { c.save(); c.translate(20, WIERSZE[n].y + WIERSZE[n].h / 2); c.rotate(-Math.PI / 2); c.fillText(t, 0, 0); c.restore(); } }
  // linie
  for (const l of G.plik.lines) {
    if (!WIERSZE[l.magistrala]) continue;
    const y = liniaY(l), a = xm(l.from_x ?? -3), b = xm(l.to_x ?? 3), zywa = G.zywa(l), nad = G.nadLinia === l.id || G.wybor === 'line:' + l.id, cel = G.pasuje(l);
    if (cel || nad || G.krok?.at === 'line:' + l.id) { c.strokeStyle = cel ? `rgba(255,255,255,${.25 + .5 * puls})` : '#fff'; c.lineWidth = 7; c.beginPath(); c.moveTo(a, y); c.lineTo(b, y); c.stroke(); }
    c.globalAlpha = zywa ? 1 : .5; c.strokeStyle = kolor(l); c.lineWidth = 3.4; c.beginPath(); c.moveTo(a, y); c.lineTo(b, y); c.stroke();
    if (zywa) { c.strokeStyle = '#fff9'; c.lineWidth = 1.2; c.setLineDash([5, 26]); c.lineDashOffset = -G.zegar * 22; c.stroke(); c.setLineDash([]); }
    c.globalAlpha = 1;
    if (!maly) { c.fillStyle = kolor(l); c.font = 'bold 11px Bahnschrift, sans-serif'; c.textAlign = (l.lane || 0) % 2 ? 'left' : 'right'; c.fillText(l.id, (l.lane || 0) % 2 ? b + 4 : a - 3, y + 4); }
  }
  // wolne miejsca dla wybranej rzeczy
  if (G.reka) for (const g of G.wolne()) { const r = g.r; c.fillStyle = `rgba(110,190,255,${.16 + .2 * puls})`; c.strokeStyle = G.nadGniazdo === g.id ? '#fff' : '#7cc4ff'; c.lineWidth = 2; c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, 4); c.fill(); c.stroke(); }
  // przewody pod modułami, potem moduły
  for (const m of G.plik.modules) for (const g of gniazdaPortow(G, m)) {
    const cel = (m.ports || {})[g.id]; if (!cel) continue;
    const t = trasa(G, m, g, cel); if (!t) continue;
    const l = G.linia(cel) || g; c.lineJoin = 'round';
    for (const [sz, k] of [[5, '#0b0f14'], [2.6, kolor(l)]]) { c.strokeStyle = k; c.lineWidth = sz; c.beginPath(); t.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); }
    const e = t[t.length - 1]; c.fillStyle = kolor(l); c.beginPath(); c.arc(e[0], e[1], 4, 0, 7); c.fill();
  }
  for (const m of G.plik.modules) {
    const r = miejsce(m.slot || m.mount); if (!r) continue;
    const st = G.stan(m), wyb = G.wybor === m.id, cel = G.krok && (G.krok.at === m.id || G.krok.typAt === m.type);
    c.fillStyle = '#0006'; c.beginPath(); c.roundRect(r.x + 2, r.y + 3, r.w, r.h, 5); c.fill();
    c.fillStyle = m.mount ? '#8b8f8e' : '#d5d0c0'; c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, 5); c.fill();
    if (wyb || cel || G.nadModul === m.id) { c.strokeStyle = wyb ? '#fff' : cel ? `rgba(242,169,59,${.4 + .6 * puls})` : '#fff8'; c.lineWidth = 3; c.stroke(); }
    if (m.mount) { rysujBlok(c, r, m, G); continue; }
    c.save(); c.beginPath(); c.rect(r.x, r.y, r.w - 2, r.h); c.clip();
    c.fillStyle = '#1b2026'; c.textAlign = 'left';
    const waski = r.w < 60, nazwa = (G.typ(m.type).short || m.id).replace('_', ' ');
    c.font = `600 ${waski ? (maly ? 9.5 : Math.max(9.5, 9.5 / s)) : (maly ? 12 : Math.max(12, 11 / s))}px Bahnschrift, sans-serif`; c.fillText(nazwa, r.x + 6, r.y + 15, r.w - 12);
    const lamp = st === 'zle' ? (puls > .4 ? '#ff4b36' : '#5a1a12') : st === 'wl' ? '#46b85a' : '#59605f';
    c.fillStyle = lamp; c.beginPath(); c.arc(r.x + 11, r.y + r.h - 11, 5, 0, 7); c.fill();
    const o = G.odczyt(m); if (o) { c.fillStyle = '#151b20'; c.beginPath(); c.roundRect(r.x + (waski ? 5 : 22), r.y + r.h - (waski ? 34 : 21), r.w - (waski ? 14 : 34), 16, 2); c.fill(); if (o.u != null) { c.fillStyle = '#4b7d55'; c.fillRect(r.x + (waski ? 6 : 23), r.y + r.h - (waski ? 33 : 20), (r.w - (waski ? 16 : 36)) * o.u, 14); }
      c.fillStyle = '#f3ecd4'; c.font = `${waski ? (maly ? 9 : Math.max(9, 9 / s)) : (maly ? 11 : Math.max(11, 11 / s))}px Bahnschrift, sans-serif`; c.fillText(o.t, r.x + (waski ? 8 : 27), r.y + r.h - (waski ? 22 : 9)); }
    c.restore();
  }
  for (const m of G.plik.modules) if (!m.mount) for (const g of gniazdaPortow(G, m)) {
    const wp = (m.ports || {})[g.id], n = G.kabel && G.kabel.m === m.id && G.kabel.port === g.id;
    c.beginPath(); c.arc(g.x, g.y, n ? 7 : g.gesto ? 2.6 : 5, 0, 7); c.fillStyle = wp ? kolor(g) : '#0b0f14'; c.fill(); c.strokeStyle = n ? '#fff' : kolor(g); c.lineWidth = 2.4; c.stroke();
  }
  zaloga(c, G);
  if (G.kabel && G.mysz) { const m = G.modul(G.kabel.m), g = m && gniazdaPortow(G, m).find(g => g.id === G.kabel.port); if (g) { c.strokeStyle = kolor(g); c.lineWidth = 3.5; c.beginPath(); c.moveTo(g.x, g.y); c.quadraticCurveTo((g.x + G.mysz.x) / 2, Math.max(g.y, G.mysz.y) + 30, G.mysz.x, G.mysz.y); c.stroke(); } }
  c.restore();
}

function rysujBlok(c, r, m, G) {
  c.fillStyle = '#22282e'; c.font = '600 11px Bahnschrift, sans-serif'; c.textAlign = 'center'; c.fillText('DYSZE', r.x + r.w / 2, r.y + r.h / 2 + 4);
  G.uklad2.jets.forEach((j, i) => {
    if (!j.id.startsWith(m.id + ':') || !(G.poza.dysze[i] > 0)) return;
    const [dx, , dz] = j.dir, gora = r.y < 100, ex = Math.abs(dx) > .5 ? -Math.sign(dx) : 0, ey = ex ? 0 : gora ? -1 : 1;
    const x = r.x + r.w / 2 + ex * r.w / 2, y = r.y + r.h / 2 + ey * r.h / 2, L = 22 + Math.random() * 12;
    c.fillStyle = 'rgba(214,236,255,.75)'; c.beginPath(); c.moveTo(x - ey * 4, y - ex * 4); c.lineTo(x + ex * L + ey * 10, y + ey * L + ex * 10); c.lineTo(x + ex * L - ey * 10, y + ey * L - ex * 10); c.lineTo(x + ey * 4, y + ex * 4); c.fill();
  });
}

function zaloga(c, G) {                                // astronauta w korytarzu: idzie tam, gdzie pracujesz
  const K = WIERSZE.korytarz, x = G.czlek.x, y = K.y + K.h / 2 + 2 + Math.sin(G.zegar * 1.3) * 3, d = G.czlek.d;
  c.save(); c.translate(x, y); c.scale(d, 1); c.rotate(G.czlek.pochyl);
  c.fillStyle = '#c9c5b8'; c.beginPath(); c.roundRect(-17, -9, 6, 18, 3); c.fill();
  c.strokeStyle = '#e9e5d8'; c.lineCap = 'round'; c.lineWidth = 7; const k = Math.sin(G.zegar * 4) * Math.min(1, Math.abs(G.czlek.v) / 60) * 5;
  c.beginPath(); c.moveTo(-5, 9); c.lineTo(-9 - k, 24); c.moveTo(1, 9); c.lineTo(-1 + k, 25); c.stroke();
  c.fillStyle = '#e9e5d8'; c.beginPath(); c.roundRect(-12, -11, 20, 24, 7); c.fill();
  c.lineWidth = 6; c.beginPath(); c.moveTo(1, -4); c.lineTo(12, 2 + k * .4); c.stroke();
  c.fillStyle = '#f08a24'; c.fillRect(-12, 3, 20, 3);
  c.fillStyle = '#f4f1e6'; c.beginPath(); c.arc(0, -19, 10, 0, 7); c.fill(); c.fillStyle = '#27435a'; c.beginPath(); c.ellipse(4, -19, 6, 6.5, 0, 0, 7); c.fill();
  c.restore();
}
