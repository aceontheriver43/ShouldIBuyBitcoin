# Test wyniku „Atrakcyjność historyczna” na historii (metodologia 1.1)

Wykonano: **16.12.2026**. Skrypty: `nowa/scripts/backtest/run.js` (silnik strony w przeglądarce headless, `SIB.evalAt`) i `analyze.py`. Odtworzenie:

```
cd nowa && python3 -m http.server 8765 &
node scripts/backtest/run.js http://localhost:8765/ /tmp/out.json
python3 scripts/backtest/analyze.py /tmp/out.json
```

## Założenia

- Każdy dzień od **2015-01-01 do 2026-12-15** (4 367 dni z wynikiem) policzony **tylko z danych dostępnych tego dnia**: zamknięcie Bitstamp, ATH do tego dnia, średnie 200D/200W z przeszłości, Puell z okna 365 dni kończącego się tego dnia, F&G z tego dnia (od 2018-02-01; wcześniej brak – kompletność 77%).
- Ceny przyszłe służą **wyłącznie** do oceny (zmiana ceny po 90 i 365 dniach).
- Wynik „Ryzyko” **nie jest testowany** – brak darmowej historii wejść (patrz METHODOLOGY.md).
- Okres rozwojowy: 2015–2019. Okres walidacyjny: 2020–2026. Wagi **nie były** dopasowywane do żadnego z okresów (pochodzą z wersji 1.0).
- Żadnych zmyślonych danych; brakujące dni = brak wyniku.
- Kontrola spójności: Puell liczony w przeglądarce = Puell w `metrics_hist.json` (3 240 dni, maks. różnica 0).

## Wyniki: zmiana ceny BTC po 365 dniach wg wyniku z dnia odczytu

| Wynik | Okres rozwojowy 2015–2019 | Okres walidacyjny 2020–2026 | Całość |
|---|---|---|---|
| 75–100 | mediana +126%, 100% dni na plusie (n=774) | +122%, 93% (n=485) | +124%, 97% (n=1 259) |
| 60–74 | +63%, 91% (n=491) | +143%, 84% (n=433) | +117%, 88% (n=924) |
| 40–59 | −2%, 49% (n=213) | −16%, 44% (n=573) | −13%, 46% (n=786) |
| 0–39 | **+77%, 72%** (n=348) | −20%, 33% (n=685) | −7%, 46% (n=1 033) |

Po 90 dniach różnice są dużo słabsze (np. 75–100: mediana +18%, 70% dni na plusie; 0–39: +4%, 55%).

Korelacja wyniku ze zmianą ceny po 365 dniach: **−0,06** w latach 2015–2019, **0,49** w latach 2020–2026.

## Interpretacja

- **Wysokie wyniki** historycznie poprzedzały wzrosty w horyzoncie roku, ale **przychodziły za wcześnie**: 2018 – wynik ≥ 75 od 10.08.2018 przy 6 140 USD, dołek 3 180 USD (−48%) w grudniu; 2019/2020 – od 25.09.2019 przy 8 432 USD, krach covidowy do 4 842 USD (−43%); 2022 – od 9.05.2022 przy 30 082 USD, dołek 15 766 USD (−48%) w listopadzie.
- **Niskie wyniki nie wskazywały szczytu**: 23.02.2017–15.01.2018 wynik ≤ 25 prawie bez przerwy, a cena wzrosła z 1 188 do 19 188 USD; 30.11.2020–11.05.2021 podobnie (19 700 → 63 564 USD). Dopiero w walidacji niskie wyniki szły w parze ze słabszym rokiem.
- **Wynik nie jest „wskaźnikiem szczytu”.** W fazie hossy jest niski przez wiele miesięcy.
- **Mała próba:** dni się nakładają; niezależnych epizodów jest kilka. Wnioski statystyczne są bardzo ograniczone.

## Fałszywe sygnały i opóźnienia (epizody wyniku ≥ 75)

| Start | Koniec | Dni | Cena na starcie | Dalszy spadek do minimum | Zmiana po 365 dniach |
|---|---|---:|---:|---:|---:|
| 2015-01-01 | 2016-05-27 | 513 | 314 | −45% | +38% |
| 2016-08-02 | 2016-09-02 | 32 | 540 | 0% | +401% |
| 2018-08-10 | 2019-05-02 | 266 | 6 140 | −48% | +84% |
| 2019-09-25 | 2020-01-06 | 104 | 8 432 | −43% | +27% |
| 2020-03-08 | 2020-07-19 | 134 | 8 034 | −40% | +553% |
| 2022-05-09 | 2023-03-16 | 312 | 30 082 | −48% | −8% |
| 2023-05-12 | 2023-06-19 | 39 | 26 811 | −6% | +127% |
| 2023-08-17 | 2023-10-16 | 61 | 26 642 | −6% | +121% |
| 2026 (kilka) | trwa | – | 64 000–75 700 | do −43% (do 5.12.2026) | brak danych |

## Wrażliwość

- **Wagi ±20%** (każda osobno): średnia zmiana wyniku 0,5–0,9 pkt, maks. 2–4 pkt.
- **Brak jednego wejścia** (waga 0): średnia zmiana 2,7–5,7 pkt, maks. 10–25 pkt (największy wpływ: spadek od ATH i Puell). Bez Puell albo spadku w 167 dniach 2015 r. wynik znika (kompletność < 60%).

## Fazy

Reguły dzienne: 242 zmiany fazy w 12 lat (przeskoki przy progach F&G ≤ 25 i Puell ≤ 0,6). Po wymogu 14 dni z rzędu: 31 zmian – to wersja pokazywana w module „Faza rynku w czasie”. Faza „Dystrybucja” trwała zawsze krócej niż 14 dni, więc w historii potwierdzonej nie występuje.

## Ograniczenia testu

- Bitstamp jako jedno źródło ceny (lata 2011–2013 z niską płynnością nie są testowane).
- F&G przed 2018 nie istnieje – wcześniejsze wyniki mają inną konstrukcję (4 z 5 wejść).
- Puell to szacunek.
- Brak kosztów, podatków i poślizgu – test nie jest symulacją strategii inwestycyjnej.
- Nie testowano metodologii 1.0 (dane Coin Metrics usunięte z powodów licencyjnych).
