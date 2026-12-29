// Przechodzi misję "Od pustego kadłuba" kliknięciami, tak jak gracz. Lot do portu sprawdza osobno tests/lot.js.
(async () => {
  const P = await require('./przegladarka.js')({misja: 'zero'}); let kod = 0; const Z = process.argv[2];
  const krok = () => P.js('G.krok?G.krok.t:null'), rys = (x, y) => P.js(`(()=>{const b=document.getElementById('duzy').getBoundingClientRect(),u=G.uklad;return [b.left+u.ox+(${x})*u.s,b.top+u.oy+(${y})*u.s]})()`);
  const srodek = id => P.js(`(()=>{const r=miejsce('${id}');return [r.x+r.w/2,r.y+r.h/2]})()`);
  const klikR = async p => P.klik(...await rys(...p));
  const dom = async (sel, tekst) => { const r = await P.js(`(()=>{const e=[...document.querySelectorAll('${sel}')].find(e=>${tekst ? `e.textContent.includes('${tekst}')` : 'true'});if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); if (!r) throw new Error('brak ' + sel + ' ' + tekst); await P.klik(...r); };
  const postaw = async (nazwa, slot) => { await dom('.poz', nazwa); await klikR(await srodek(slot)); };
  const rura = async (nazwa, band) => { await dom('.poz', nazwa); await klikR(await P.js(`[LX+300,WIERSZE.${band}.y+20]`)); };
  const wybierz = async typ => klikR(await P.js(`(()=>{const m=G.moduly('${typ}')[0],r=miejsce(m.slot);return [r.x+r.w*.4,r.y+r.h/2]})()`));
  const kabel = async (typ, port, linia) => { const a = await P.js(`(()=>{const m=G.moduly('${typ}')[0],g=gniazdaPortow(G,m).find(g=>g.id==='${port}');return [g.x,g.y]})()`), b = await P.js(`[LX+200,liniaY(G.linia('${linia}'))]`), p = await rys(...a), q = await rys(...b);
    await P.cdp('Input.dispatchMouseEvent', {type: 'mouseMoved', x: p[0], y: p[1]}); await P.mysz('mousePressed', ...p); for (let i = 1; i < 6; i++) await P.mysz('mouseMoved', p[0] + (q[0] - p[0]) * i / 5, p[1] + (q[1] - p[1]) * i / 5); await P.mysz('mouseReleased', ...q); await P.spij(60); };
  const element = async id => { if (await P.js(`(()=>{const e=document.querySelector('.wiersz[data-ref$=":${id}"] button');return e.classList.contains('dzw')&&e.classList.contains('wl')})()`)) return; await dom(`.wiersz[data-ref$=":${id}"] button`); };
  const dalej = async (stary, ms) => { if (!await P.az(`(G.krok?G.krok.t:null)!==${JSON.stringify(stary)}`, ms)) throw new Error('nie przeszło: ' + stary + ' ' + await P.js(`document.getElementById('komunikat').textContent`)); console.log('ok', stary); };
  try {
    if (!await P.az(`!!(window.G&&G.krok)`, 40000)) throw new Error('nie wystartowała');
    const R = [
      async () => { await wybierz('lighting_unit'); await element('power'); },
      async () => postaw('AKUMULATOR', 'floor.2'),
      async () => kabel('battery_1500wh', 'power', 'E1'),
      async () => { await wybierz('battery_1500wh'); await element('switch'); await klikR(await P.js(`[LX+30,liniaY(G.linia('E1'))]`)); await element('switch'); },
      async () => { await wybierz('lighting_unit'); for (let i = 1; i < 7; i++) await element('light_s' + i); },
      async () => { await P.spij(500); await P.zdjecie('build/k6.png'); await wybierz('lighting_unit'); await dom('#panel .przyc', 'Sprawdź testerem'); await dom('#panel .przyc', 'Wymień'); },
      async () => element('breaker'),
      async () => { await rura('RURA 200 BAR', 'M3'); await rura('RURA 15 BAR', 'M3'); },
      async () => { await postaw('BUTLA AZOTU', 'floor.3'); await kabel('tank_n2_80l', 'out', 'G1'); await kabel('tank_n2_80l', 'power', 'E1'); },
      async () => { await postaw('REDUKTOR 15 BAR', 'left.3.mid/a'); await kabel('regulator_15bar', 'in', 'G1'); await kabel('regulator_15bar', 'out', 'G2'); },
      async () => { await wybierz('tank_n2_80l'); await element('hand_valve'); await element('valve'); await wybierz('regulator_15bar'); await element('shutoff'); },
      async () => { await dom('.poz', 'BLOK DYSZ'); for (const k of ['top', 'left', 'bottom', 'right']) await klikR(await srodek('rcs.aft.' + k)); },
      async () => { await postaw('STEROWNIK DYSZ', 'left.2.mid'); await kabel('rcs_driver', 'power', 'E1'); for (const e of ['power', 'ring', 'heaters']) await element(e); },
      async () => { await postaw('DRĄŻEK PRZESUWU', 'stick.left'); await postaw('DRĄŻEK OBROTU', 'stick.right'); },
      async () => { await postaw('ŻYROSKOPY', 'left.4.mid'); await kabel('gyro_package', 'power', 'E1'); await element('power'); await postaw('AUTOPILOT', 'right.5.mid'); await kabel('autopilot_unit', 'power', 'E1'); await element('power'); await dom('.wiersz[data-ref$=":mode"] button:last-child'); await dom('.wiersz[data-ref$=":mode"] button:last-child'); await dom('#pasek .przyc', '×5'); },
    ];
    for (const r of R) { const k = await krok(); await r(); await dalej(k, 12000); }
    await P.zdjecie('build/k15.png');
    await P.klawisz('KeyM', 50); await P.klawisz('KeyD', 1500); const v = await P.js('[G.poza.vx,G.poza.vz,G.lotDuzy]'); console.log('po D', v); if (!(v[0] > .05)) throw new Error('D nie pcha');
    await P.klawisz('KeyE', 1200); console.log('kąt', await P.js('G.poza.kat*57.3')); await P.zdjecie('build/k16.png');
    await P.js(`S.item('ap1:mode',0);S.place(-14,2.38,-90)`); await dalej('Podejdź do portu stacji', 5000); await dalej('Ustaw dach do portu', 12000);
    await P.klawisz('KeyD', 2200); console.log('po D', await P.js('[G.poza.vx,G.poza.vz,G.tempo,G.azot(),S.get("node.G2.bar"),S.get("rcs.group.A.cold"),[...klaw].join()]')); await P.klawisz('KeyT', 30); await dalej('Dosuń się i zadokuj', 25000); await P.zdjecie('build/k18.png'); console.log(await P.js(`document.getElementById('misja').textContent`));
    await dom('#pasek .przyc', 'Odcumuj'); if (!await P.az('G.poza.dok===0&&G.poza.odl>.3', 15000)) throw new Error('nie odcumował'); console.log('ok odcumowanie');
  } catch (e) { kod = 1; console.log('BŁĄD', e.message, '| krok:', await krok()); await P.zdjecie('build/blad.png'); }
  if (P.bledy.length) { kod = 1; console.log(P.bledy); } await P.koniec(); process.exit(kod);
})();
