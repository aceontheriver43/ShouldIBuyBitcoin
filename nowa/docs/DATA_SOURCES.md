# Źródła danych

Stan na 16 grudnia 2026. „Auto” znaczy, że dane pobiera workflow GitHub Actions co godzinę (`update-and-deploy.yml`, cron `17 * * * *`).

| Dane | Źródło | Tryb | Licencja / warunki | Plik |
|---|---|---|---|---|
| Cena BTC/USD, zmiana 24h | Bitstamp API | auto | publiczne API | `data/state.json` |
| Kurs USD/PLN | NBP API | auto | publiczne, bez ograniczeń | `data/state.json` |
| Fear & Greed | alternative.me | auto | wymagany podpis źródła przy danych | `state.json`, `metrics_hist.json` (kolumna `fng`) |
| MVRV, NUPL, cena realizowana, Puell, emisja | Coin Metrics Community API | auto | **CC BY-NC 4.0 – bez użytku komercyjnego** | `data/metrics.json`, `metrics_hist.json` |
| Stopy Fed, spread HY, CPI (seria) | FRED (St. Louis Fed) | auto | publiczne; podpis źródła | `data/metrics.json` |
| Opłaty, mempool | mempool.space | auto | publiczne API | `state.json` |
| Historia ceny | dane własne z `history.json` | auto | – | `data/history.json` |
| Przepływy ETF | ręcznie | **ręczne** | – | `state.json` |
| Open interest, funding | ręcznie | **ręczne** | – | `state.json` |
| Strategy (MSTR) | ręcznie | **ręczne** | – | `state.json` |
| CPI (wartość w ocenie ryzyka) | ręcznie, źródło prasowe | **ręczne** | zalecana zmiana na BLS/FRED | `state.json` |
| ATH, MA200w | ręcznie + przeliczenie | mieszane | – | `state.json` |
| Wideo ekspertów | RSS YouTube | auto | tylko tytuł, link, miniatura | `data/experts*.json` |
| Aktualności | RSS wydawców | auto | tylko tytuł i link | `data/news.json` |
| Kalendarz | federalreserve.gov, bls.gov | ręcznie raz w roku | dane publiczne | `data/events.json` |

## Warstwa danych (nowe w beta-p0)

- `metrics_hist.json` – dzienne serie MVRV, Puell i F&G od 2018-02-01 w układzie kolumnowym (`d0`, `d1`, tablice wartości). Puell liczony z kroczącego okna 365 dni kończącego się danego dnia, więc bez zaglądania w przyszłość.
- `daily.json` – jedna migawka na dzień UTC (max 400): surowe wartości i daty, bez wyliczonych ocen. Z tego Brief liczy „co się zmieniło”.
- `data_status.json` – wiek każdego źródła i próg świeżości. Centrum statusu (stopka „Status danych” albo `#status`) pokazuje: świeże / nieaktualne / błąd.

## Nieaktualne dane

Silnik pomija wskaźnik, gdy jest starszy niż jego próg, i obniża kompletność. Poniżej 60% kompletności ocena nie jest pokazywana jako pewna. Centrum statusu pokazuje, który element się zestarzał. Brief mówi wprost, gdy nic istotnego się nie zmieniło.

## Do zrobienia

1. Zastąpić ręczne CPI serią z FRED (dostępna automatycznie).
2. Przy wersji płatnej: licencja Coin Metrics albo inne źródło on-chain.
3. Podpis „alternative.me” przy samej wartości F&G, nie tylko w stopce.
4. Przypomnienie w `data_status.json` o ręcznych polach starszych niż 7 dni (już liczone, warto dodać powiadomienie e‑mail z GitHub Actions).
