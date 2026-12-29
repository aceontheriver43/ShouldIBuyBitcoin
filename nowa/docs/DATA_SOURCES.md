# Źródła danych

Stan na **29 grudnia 2026** (metodologia 1.2). Licencje i warunki: [LICENSE_AUDIT.md](LICENSE_AUDIT.md). „Auto” = workflow `update-and-deploy.yml` co godzinę (cron `17 * * * *`) i przy każdym pushu na `main`.

| Dane | Źródło | Tryb | Status licencji | Plik |
|---|---|---|---|---|
| Cena BTC/USD, zmiana 24 h, 100 monet | alternative.me ticker | auto | 🟢 | `data/state.json`, `market_cache.json` |
| Fear & Greed (dziś i historia od 2018) | alternative.me | auto (historia 1×/dzień) | 🟢 podpis obok wartości | `state.json`, `metrics_hist.json` (`fng`) |
| Historia cen dziennych od 2011 | Bitstamp OHLC | auto | 🟡 | `data/history.json` |
| ATH, spadek, dni od ATH, średnie 200D/200W | obliczenie własne z `history.json` | auto | jak Bitstamp | `state.json` |
| Puell Multiple (szacunek) | obliczenie własne: cena × nagroda × 144 / średnia 365 dni | auto | jak Bitstamp | `metrics_auto.json`, `metrics_hist.json` (`puell`) |
| Wysokość bloku | mempool.space | auto | 🟡 | `state.json` (`chain`) |
| Kursy USD/EUR/PLN, cena złota | NBP | auto | 🟢 | `state.json`, `compare.json` |
| CPI-U r/r | BLS API v1 | auto, najwyżej co 6 h | 🟢 | `metrics_auto.json` |
| Kierunek stóp Fed (EFFR) | NY Fed Markets API | auto, najwyżej co 6 h | 🟢 | `metrics_auto.json` |
| Średni koszt BTC Strategy | strategy.com | **ręcznie** | 🟢 | `site.json` (`metrics`) |
| Filmy ekspertów | RSS YouTube | auto | 🟡 | `state.json` (`feeds`) |
| Tydzień ekspertów (rozdziały, jedno zdanie opisu) | RSS YouTube | auto | 🟡 | `week.json` |
| Aktualności, alerty bezpieczeństwa | RSS ~40 wydawców i instytucji | auto | 🟡 tylko tytuł + link | `news.json` |
| Kalendarz makro | federalreserve.gov, bls.gov | ręcznie 1×/rok | 🟢 | `events.json` |
| Historia potwierdzonych faz i uproszczone cykle | obliczenie własne (`build_home.mjs`) | auto | jak Bitstamp | `home.json` |
| Symulator „co by było gdyby” | Bitstamp + NBP (złoto, USD) | auto | 🟡/🟢 | `compare.json` |

## Wyłączone w wersji 1.1

Coin Metrics (MVRV, MVRV Z, NUPL, Realized Price), Farside (ETF), FRED/ICE (spread HY), CoinGlass (OI, funding), CoinGecko (alerty), strony HTML youtube.com (ID i opisy kanałów), Stooq (S&P 500), wartości przepisywane z artykułów i serwisów analitycznych. Szczegóły i powody: LICENSE_AUDIT.md.

## Warstwa danych

- `metrics_hist.json` – dzienne serie od 2018-02-01 w układzie kolumnowym (`d0`, `d1`, `puell`, `fng`). Bez zaglądania w przyszłość.
- `daily.json` – migawka na dzień UTC (maks. 400): surowe wartości z datami i numer metodologii (`methodology`).
- `data_status.json` – wiek źródeł i progi świeżości → centrum statusu (`#status`).
- `metrics_auto.json` – pamięć ostatnich poprawnych odczytów automatycznych i znacznik `checked.macro` (ogranicznik zapytań BLS).

## Nieaktualne i brakujące dane

Wskaźnik starszy niż jego próg nie wchodzi do wyniku i jest oznaczony „nieaktualne”. Poniżej 60% kompletności wyniku nie pokazujemy. Gdy źródło nie odpowiada, zostaje ostatni poprawny odczyt z jego datą – nigdy wartość wymyślona.
