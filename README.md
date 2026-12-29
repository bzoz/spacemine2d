# Spacemine 2D

Statek kosmiczny w przekroju. Wstawiasz moduły, prowadzisz kable i rury, włączasz wszystko po kolei, naprawiasz usterki, a potem lecisz tym statkiem do stacji. Wczesna próba (POC).

## Budowanie

```
python tools/buduj.py
```

Powstaje jeden plik, `build/spacemine2d.html`. Otwórz go w Chrome, Edge albo Firefoksie, serwer nie jest potrzebny.

Fizyka i dane modułów nie są częścią tego repozytorium. Skrypt bierze je z sąsiedniego katalogu `../spacemine`, a kompilator z `../emsdk`. Bez nich gra się nie zbuduje. Katalog `build/` zawiera te dane, dlatego git go pomija.

## Sterowanie

| Klawisz | Działanie |
|---|---|
| M | przekrój statku albo widok lotu |
| W S A D, strzałki | przesuwanie statku |
| Q, E | obrót |
| Shift | krótkie, lekkie pchnięcia |
| T | tempo czasu: ×1, ×5, ×20 |
| Esc | odłóż to, co trzymasz |

Gra zapisuje się sama co 5 sekund, osobno dla każdej misji. W menu wybierz „Graj dalej”.

Moduł bierzesz ze składu i klikasz podświetlone miejsce. Kabel przeciągasz od kolorowego gniazda do linii.

## Kod

- `src/most.cpp`: most do symulacji w C++. Trzyma też statek w płaszczyźnie orbity.
- `src/gra.js`: stan gry, budowanie, panele, mysz i klawisze.
- `src/statek.js`: rysunek przekroju. `src/lot.js`: widok lotu.
- `src/misje.js`: misje i skład.

## Testy

Potrzebują node (jest w emsdk) i Chrome:

- `node tests/lot.js`: pilot ze skryptu dolatuje do stacji i dokuje.
- `node tests/przejscie.js`: przechodzi pierwszą misję kliknięciami w Chrome bez okna.
- `node tests/awaria.js`: misja z zaciętą dyszą do końca naprawy.
- `node tests/zapis.js`: zapis i powrót do gry.
- `node tests/cisza.js`: podpowiedzi, gdy dysze nie działają.
- `node tests/zdjecia.js <misja> <plik.png>`: zrzut ekranu.

Naraz najwyżej dwa testy z Chrome: przy obciążonym komputerze gra zwalnia i testy na czas padają.
