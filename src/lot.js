// Widok lotu: płaszczyzna orbity, x wzdłuż lotu, z od Ziemi. Metry względem stacji.
const GWIAZDY = Array.from({length: 260}, (_, i) => { const r = n => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); }; return [r(1), r(2), r(3)]; });

function rysujLot(c, w, h, G, maly) {
  const p = G.poza, port = {x: p.portX, z: p.portZ};
  const cx0 = (p.x + port.x) / 2 + 3, cz0 = (p.z + port.z) / 2, roz = Math.max(20, Math.abs(p.x - port.x) + 22, (Math.abs(p.z - port.z) + 13) * w / h);
  const s = Math.min(70, w / roz) * (maly ? 1 : G.zoom);
  const k = G.kamera; const g = k.gotowa ? .12 : 1; k.x += (cx0 - k.x) * g; k.z += (cz0 - k.z) * g; k.gotowa = true;
  const X = x => w / 2 + (x - k.x) * s, Y = z => h / 2 - (z - k.z) * s;
  c.fillStyle = '#04060a'; c.fillRect(0, 0, w, h);
  for (const [a, b, m] of GWIAZDY) { c.globalAlpha = .25 + .75 * m * m; c.fillStyle = '#fff'; const q = m > .93 ? 2 : 1.1; c.fillRect((((a * w - k.x * 1.5) % w) + w) % w, b * h, q, q); } c.globalAlpha = 1;
  // Ziemia w dole
  const R = w * 2.2, ey = h * (maly ? .84 : .86) + R, gr = c.createRadialGradient(w / 2, ey, R * .96, w / 2, ey, R * 1.03);
  gr.addColorStop(0, '#163d63'); gr.addColorStop(.5, '#2f74a8'); gr.addColorStop(.571, '#9fd2f0'); gr.addColorStop(.6, '#3f8fd044'); gr.addColorStop(1, '#3f8fd000');
  c.fillStyle = gr; c.beginPath(); c.arc(w / 2, ey, R * 1.03, 0, 7); c.fill();
  c.save(); c.beginPath(); c.arc(w / 2, ey, R * .996, 0, 7); c.clip();
  for (let i = 0; i < 26; i++) { const a = (GWIAZDY[i][0] * 1.2 - G.zegar * .0012) % 1.2, y = ey - R * .995 + GWIAZDY[i][1] * h * .14 + 5; c.fillStyle = `rgba(235,244,250,${.12 + GWIAZDY[i][2] * .3})`; c.beginPath(); c.ellipse(((a + 1.2) % 1.2 - .1) * w, y, 30 + GWIAZDY[i][2] * 130, 2 + GWIAZDY[i][2] * 5, 0, 0, 7); c.fill(); } c.restore();

  // oś dokowania
  const wOsi = p.bok < .08, L = 40;
  c.fillStyle = 'rgba(127,206,138,.08)'; c.beginPath(); c.moveTo(X(port.x), Y(port.z)); c.lineTo(X(port.x - L), Y(port.z + 6)); c.lineTo(X(port.x - L), Y(port.z - 6)); c.fill();
  c.strokeStyle = wOsi ? '#7fce8a' : 'rgba(127,206,138,.55)'; c.lineWidth = 1.5; c.setLineDash([9, 7]); c.beginPath(); c.moveTo(X(port.x), Y(port.z)); c.lineTo(X(port.x - L), Y(port.z)); c.stroke(); c.setLineDash([]);
  // przewidywany ruch pierścienia przy tej prędkości
  const pierX = p.x + 2.38 * Math.cos(p.kat) - 1.555 * Math.sin(p.kat), pierZ = p.z + 2.38 * Math.sin(p.kat) + 1.555 * Math.cos(p.kat);
  if (p.dok === 0 && Math.hypot(p.vx, p.vz) > .01) for (let i = 1; i <= 12; i++) { c.globalAlpha = 1 - i / 14; c.fillStyle = '#f2a93b'; c.beginPath(); c.arc(X(pierX + p.vx * i * 5), Y(pierZ + p.vz * i * 5), maly ? 1.5 : 2.6, 0, 7); c.fill(); } c.globalAlpha = 1;
  stacja(c, X, Y, s, G);
  statekWLocie(c, X, Y, s, G);
  if (!maly) przyrzady(c, w, h, G);
}

function stacja(c, X, Y, s, G) {
  c.save(); c.translate(X(0), Y(0)); c.scale(s, -s);
  // skrzydła paneli (patrzymy na ich krawędź), kratownica, walec
  for (const z of [1, -1]) { c.fillStyle = '#233f78'; c.fillRect(1.8, z > 0 ? 2 : -11, .4, 9); c.fillStyle = '#8fa7d8'; for (let i = 0; i < 6; i++) c.fillRect(1.7, z * (2.4 + i * 1.6), .6, .1); }
  c.fillStyle = '#b9bcb8'; c.beginPath(); c.roundRect(-7.5, -2, 15.5, 4, .7); c.fill();
  c.fillStyle = '#8b908f'; c.beginPath(); c.roundRect(-7.5, -2, 15.5, 1.5, [.7, .7, 0, 0]); c.fill();
  c.fillStyle = '#6c7274'; for (const x of [-4, .6, 4.6]) c.fillRect(x, -2, .18, 4);
  c.fillStyle = '#ffe6a6'; for (const x of [-6, -5, -2.6, -1.5, 3, 6.2]) { c.beginPath(); c.arc(x, .55, .26, 0, 7); c.fill(); }
  c.fillStyle = '#7d8385'; c.beginPath(); c.moveTo(-7.4, -1.4); c.lineTo(-8.7, -.8); c.lineTo(-8.7, .8); c.lineTo(-7.4, 1.4); c.fill();
  c.fillStyle = '#c9b458'; c.fillRect(-9, -.62, .32, 1.24);
  c.strokeStyle = '#a9adaa'; c.lineWidth = .08; c.beginPath(); c.moveTo(6, 2); c.lineTo(6, 4.4); c.stroke(); c.beginPath(); c.arc(6, 5, .75, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
  if (G.zegar % 1.4 < .12) { c.fillStyle = '#fff'; c.beginPath(); c.arc(6, 4.5, .16, 0, 7); c.fill(); }
  c.fillStyle = G.zegar % 2 < 1.6 ? '#ff5a48' : '#5a1a12'; c.beginPath(); c.arc(8.05, 0, .14, 0, 7); c.fill();
  c.restore();
}

function statekWLocie(c, X, Y, s, G) {
  const p = G.poza; c.save(); c.translate(X(p.x), Y(p.z)); c.scale(s, -s); c.rotate(p.kat);
  c.beginPath(); c.moveTo(-3, -1.5); c.lineTo(2.5, -1.5); c.quadraticCurveTo(3.35, -1.4, 3.35, -.5); c.lineTo(3.35, .5); c.quadraticCurveTo(3.35, 1.4, 2.5, 1.5); c.lineTo(-3, 1.5); c.closePath();
  c.fillStyle = '#cfcbbd'; c.fill(); c.lineWidth = .09; c.strokeStyle = '#6d7477'; c.stroke();
  c.fillStyle = '#9ea19b'; c.fillRect(-3, -1.5, 5.6, .8); c.fillStyle = '#6d7477'; c.fillRect(-.04, -1.5, .08, 3);
  for (let i = 0; i < 6; i++) { const lit = G.v(`light.s${i + 1}.lit`) > .5, aw = G.v('lighting.on_battery') > .5; c.fillStyle = lit ? '#ffe9b0' : aw ? '#b23a2a' : '#1b2731'; c.beginPath(); c.roundRect(-2.8 + i, .15, .55, .5, .12); c.fill(); }
  c.fillStyle = '#23435c'; c.beginPath(); c.roundRect(2.75, .2, .42, .75, .15); c.fill();
  c.fillStyle = '#c0762a'; c.fillRect(-3, -.55, 5.9, .12);
  c.fillStyle = '#c9b458'; c.fillRect(1.93, 1.42, .9, .15); c.fillStyle = '#7f878a'; c.fillRect(2.03, 1.3, .7, .14);
  c.fillStyle = '#4c5458'; c.beginPath(); c.roundRect(-3.2, -.45, .22, .9, .08); c.fill();
  for (const m of G.plik.modules) { const q = /^rcs\.(aft|fwd)\.(top|bottom|left|right)$/.exec(m.mount || ''); if (!q) continue; const x = q[1] === 'aft' ? -.2 : 2.7, z = q[2] === 'top' ? 1.62 : q[2] === 'bottom' ? -1.62 : 0; c.fillStyle = '#555d60'; c.beginPath(); c.roundRect(x - .22, z - .15, .44, .3, .06); c.fill(); }
  G.uklad2.jets.forEach((j, i) => { if (!(p.dysze[i] > 0)) return; const [x, , z] = j.at, [dx, dy, dz] = j.dir; if (Math.abs(dy) > .5) return; const L = 1.1 + Math.random() * .5, ex = -dx, ez = -dz;
    const gr = c.createLinearGradient(x, z, x + ex * L, z + ez * L); gr.addColorStop(0, 'rgba(226,241,255,.9)'); gr.addColorStop(1, 'rgba(226,241,255,0)'); c.fillStyle = gr;
    c.beginPath(); c.moveTo(x - ez * .06, z - ex * .06); c.lineTo(x + ex * L - ez * .35, z + ez * L - ex * .35); c.lineTo(x + ex * L + ez * .35, z + ez * L + ex * .35); c.lineTo(x + ez * .06, z + ex * .06); c.fill(); });
  c.restore();
}

function przyrzady(c, w, h, G) {
  const p = G.poza, wol = p.dok === 0, blisko = p.odl < 40, W = 232, x = w - W - 12; let y = 14;
  const wi = [['PORT', p.odl < -.05 ? 'za portem' : Math.abs(p.odl).toFixed(p.odl < 10 ? 2 : 1) + ' m', p.odl < -.05 ? false : null], ['BOK', p.bok.toFixed(2) + ' m', p.bok < .08], ['SKOS', p.skos.toFixed(1) + '°', p.skos < 4], ['ZBLIŻANIE', p.zbl.toFixed(2) + ' m/s', !wol || (p.zbl >= .03 && p.zbl <= .3)], ['OBRÓT', p.obrot.toFixed(1) + ' °/s', Math.abs(p.obrot) < 1], ['AZOT', G.azot() == null ? 'brak' : G.azot().toFixed(0) + ' bar', G.azot() == null || G.azot() < 35 ? false : null]];
  c.fillStyle = '#0b1016d8'; c.beginPath(); c.roundRect(x, y, W, wi.length * 25 + 14, 6); c.fill(); y += 25;
  for (const [n, t, ok] of wi) { c.font = '14px Bahnschrift, sans-serif'; c.textAlign = 'left'; c.fillStyle = '#98a2ab'; c.fillText(n, x + 14, y); c.textAlign = 'right'; c.font = '600 17px Bahnschrift, sans-serif'; c.fillStyle = ok == null ? '#e6e2d6' : ok ? '#7fce8a' : blisko || n === 'AZOT' ? '#f2a93b' : '#e6e2d6'; c.fillText(t, x + W - 14, y); y += 25; }
  if (!wol) { c.textAlign = 'center'; c.font = '600 24px Bahnschrift, sans-serif'; c.fillStyle = '#7fce8a'; c.fillText(p.dok === 1 ? 'Zatrzaski chwyciły. Pierścień ściąga statek.' : 'Połączenie sztywne', w / 2, 96); }
}
