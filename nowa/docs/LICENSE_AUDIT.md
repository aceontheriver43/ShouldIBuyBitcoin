# Audyt licencji danych i technologii

Stan na **16 grudnia 2026**. Warunki sprawdzone na oficjalnych stronach dostawców w tym dniu. To nie jest opinia prawna: przed startem płatnej wersji punkty 🟡 i każda decyzja sprzedażowa wymagają potwierdzenia u prawnika albo pisemnej zgody dostawcy.

Zasada projektu: **zero stałych kosztów subskrypcji** w becie, żadnych kluczy prywatnych w publicznym repozytorium, żadnego scrapingu stron ani kopiowania danych z serwisów konkurencji.

## Legenda

- 🟢 – użytek komercyjny dozwolony na publicznych warunkach (z podpisem, jeśli wymagany).
- 🟡 – warunki niejasne albo brak zapisów o użytku komercyjnym; działa w becie, przed sprzedażą potrzebne potwierdzenie.
- 🔴 – warunki zabraniają naszego użycia; **wyłączone** w metodologii 1.1.

Rozróżniamy: **dostęp** (czy wolno pobierać), **użytek komercyjny**, **wyświetlanie**, **przechowywanie** (cache w repozytorium), **redystrybucję** (udostępnianie surowych danych innym) i **wskaźniki pochodne** (liczby wyliczone z danych).

## Podsumowanie

| # | Dostawca / technologia | Do czego | Status | Działanie |
|---|---|---|---|---|
| 1 | alternative.me – ticker API | cena BTC na żywo, 100 monet | 🟢 | zostaje, podpis „alternative.me” |
| 2 | alternative.me – Fear & Greed | nastroje, historia od 2018 | 🟢 | zostaje, podpis obok wartości |
| 3 | Bitstamp – publiczne API OHLC | historia cen dziennych od 2011, ATH, średnie, Puell | 🟡 | zostaje w becie; zapytać Bitstamp o zgodę |
| 4 | mempool.space – API | wysokość bloku (zegar halvingu) | 🟡 | zostaje; łatwa zamiana na własny węzeł |
| 5 | NBP – API | kursy USD/EUR/PLN, cena złota | 🟢 | zostaje, podpis „nbp.pl” z datą |
| 6 | U.S. BLS – API v1 | inflacja CPI-U r/r | 🟢 | **nowe** (zamiast FRED) |
| 7 | New York Fed – Markets API | EFFR → kierunek stóp Fed | 🟢 | **nowe** (zamiast FRED), wymagany tekst o źródle |
| 8 | Obliczenia własne | Puell Multiple (szacunek), MA 200D/200W, spadek, dni od ATH | 🟢 | zostaje (wynika z p. 3) |
| 9 | strategy.com | średni koszt BTC spółki Strategy | 🟢 | zostaje, ręcznie z datą i linkiem |
| 10 | YouTube – RSS kanałów | tytuły i linki filmów ekspertów | 🟡 | zostaje (tylko RSS) |
| 11 | YouTube – miniatury i odtwarzacz | podgląd filmów | 🟡 | zostaje; odtwarzacz dopiero po zgodzie |
| 12 | RSS wydawców (~40 źródeł) | aktualności | 🟡 | zostaje: tylko tytuł + link |
| 13 | Chart.js | wykresy | 🟢 | MIT, licencja w repozytorium |
| 14 | Inter, Manrope | czcionki | 🟢 | SIL OFL, pliki licencji obok |
| 15 | GitHub Pages | hosting | 🟡 | beta OK; **przed sprzedażą przenieść** |
| 16 | Google Apps Script + Sheets | ankieta BETA, lista oczekujących | 🟢 | zostaje; limity niżej |
| 17 | Coin Metrics Community | MVRV, NUPL, Realized Price, MVRV Z, Puell | 🔴 | **wyłączone 16.12.2026** (decyzja właściciela) |
| 18 | Farside Investors | przepływy ETF | 🔴 | **wyłączone** |
| 19 | FRED / ICE BofA | spread HY, CPI, stopy | 🔴 | **wyłączone**, zastąpione BLS i NY Fed |
| 20 | CoinGlass (ręcznie przepisywane) | open interest, funding | 🔴 | **wyłączone** |
| 21 | CoinGecko – Demo API | cena do alertów w przeglądarce | 🟡→ | **zastąpione** alternative.me |
| 22 | Strony HTML youtube.com | ID kanału, opis kanału | 🔴 | **wyłączone** (regulamin YouTube) |
| 23 | Stooq (S&P 500) | symulator „co by było gdyby” | 🔴 | **wyłączone** do czasu licencji |
| 24 | Wartości z artykułów prasowych i serwisów analitycznych (thedailyscout, cryptoactu, forklog, lookintobitcoin, Glassnode przez prasę) | ręczne odczyty i „archiwum sygnalizatora” | 🔴 | **usunięte** ze strony i z danych |

Koszt miesięczny wszystkich źródeł w becie: **0 zł**.

## Karty źródeł (17 pól)

Pola: dostawca · URL · dane · funkcje zależne · licencja · koszt mies. · koszt roczny · darmowy użytek komercyjny · limity · podpis · przechowywanie · publikacja · redystrybucja · darmowe alternatywy · link do warunków · data weryfikacji · rekomendacja.

### 1. alternative.me – ticker API
- **URL:** `https://api.alternative.me/v2/ticker/`
- **Dane:** cena BTC (USD), zmiana 24 h, ceny 100 największych monet.
- **Funkcje:** cena na stronie głównej, portfel, alerty cenowe w przeglądarce, wynik „Atrakcyjność” (spadek od ATH).
- **Licencja:** strona API: darmowe, „commercial projects of any kind” dozwolone; podpis mile widziany.
- **Koszt:** 0 zł / 0 zł. **Komercyjnie za darmo:** tak.
- **Limity:** 60 zapytań/min.
- **Podpis:** „alternative.me” (jest w stopce i przy cenie).
- **Przechowywanie:** ostatni odczyt w `state.json` – dopuszczalne. **Publikacja:** tak. **Redystrybucja surowych danych:** nie planujemy.
- **Alternatywy:** Kraken/Coinbase public ticker (warunki ograniczają redystrybucję), własny węzeł nie daje ceny.
- **Warunki:** https://alternative.me/crypto/api/ · **Zweryfikowano:** 16.12.2026.
- **Rekomendacja:** zostawić.

### 2. alternative.me – Crypto Fear & Greed Index
- **URL:** `https://api.alternative.me/fng/`
- **Dane:** indeks 0–100, historia od 1.02.2018.
- **Funkcje:** karta nastrojów, wynik „Atrakcyjność” (waga 15,4), faza rynku, historia wyniku.
- **Licencja:** użytek komercyjny dozwolony, **pod warunkiem podpisu bezpośrednio przy wyświetlanej wartości**.
- **Koszt:** 0 zł. **Limity:** 60/min. **Podpis:** „alternative.me” obok wartości (karta „Fear & Greed”). Do sprawdzenia przy każdym nowym miejscu, gdzie pokazujemy F&G.
- **Przechowywanie:** historia w `metrics_hist.json` (kolumna `fng`). **Redystrybucja:** nie.
- **Alternatywy:** brak równoważnego darmowego indeksu; można liczyć własny indeks nastrojów (zmienność + momentum).
- **Warunki:** https://alternative.me/crypto/fear-and-greed-index/ · **Zweryfikowano:** 16.12.2026 · **Rekomendacja:** zostawić, pilnować podpisu.

### 3. Bitstamp – publiczne API OHLC
- **URL:** `https://www.bitstamp.net/api/v2/ohlc/btcusd/`
- **Dane:** dzienne zamknięcia BTC/USD od 18.08.2011.
- **Funkcje:** ATH, spadek, dni od ATH, średnie 200D/200W, Puell (szacunek), historia wyniku, faza rynku, symulator, backtest.
- **Licencja:** nie znaleźliśmy publicznych warunków dotyczących danych rynkowych. Podobne giełdy (Kraken, Coinbase) zabraniają komercyjnej redystrybucji danych rynkowych.
- **Koszt:** 0 zł. **Komercyjnie:** niejasne. **Limity:** łagodne (pobieramy raz na godzinę przyrostowo).
- **Podpis:** „Bitstamp” w stopce i przy historii.
- **Przechowywanie:** pełna seria w `history.json` w publicznym repozytorium – **to jest redystrybucja**, ryzyko 🟡.
- **Alternatywy:** CoinGecko Basic (35 USD/mies. albo 348 USD/rok, licencja komercyjna, historia od 2013); CryptoCompare/CoinDesk Data (płatne); własne agregowanie z kilku giełd.
- **Warunki:** https://www.bitstamp.net/terms-of-use/ · **Zweryfikowano:** 16.12.2026.
- **Rekomendacja:** przed sprzedażą Premium (a) zapytać Bitstamp o zgodę na wyświetlanie i przechowywanie, (b) przenieść `history.json` z publicznego repozytorium na serwer, (c) w razie odmowy – CoinGecko Basic.

### 4. mempool.space
- **URL:** `https://mempool.space/api/blocks/tip/height`
- **Dane:** wysokość bloku, trudność. **Funkcje:** zegar halvingu.
- **Licencja:** strona warunków bez zapisów o API; projekt open source (AGPL dla kodu, nie dla danych).
- **Koszt:** 0 zł. **Limity:** nieopublikowane, używamy 1×/h. **Podpis:** w stopce.
- **Alternatywy:** blockstream.info API, własny węzeł Bitcoin Core (dane z łańcucha są publiczne).
- **Warunki:** https://mempool.space/terms-of-service · **Zweryfikowano:** 16.12.2026 · **Rekomendacja:** zostawić; dane łańcucha są faktami, ryzyko niskie.

### 5. NBP – API
- **URL:** `https://api.nbp.pl/`
- **Dane:** kursy średnie (tabela A), cena złota.
- **Funkcje:** przeliczenia na PLN, PIT-38, symulator (złoto).
- **Licencja:** ponowne wykorzystanie dozwolone, z podaniem źródła „nbp.pl” i daty aktualności; bez logo i bez sugerowania poparcia NBP.
- **Koszt:** 0 zł. **Podpis:** „NBP” + data. **Przechowywanie:** tak.
- **Warunki:** https://nbp.pl/ (zasady ponownego wykorzystywania) · **Zweryfikowano:** 16.12.2026 · **Rekomendacja:** zostawić.

### 6. U.S. Bureau of Labor Statistics – API v1
- **URL:** `https://api.bls.gov/publicAPI/v1/timeseries/data/CUUR0000SA0`
- **Dane:** CPI-U, liczymy zmianę r/r. **Funkcje:** wynik „Ryzyko” (waga 12).
- **Licencja:** domena publiczna (dane rządu USA), prośba o cytowanie BLS.
- **Koszt:** 0 zł. **Limity:** v1 bez klucza: 25 zapytań/dzień (pobieramy najwyżej co 6 h, czyli do 4 razy dziennie); v2 z darmowym kluczem: 500/dzień.
- **Podpis:** „U.S. Bureau of Labor Statistics”. **Przechowywanie, publikacja, redystrybucja:** dozwolone.
- **Warunki:** https://www.bls.gov/bls/linksite.htm · **Zweryfikowano:** 16.12.2026 · **Rekomendacja:** zostawić.

### 7. Federal Reserve Bank of New York – Markets API
- **URL:** `https://markets.newyorkfed.org/api/rates/unsecured/effr/last/200.json`
- **Dane:** EFFR (efektywna stopa funduszy federalnych). **Funkcje:** „Kierunek stóp Fed” w wyniku „Ryzyko” (waga 16).
- **Licencja:** Terms of Use NY Fed pozwalają na użytek „personal or business purposes” z informacją: *Content from the New York Fed subject to the Terms of Use at newyorkfed.org*; stopy referencyjne wymagają wskazania NY Fed jako źródła.
- **Koszt:** 0 zł. **Podpis:** tekst powyżej (stopka, nota prawna). 
- **Warunki:** https://www.newyorkfed.org/terms-of-use · **Zweryfikowano:** 16.12.2026 · **Rekomendacja:** zostawić.

### 8. Obliczenia własne
Puell Multiple (cena Bitstamp × nagroda za blok × 144 / średnia 365 dni), średnie kroczące, spadek od ATH, dni od ATH. Wskaźniki pochodne z danych p. 3 – ich status prawny zależy od zgody Bitstamp, ale sam wzór jest nasz. Puell: korelacja 0,97 z wersją z faktycznej emisji (porównanie wykonane raz, wewnętrznie, przed usunięciem danych Coin Metrics).

### 9. strategy.com
Średni koszt BTC spółki Strategy z publicznych raportów spółki. Fakt z raportu publicznej spółki, wpisywany ręcznie z datą i linkiem. 🟢.

### 10–11. YouTube
- **RSS kanałów** (`youtube.com/feeds/videos.xml`) – oficjalny kanał danych, nie scraping. Wyświetlamy tytuł, datę, link. Od 29.12.2026 w raporcie tygodniowym także rozdziały filmu i najwyżej jedno zdanie opisu (do 220 znaków) jako cytat z linkiem do filmu. Reklamy i powtarzane formułki odrzuca skrypt, pełnych opisów nie publikujemy. Napisów (transkrypcji) nie pobieramy: oficjalne API daje je tylko właścicielowi filmu. 🟡
- **Miniatury** z `i.ytimg.com` – materiał autorów; wyświetlanie przy linku do filmu jest powszechną praktyką, ale formalnie 🟡.
- **Odtwarzacz** (`youtube-nocookie.com`) – oficjalny embed, ładowany dopiero po zgodzie użytkownika.
- **Wyłączone:** pobieranie stron `youtube.com/@nazwa` i `/about` (regulamin YouTube zabrania automatycznego dostępu poza API i wyszukiwarkami). **Korekta 17.12.2026:** 34 z 36 kanałów mają ID zapisane w `resolved.json` i działają przez RSS. Komunikaty o 17+ brakujących kanałach w logach CI pochodziły z testu jednostkowego (pusty katalog tymczasowy), nie z prawdziwego przebiegu. Bez ID są tylko Lyn Alden (celowo, brak kanału – tylko link do strony) i Instytut Kryptografii (niezweryfikowana nazwa kanału). Klucz YouTube Data API nie jest potrzebny; wystarczy ręcznie wpisać jedno ID w `site.json`.
- **Warunki:** https://www.youtube.com/t/terms · **Zweryfikowano:** 16.12.2026.

### 12. RSS wydawców
Tylko tytuł i link (bez treści i obrazków). Opis wyłącznie ze źródeł urzędowych (Bitcoin Core, CERT, KNF). Respektujemy robots.txt (AMBCrypto wyłączony z tego powodu). 🟡 – to praktyka zgodna z prawem cytatu i celem kanałów RSS, ale warunki poszczególnych wydawców się różnią.

### 13–14. Chart.js (MIT), Inter i Manrope (SIL OFL 1.1)
🟢. Pliki licencji leżą w `nowa/assets/fonts/`. Chart.js 4.6.3 – nagłówek licencji w pliku.

### 15. GitHub Pages
- **Warunki:** GitHub Pages „nie jest przeznaczony do prowadzenia biznesu online, sklepu internetowego ani usługi SaaS”; limity: 1 GB strony, miękki limit 100 GB transferu/mies., 10 budowań/h.
- **Rekomendacja:** beta i darmowa wersja informacyjna – OK. **Przed uruchomieniem płatności przenieść** stronę i dane na własny hosting (WordPress z wtyczką albo statyczny hosting komercyjny, np. Cloudflare Pages / Netlify w planie dopuszczającym komercję).
- **Warunki:** https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits · **Zweryfikowano:** 16.12.2026.

### 16. Google Apps Script + Google Sheets
Konto prywatne Google: 20 000 wywołań URL Fetch/dzień, 6 min na wykonanie, 30 równoczesnych wykonań, 100 odbiorców e-mail/dzień (MailApp). Dla ankiety (do ~1500 dziennie) i listy oczekujących wystarcza. Nie nadaje się do masowej wysyłki newslettera. Dane w prywatnych arkuszach (sprawdzone uprawnienia: tylko właściciel). 🟢.

### 17. Coin Metrics Community – WYŁĄCZONE
- **Licencja:** Creative Commons **BY-NC 4.0** – bez użytku komercyjnego. Firma działa teraz jako Talos (coinmetrics.io przekierowuje na talos.com); cennik licencji komercyjnej niepubliczny (kontakt: datasupport@talostrading.com).
- **Decyzja właściciela 16.12.2026:** wyłączyć od razu. Usunięte: MVRV, MVRV Z-Score, NUPL, Realized Price; Puell liczony samodzielnie. Dane usunięte z `metrics_hist.json`, `metrics_auto.json`, `daily.json`, `reports.json`, `site.json`, `static.json`.
- **Uwaga:** wcześniejsze wersje plików zostają w historii Git publicznego repozytorium. Pełne usunięcie wymagałoby przepisania historii (decyzja właściciela; rekomendujemy nie przepisywać – dane nie są już publikowane na stronie).

### 18. Farside Investors – WYŁĄCZONE
Strona: „© Farside Investors. All rights reserved.”, brak API i licencji. Usunięte: wskaźnik `etfFlow13d` (waga 20 w „Ryzyku”) i wykres słupkowy przepływów. Do przywrócenia po pisemnej zgodzie Farside.

### 19. FRED / ICE BofA – WYŁĄCZONE
Seria BAMLH0A0HYM2: „Reproduction of this data in any form is prohibited except with the prior written permission of ICE Data Indices”. Warunki FRED: użytek komercyjny wymaga zgody, a API wymaga dopisku o braku poparcia Fed St. Louis. CPI i stopy przeniesione na BLS i NY Fed (pierwsze pobranie w CI 16.12.2026: bez błędów).

### 20. CoinGlass – WYŁĄCZONE
Open interest i funding były przepisywane ręcznie z serwisu konkurencji. Usunięte. Darmowa alternatywa na przyszłość: publiczne API giełd (np. Binance/Bybit/Deribit) – każde wymaga osobnego sprawdzenia warunków.

### 21. CoinGecko Demo – ZASTĄPIONE
Plan Demo nie ma licencji komercyjnej (płatne plany mają). Alerty cenowe w przeglądarce używają teraz alternative.me + kursów NBP.

### 23. Stooq / S&P 500 – WYŁĄCZONE
Dane indeksu S&P 500 należą do S&P Dow Jones Indices i wymagają licencji do publikacji; warunki Stooq nie dają takiego prawa. Symulator porównuje BTC ze złotem (NBP) i lokatą. Kod pobierania zostaje (`SPX_ENABLED = False`).

## Co dalej (decyzje właściciela)

1. Bitstamp – zapytać o zgodę (darmowe, wzór listu niżej). Płatny zapas: CoinGecko Basic (348 USD/rok).
2. Farside – zapytać o zgodę (darmowe, wzór listu niżej).
3. YouTube – rozwiązane bez API (patrz korekta w p. 10–11); zostaje jedno ID do wpisania ręcznie.
4. Hosting – Cloudflare Pages, plan darmowy (przygotowane, patrz niżej).
5. Ewentualna licencja on-chain (Talos/Coin Metrics, Glassnode) – tylko jeśli MVRV/NUPL okażą się ważne dla klientów (pytanie w ankiecie).

## Darmowe rozwiązania – przegląd 17.12.2026

Prośba właściciela: „poszukaj darmowych rozwiązań”. Sprawdziłem warunki źródeł 17.12.2026.

### Cena BTC
| Źródło | Koszt | Użycie komercyjne | Historia dzienna | Wniosek |
|---|---|---|---|---|
| alternative.me ticker | 0 | **tak, wprost:** „w dowolny sposób, w tym w projektach komercyjnych” ([warunki](https://alternative.me/crypto/api/)) | brak (tylko bieżąca cena) | 🟢 już używamy do ceny na żywo; od 14.12.2026 zapisujemy z niego własną dzienną serię (`market_cache.json → hist`, do 1 500 dni) |
| Bitstamp API | 0 | brak publicznych warunków dla danych | od 2011 | 🟡 zapytać o zgodę (list niżej) |
| Kraken API | 0 | regulamin: treści „tylko dla własnej korzyści”, zakaz komercyjnego udostępniania bez zgody ([warunki](https://www.kraken.com/pl/legal/global-terms)) | tak | 🔴 |
| Binance Vision (pliki) | 0 | CC BY-NC-SA 4.0, „licencja komercyjna wykluczona” ([warunki](https://data.binance.vision/Binance_Vision-Terms_of_Use.pdf)) | tak | 🔴 |
| CoinGecko Demo | 0 | „licencja: nie obejmuje”; komercyjna od Basic 35 USD/mies. ([cennik](https://www.coingecko.com/en/api/pricing)) | 1 rok | 🔴 za darmo |
| CoinPaprika | 0 | podpis wymagany, zakaz odsprzedaży i masowej redystrybucji; czy plan darmowy obejmuje komercję – nie napisano ([warunki](https://coinpaprika.com/api-terms-of-use/)) | ? | 🟡 niejasne |
| CoinLore | 0 | brak jakichkolwiek warunków licencyjnych | 365 dni | 🟡 niejasne, nie polecam |

**Rekomendacja:** (1) zostaje alternative.me na żywo i jako własna seria dzienna od grudnia 2026; (2) prośba do Bitstamp o zgodę na historię 2011–2026 (darmowa); (3) dopiero przy odmowie – CoinGecko Basic. Ceny zamknięcia jako takie są faktami, ale warunki API wiążą, dlatego bez zgody nie traktuję Bitstamp jako 🟢.

### Przepływy ETF
- Darmowego źródła z jasną licencją komercyjną nie znalazłem. Strony emitentów (np. iShares) publikują stan funduszu, ale automatyczne pobieranie ich stron byłoby scrapingiem, którego nie robimy. SEC EDGAR jest darmowy, ale fundusze raportują tam kwartalnie, nie dziennie. SoSoValue ma API, ale nie znalazłem jego warunków.
- **Rekomendacja:** zapytać Farside o zgodę (darmowe, list niżej). Do tego czasu wskaźnik pozostaje wyłączony.

### Hosting
| Usługa | Plan darmowy a komercja | Uwagi |
|---|---|---|
| Cloudflare Pages | brak zakazu komercji w umowie self-serve; zakaz przetwarzania danych kart na stronie korzystającej z darmowych usług ([umowa](https://www.cloudflare.com/terms-update/)) | 500 budowań/mies., 20 000 plików, 25 MiB na plik ([limity](https://developers.cloudflare.com/pages/platform/limits)); płatności tylko przez przekierowanie do operatora |
| Netlify Free | pracownik Netlify: „tak, można używać planu darmowego do projektów komercyjnych” ([odpowiedź](https://answers.netlify.com/t/can-we-use-netlify-free-plan-for-commercial-purposes/41545/2)) | limity kredytów miesięcznych |
| GitHub Pages | nie dla biznesu online i SaaS | zostaje na czas bety |

**Rekomendacja:** Cloudflare Pages. Przygotowałem workflow `deploy-cloudflare.yml` (uruchamia się sam po dodaniu dwóch sekretów, bez nich nic nie robi) i plik `_headers` z nagłówkami bezpieczeństwa. Operator płatności musi przyjmować karty na własnej stronie (przekierowanie), nie w formularzu na naszej.

### Wzory listów (do wysłania z Twojej skrzynki)

**Do Bitstamp** (formularz kontaktowy lub support):
> Subject: Permission to display Bitstamp BTC/USD daily OHLC data
>
> Hello, I run "Should I Buy Bitcoin?", a small Polish educational website about the Bitcoin market cycle (no trading, no ads). We use your public API endpoint /api/v2/ohlc/btcusd/ (daily candles since 2011) to show a price chart, all-time high, moving averages and our own indicators, with "Source: Bitstamp" next to the data. We plan an optional paid subscription in 2027 for alerts and planning tools. Could you confirm whether we may display and store these daily closes for this purpose, and whether any attribution or other conditions apply? Thank you.

**Do Farside Investors:**
> Subject: Permission to display Bitcoin ETF flow data
>
> Hello, I run "Should I Buy Bitcoin?", a small Polish educational website about the Bitcoin market cycle. We would like to show the daily total net flow of US spot Bitcoin ETFs from your table, as one input of a market-risk score and a small chart, with "Source: Farside Investors" and a link to farside.co.uk next to it. We would fetch the table at most once a day. We plan an optional paid subscription in 2027. Would you allow this use, and on what conditions (attribution, fee, frequency)? Thank you.
