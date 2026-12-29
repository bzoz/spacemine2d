// Pilot ze skryptu: gotowy statek leci z miejsca startu misji do portu tymi samymi pchnięciami, które ma gracz.
require('./sim.js')().then(S => {
  const f = JSON.parse(S.file('ships/stage_stage4.json')); S.build(JSON.stringify(f), 0); S.place(-38, 3, -20);
  for (const r of f.switched_on) { const [a, v] = r.split('='); S.item(a, v ? +v : 1); } S.advance(42000); S.item('ap1:mode', 2); S.place(-38, 3, -20);
  const zero = S.get('node.tank1:vol.bar'); let t = 0, naj = 0;
  for (; t < 600; t += .1) {
    const p = S.pose(); if (p[6] === 2) break; if (p[6]) { S.stick(0, 0, 0, 1); S.advance(100); continue; }
    const kat = ((p[2] * 57.3 + 90 + 540) % 360) - 180, rx = p[0] + 2.38 * Math.cos(p[2]) - 1.555 * Math.sin(p[2]), rz = p[1] + 2.38 * Math.sin(p[2]) + 1.555 * Math.cos(p[2]);
    const d = p[14] - rx, ez = p[15] - rz, prosto = Math.abs(kat) < 3.5;
    const vx = !prosto || (d < 6 && Math.abs(ez) > .06) ? 0 : d > 8 ? .5 : .1, vz = Math.max(-.3, Math.min(.3, ez * .4));
    const st = (e, m) => Math.abs(e) > m ? Math.sign(e) : 0; naj = Math.max(naj, p[17]);
    S.stick(st(vx - p[3], .025), st(vz - p[4], .015), Math.abs(kat) > 1.5 && Math.abs(p[5] + kat * .25) > .6 ? -Math.sign(kat + p[5] * 2.5) : 0, 1); S.advance(100);
  }
  const p = S.pose(); console.log(p[6] === 2 ? 'zadokowano' : 'NIE zadokowano', 't', t.toFixed(0), 's, azot', (zero - S.get('node.tank1:vol.bar')).toFixed(0), 'bar, odbicia', p[17], 'odmowa', p[11], p.slice(0, 11).map(x => +x.toFixed(2)).join(' '));
  process.exit(p[6] === 2 ? 0 : 1);
});
