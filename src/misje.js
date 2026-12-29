// Misje: kroki z warunkiem `gdy` (dostaje G z gra.js). `at` podświetla moduł, `ref` element panelu, `typ` pozycję składu.
const jest = t => G => G.moduly(t).length > 0;
const wpiety = (t, port, rodz, cis) => G => G.moduly(t).some(m => { const l = G.linia((m.ports || {})[port]); return l && l.kind === rodz && (!cis || (l.pressure || 'low') === cis); });
const syg = (n, od = .5, do_ = 1e18) => G => { const v = G.v(n); return v > od && v < do_; };
const kazdy = (...w) => G => w.every(f => f(G));
const poz = (t, el) => G => G.moduly(t).some(m => G.wlaczone(m.id + ':' + el));
const gaz = cis => G => G.plik.lines.some(l => l.kind === 'gas' && l.pressure === cis);

const DOKOWANIE = [
  {t: 'Podejdź do portu stacji', say: 'Port stacji jest na jej tylnym końcu, a twój pierścień dokujący na dachu kokpitu. Do portu podchodzisz więc dachem, z dziobem w dół.',
   hint: 'M: widok lotu. W S A D: przesuw, Q i E: obrót. Podejdź na mniej niż 15 m. Czas przyspieszysz klawiszem T.', lot: true, gdy: G => G.poza.odl < 15 && G.poza.odl > 0 && G.poza.bok < 8},
  {t: 'Ustaw dach do portu', say: 'Zatrzaski chwycą tylko statek ustawiony równo: skos do 4°, bok do 8 cm. Zielona oś wychodzi z portu stacji. Pierścień ma na niej leżeć.',
   hint: 'Q albo E, aż SKOS spadnie poniżej 4°. Potem przesuwaj statek, aż BOK zejdzie poniżej 0,08 m. Zatrzymaj się tak na 2 sekundy. Shift: krótkie, lekkie pchnięcia.', lot: true, trzymaj: 2, gdy: G => G.poza.skos < 4 && G.poza.bok < .08 && G.poza.odl > 0 && Math.abs(G.poza.obrot) < 1 && G.poza.zbl < .3},
  {t: 'Dosuń się i zadokuj', say: 'Dobra prędkość to 0,1 m/s. Powyżej 0,3 m/s pierścienie się odbiją, a poniżej 0,03 m/s zatrzaski się nie zamkną.',
   hint: 'Lekko pchnij statek w stronę stacji. BOK poprawiaj klawiszami W i S, a SKOS klawiszami Q i E. Zielone liczby mieszczą się w granicach.', lot: true, gdy: G => G.poza.dok === 2},
];

const MISJE = {
  zero: {nazwa: 'Od pustego kadłuba', opis: 'Prąd, światło, awaria, azot i dysze. Na końcu lecisz do stacji.', czas: '18 kroków', statek: 'empty_ship', start: [-38, 3, -20], kroki: [
    {t: 'Zapal światło awaryjne', say: 'Widzisz statek w przekroju. Góra to lewa ściana, dół to prawa, a między nimi jest korytarz. W kadłubie jest na razie tylko moduł oświetlenia z małą baterią.',
     hint: 'Kliknij moduł ŚWIATŁO, a na panelu po prawej włącz ŚWIATŁO.', at: 'light1', ref: 'light1:power', gdy: syg('lighting.on_battery')},
    {t: 'Wstaw akumulator', say: 'Czerwone światło bierze prąd z baterii awaryjnej, która starcza na ok. godzinę. Statek potrzebuje prawdziwego źródła.',
     hint: 'W składzie po lewej wybierz AKUMULATOR i kliknij wolne miejsce pod podłogą (na samym dole).', typ: 'battery_1500wh', gdy: jest('battery_1500wh')},
    {t: 'Podłącz go do szyny', say: 'Pomarańczowe linie u góry to szyny prądowe E1 i E2. Biegną przez cały statek i każde urządzenie może się w nie wpiąć.',
     hint: 'Przeciągnij kabel od pomarańczowego gniazda akumulatora do linii E1. Możesz też kliknąć gniazdo, a potem linię.', typAt: 'battery_1500wh', gdy: G => G.moduly('battery_1500wh').some(m => (m.ports || {}).power === 'E1'),
     pomoc: G => G.moduly('battery_1500wh').some(m => (m.ports || {}).power === 'E2') && 'Akumulator jest w E2, a światło w E1. Przełóż kabel do E1.'},
    {t: 'Włącz akumulator i szynę', say: 'Akumulator ma swój wyłącznik i szyna ma swój. Dopóki jeden z nich jest otwarty, prąd nie płynie.',
     hint: 'Kliknij akumulator i włącz AKUMULATOR. Potem kliknij linię E1 i włącz szynę.', typAt: 'battery_1500wh', at: 'line:E1', gdy: syg('bus.E1.volts', 20)},
    {t: 'Oświetl cały statek', say: 'Każda sekcja ma własny przełącznik. Zimna żarówka przez chwilę bierze dużo więcej prądu niż rozgrzana, więc włączaj je po kolei.',
     hint: 'Moduł ŚWIATŁO: włącz wszystkie sekcje i KOKPIT.', at: 'light1', gdy: G => [1, 2, 3, 4, 5, 6].every(i => G.v(`light.s${i}.lit`) > .5)},
    {t: 'Coś zgasło', say: 'Zwarcie w module oświetlenia. Bezpiecznik odciął go w ułamku sekundy, dlatego szyna i akumulator działają dalej.',
     hint: 'Otwórz moduł ŚWIATŁO, sprawdź go TESTEREM i wymień to, co znajdzie.', at: 'light1', psuj: ['load.light1:load', 'short'], gdy: G => G.zepsute && G.usterki('light1') === ''},
    {t: 'Wciśnij bezpiecznik', say: 'Część jest nowa, ale wybity bezpiecznik sam nie wraca. Ktoś musi go wcisnąć i sprawdzić, czy trzyma.',
     hint: 'Moduł ŚWIATŁO: bezpiecznik oznaczony WYBITY.', at: 'light1', ref: 'light1:breaker', gdy: syg('light.s1.lit')},
    {t: 'Połóż dwie rury na azot', say: 'Żeby lecieć, statek wyrzuca zimny azot przez dysze. W butli gaz ma 200 barów, a dysze chcą 15, więc potrzebne są dwie rury.',
     hint: 'W składzie wybierz RURA 200 BAR i kliknij podświetlony kanał. Tak samo połóż RURĘ 15 BAR.', typ: 'rura:gas:high', gdy: kazdy(gaz('high'), gaz('low'))},
    {t: 'Wstaw butlę z azotem', say: 'Butla 80 litrów. Zawór przy niej otwiera silniczek, więc potrzebuje też prądu.',
     hint: 'BUTLA AZOTU pod podłogę. Gniazdo gazu wepnij w rurę 200 bar, a zasilanie w E1.', typ: 'tank_n2_80l', typAt: 'tank_n2_80l', gdy: kazdy(wpiety('tank_n2_80l', 'out', 'gas', 'high'), wpiety('tank_n2_80l', 'power', 'power'))},
    {t: 'Zamontuj reduktor', say: 'Reduktor zamienia 200 barów na 15. Jego wejście i wyjście muszą trafić w różne rury.',
     hint: 'REDUKTOR w szafę. IN do rury 200 bar, OUT do rury 15 bar.', typ: 'regulator_15bar', typAt: 'regulator_15bar', gdy: kazdy(wpiety('regulator_15bar', 'in', 'gas', 'high'), wpiety('regulator_15bar', 'out', 'gas', 'low'))},
    {t: 'Puść gaz', say: 'Butla ma dwa zawory jeden za drugim: ręczne pokrętło i zawór z silniczkiem. Gaz przejdzie dopiero wtedy, gdy oba są otwarte.',
     hint: 'Butla: POKRĘTŁO i ZAWÓR ZBIORNIKA. Reduktor: REDUKTOR. W rurze 15 bar ma pojawić się ciśnienie.', typAt: 'tank_n2_80l', gdy: G => G.plik.lines.some(l => l.kind === 'gas' && l.pressure !== 'high' && G.v(`node.${l.id}.bar`) > 12)},
    {t: 'Załóż cztery bloki dysz', say: 'Bloki siedzą na zewnątrz kadłuba: nad nim, pod nim i po bokach. Razem pchają statek w każdą stronę i obracają go.',
     hint: 'BLOK DYSZ: kliknij kolejno cztery mocowania przy rufie. Na zewnątrz węże podłączają się same do rury 15 bar.', typ: 'rcs_quad', gdy: G => G.moduly('rcs_quad').length >= 4},
    {t: 'Uruchom sterownik dysz', say: 'Sterownik otwiera zawory dysz. Grzałki trzymają je powyżej 5 °C, bo zimny zawór zamarza.',
     hint: 'STEROWNIK DYSZ w szafę, zasilanie z E1. Włącz ZASIL. i GRZAŁKI DYSZ, a WŁĄCZONY zostaw włączony.', typ: 'rcs_driver', typAt: 'rcs_driver', gdy: G => G.moduly('rcs_driver').some(m => ['power', 'ring', 'heaters'].every(e => G.wlaczone(m.id + ':' + e)))},
    {t: 'Zamontuj drążki', say: 'Lewy drążek przesuwa statek, prawy go obraca. Bez nich nie masz czym sterować.',
     hint: 'DRĄŻEK PRZESUWU i DRĄŻEK OBROTU na wsporniki w kokpicie (prawa strona korytarza).', typ: 'translation_controller', gdy: kazdy(jest('translation_controller'), jest('rotation_controller'))},
    {t: 'Żyroskopy i autopilot', say: 'W kosmosie nic samo nie hamuje: raz obrócony statek obraca się dalej. Autopilot na PRĘDK. zatrzyma obrót po puszczeniu drążka, ale musi wiedzieć od żyroskopów, że statek się kręci.',
     hint: 'Oba moduły w szafy, zasilanie z E1, włącz. Po rozpędzeniu żyroskopów (ok. 30 s, T przyspiesza) ustaw autopilot na PRĘDK.', typ: 'gyro_package', typ2: 'autopilot_unit', gdy: kazdy(syg('gyros.ready'), syg('autopilot.active_mode', 1.5, 2.5))},
    ...DOKOWANIE]},
  dok: {nazwa: 'Dokowanie', opis: 'Gotowy statek 26 m od portu. Od razu lecisz.', czas: '3 kroki', statek: 'stage_stage4', start: [-38, 3, -20], gotowy: true, kroki: DOKOWANIE},
  awaria: {nazwa: 'Zacięta dysza', opis: 'W drodze do stacji jedna dysza otwiera się i nie chce się zamknąć.', czas: '7 kroków', statek: 'stage_stage4', start: [-38, 3, -20], gotowy: true, kroki: [
    {t: 'Leć w stronę stacji', say: 'Zwykłe podejście do portu, 26 metrów. Statek jest sprawny, a butla pełna.', hint: 'D rozpędza statek w prawo. Podejdź na mniej niż 23 m.', lot: true, gdy: G => G.poza.odl < 23},
    {t: 'Dysza się nie zamyka', say: 'Zawór jednej z dysz zaciął się w pozycji otwartej. Ucieka azot, a statek sam przyspiesza. Przełącznik sterownika nie pomoże, bo zawór już go nie słucha.',
     hint: 'Odetnij gaz: M, moduł REDUKTOR, wyłącz REDUKTOR.', typAt: 'regulator_15bar', psuj: ['thruster.q_top:-X', 'stuck_open'], gdy: syg('node.G2.bar', -1, 3)},
    {t: 'Znajdź i wymień blok', say: 'Bez gazu dysza ucichła, ale statek leci dalej z tą prędkością, którą mu nadała. Usterka jest w jednym z czterech bloków na zewnątrz kadłuba.',
     hint: 'Klikaj bloki DYSZE i sprawdzaj je testerem. Zepsuty wymień na nową część.', typAt: 'rcs_quad', gdy: G => G.zepsute && G.usterki('q_top') === ''},
    {t: 'Puść gaz z powrotem', say: 'Teraz sprawdź naprawę. Jeśli dysza dalej jest zacięta, usłyszysz ją od razu.', hint: 'Moduł REDUKTOR: włącz REDUKTOR.', typAt: 'regulator_15bar', gdy: syg('node.G2.bar', 12)},
    ...DOKOWANIE]},
  wolna: {nazwa: 'Swobodna budowa', opis: 'Statek z powietrzem, chłodzeniem i zapasowym prądem. Przebudowuj go i psuj.', czas: 'bez celu', statek: 'stage_build', start: [-38, 3, -20], gotowy: true, kroki: []},
};

// Skład: typ modułu, nazwa na liście.
const SKLAD = [
  ['Rury i kable', [['rura:power', 'SZYNA PRĄDOWA'], ['rura:gas:high', 'RURA 200 BAR'], ['rura:gas:low', 'RURA 15 BAR'], ['rura:coolant', 'RURA CHŁODZENIA']]],
  ['Prąd', [['battery_1500wh', 'AKUMULATOR'], ['bus_select_8', 'ROZDZIELNIA'], ['fuel_cell_600w', 'OGNIWO PALIWOWE'], ['lighting_unit', 'OŚWIETLENIE']]],
  ['Azot i dysze', [['tank_n2_80l', 'BUTLA AZOTU'], ['regulator_15bar', 'REDUKTOR 15 BAR'], ['relief_20bar', 'ZAWÓR NADMIAROWY'], ['valve_8mm', 'ZAWÓR ODCINAJĄCY'], ['rcs_quad', 'BLOK DYSZ'], ['rcs_driver', 'STEROWNIK DYSZ']]],
  ['Lot', [['translation_controller', 'DRĄŻEK PRZESUWU'], ['rotation_controller', 'DRĄŻEK OBROTU'], ['gyro_package', 'ŻYROSKOPY'], ['autopilot_unit', 'AUTOPILOT'], ['radar_unit', 'RADAR']]],
  ['Powietrze i ciepło', [['tank_o2_80l', 'BUTLA TLENU'], ['regulator_7bar', 'REDUKTOR 7 BAR'], ['cabin_regulator', 'REGULATOR KABINY'], ['co2_scrubber', 'POCHŁANIACZ CO₂'], ['glycol_pump', 'POMPA CHŁODZENIA'], ['radiator_panel', 'RADIATOR']]],
  ['Alarmy', [['caution_panel', 'TABLICA ALARMÓW']]],
];
