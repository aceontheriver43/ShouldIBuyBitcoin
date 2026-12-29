# Metodologia wyników – wersja 1.2

Obowiązuje od **29.12.2026**. Wersja dla użytkowników: strona `nowa/metodologia/` („Jak liczymy?”, link pod wynikami i w stopce). Ten plik to wersja techniczna. Kod: `nowa/assets/sib-engine.js` (stałe `OPP`, `RISK`, funkcje `normalize`, `score`, `phase2`, `evalAt`), liczba wersji: stała `METHODOLOGY`.

## Zasady

1. Wyniki 0–100 **nie są** prawdopodobieństwem, prognozą ani rekomendacją.
2. Żadnego AI w liczeniu. Wszystkie wagi i progi są jawne i opisane.
3. Brak danych ≠ zero. Nieaktualne dane nie wchodzą do wyniku. Poniżej 60% kompletności wyniku nie pokazujemy.
4. Historia jest **przeliczana** bieżącą metodologią tylko z danych dostępnych danego dnia (`SIB.evalAt(src, asOf)`), a **zapisy dzienne** (`data/daily.json`) mają pole `methodology`. Na stronie te dwa rodzaje historii są opisane osobno.
5. Każda zmiana wag, progów albo listy wejść = nowy numer wersji i wpis w tabeli wersji (strona + ten plik + `CHANGELOG.md`).

## Wynik „Atrakcyjność historyczna” (`OPP`)

| id | Wejście | Waga | 0 pkt | 100 pkt | Maks. wiek (dni) | Źródło |
|---|---|---:|---:|---:|---:|---|
| drawdown | spadek od ATH, % | 20,0 | 0 | 80 | 2 | alternative.me + Bitstamp |
| fearGreed | Fear & Greed | 15,4 | 90 | 10 | 3 | alternative.me |
| puell | Puell Multiple (szacunek) | 13,9 | 4,0 | 0,4 | 14 | obliczenie własne |
| daysSinceAth | dni od ATH | 10,8 | 0 | 370 | 2 | obliczenie własne |
| vs200w | cena vs średnia 1400 dni, % | 7,6 | +150 | −30 | 14 | obliczenie własne |

Suma wag 67,7. Wynik = Σ(punkty × waga) / Σ(wagi dostępnych wejść). Kompletność = Σ(wagi dostępnych) / 67,7.

## Wynik „Ryzyko” (`RISK`)

| id | Wejście | Waga | 0 pkt | 100 pkt | Maks. wiek | Źródło |
|---|---|---:|---:|---:|---:|---|
| fedTrend | kierunek EFFR w 90 dni (−1/0/+1, próg 0,15 pp) | 16 | −1 | +1 | 60 | NY Fed |
| cpi | CPI-U r/r, % | 12 | 2 | 5 | 80 | BLS |
| vs200d | cena vs średnia 200 dni, % | 10 | +20 | −40 | 14 | obliczenie własne |
| strategyUnderwater | (1 − cena / średni koszt Strategy), % | 10 | −50 | +30 | 30 | strategy.com |

Suma wag 48.

## Normalizacja

`normalize(x, a0, a100) = clamp((x − a0) / (a100 − a0) × 100, 0, 100)` – liniowo, przycięte.

## Faza rynku (`phase2`)

| Faza | Reguła |
|---|---|
| bull (Hossa) | spadek < 20% |
| dist (Dystrybucja) | spadek ≤ 10% i ≥ 3 z 5 warunków szczytu: spadek ≤ 5%, F&G ≥ 85, Puell ≥ 3,5, cena ≥ +250% nad średnią 200W, 365–550 dni po halvingu |
| mixed (Niejednoznaczna) | spadek 20–40% albo brak danych |
| accum (Akumulacja) | spadek ≥ 40%, ≥ 365 dni od ATH oraz (F&G ≤ 25 lub Puell ≤ 0,6) |
| bear (Bessa) | pozostałe ze spadkiem ≥ 40% |

**Fazy potwierdzone** (moduł „Faza rynku w czasie”, `sib-brief.js` → `phaseRuns`): zmiana liczy się po 14 dniach z rzędu w nowej fazie. Dzienne reguły dały 242 zmiany w latach 2015–2026, potwierdzone – 31.

## Puell Multiple (szacunek własny)

`emisja_USD(d) = cena_zamknięcia(d) × nagroda_za_blok(d) × 144`, `Puell(d) = emisja_USD(d) / średnia(emisja_USD, 365 dni kończących się w d)`. Nagroda: 50 → 25 (2012-11-28) → 12,5 (2016-07-09) → 6,25 (2020-05-11) → 3,125 (2024-04-20) → 1,5625 (2028, data szacunkowa – zaktualizować przed halvingiem). Kod: `build_metrics.py` (`subsidy`, `issuance_from_prices`, `puell_series`), test: `test_build_metrics.py`.

Ograniczenia: teoretyczne 144 bloki/dzień zamiast faktycznych, bez opłat transakcyjnych. Korelacja z wersją Coin Metrics (2018–2026): 0,97.

## Czy dwa wyniki mierzą różne rzeczy

„Atrakcyjność” – położenie ceny w cyklu (głębokość i czas spadku, nastroje, przychody górników). „Ryzyko” – otoczenie (polityka monetarna, inflacja, krótszy trend, presja na największego firmowego posiadacza). Wspólny element: oba używają ceny (spadek/200W vs 200D/Strategy). Korelacji historycznej nie da się jeszcze policzyć, bo „Ryzyko” nie ma darmowej historii (EFFR z NY Fed – tylko ostatnie 200 dni w naszym zapytaniu; CPI – BLS ma historię, Strategy – ręcznie). Zadanie w backlogu: odtworzyć historię „Ryzyka” z BLS + pełnej historii EFFR i policzyć korelację.

## Historia wersji

| Wersja | Data | Zmiana | Powód |
|---|---|---|---|
| 1.2 | 29.12.2026 | maks. wiek CPI 45 → 80 dni; silnik wydzielony do `sib-engine.js` bez zmiany wzorów. Testy: regresja starego i nowego silnika na 3 253 dniach od 2018 r., 0 różnic w atrakcyjności i fazie; `nowa/tests/engine.test.mjs`; `nowa/scripts/test_engine_sync.py`. Wpływ: ryzyko w dniu zmiany 95 → 85, kompletność 75% → 100%; dawne zapisy w `daily.json` bez zmian | odczyt CPI ma datę 1. dnia miesiąca, którego dotyczy, i wychodzi w połowie następnego, więc najnowszy dostępny odczyt przekraczał 45 dni |
| 1.1 | 16.12.2026 | usunięte mvrv (waga 32,3), mvrvz, nupl, realizedPrice, etfFlow13d (20), hySpread (12), oiChange (12), funding (8); Puell własny; CPI z BLS, stopy z NY Fed; faza: MVRV → Puell; fazy potwierdzone 14 dni | licencje (LICENSE_AUDIT.md), decyzja właściciela z 16.12.2026 |
| 1.0 | do 15.12.2026 | pierwsza wersja (silnik `0.2.0-experimental`) | – |

Wartości zapisane przed 16.12.2026 w `daily.json` zostały oczyszczone z usuniętych wskaźników (licencja), więc przeliczenie ich dziś da wynik 1.1, nie 1.0.
