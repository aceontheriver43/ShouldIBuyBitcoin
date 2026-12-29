# Przekazanie techniczne

> Od wersji 2.0 strony są generowane z `nowa/src/`, a silnik jest w `sib-engine.js`. Gdzie ten plik mówi inaczej, obowiązuje [ARCHITECTURE.md](ARCHITECTURE.md).

Dla osoby, która przejmie rozwój portalu (lub dla właściciela za pół roku). Stan na 16 grudnia 2026, metodologia 1.1.

## 1. Co gdzie jest

| Element | Miejsce |
|---|---|
| Repozytorium | `aceontheriver43/ShouldIBuyBitcoin` na GitHubie |
| Strona na żywo | GitHub Pages, katalog `nowa/` (strona główna) i `nowa/aplikacja/` |
| Metodologia | `nowa/metodologia/index.html` (publiczna), `nowa/docs/METHODOLOGY.md` |
| Dokumenty prawne | `nowa/prawne/` (polityka prywatności, regulamin, nota prawna, cookies) |
| Backend ankiety i listy | Google Apps Script `nowa/beta/apps-script/Code.gs`, wdrożony w projekcie „SIB ankieta” przy arkuszu „SIB – ankieta BETA (prywatne)” |
| Arkusze | „SIB – ankieta BETA (prywatne)”, „SIB – lista oczekujących (prywatne)”, oba tylko właściciel |
| Serwer powiadomień | `supabase/functions/alerts` i `supabase/powiadomienia.sql` (Supabase, pg_cron co 5 minut) |
| Dokumentacja | `nowa/docs/` |

## 2. Front-end
Czysty HTML, CSS i JavaScript bez frameworka i bez kroku budowania. Każdy plik JS to samowykonująca się funkcja.

| Plik | Rola |
|---|---|
| `assets/sib.js` | Silnik: oceny okazji i ryzyka (`OPP`, `RISK`), fazy (`PH`), `evalAt()`, render strony głównej. `METHODOLOGY = "1.1"`, lista `LIC_RED` blokuje wskaźniki bez licencji. |
| `assets/sib-brief.js` | „Twój Bitcoin w 60 sekund”, historia oceny, zegar fazy rynku, centrum statusu danych |
| `assets/sib-pricing.js` | **Jedyne miejsce z cenami** (`window.SIB_PRICING`). Wypełnia elementy `[data-price]`. Status `planned`. |
| `assets/sib-survey.js` | Ankieta, lista oczekujących i transport do Apps Script (`window.SIB_FEEDBACK`) |
| `assets/sib-app.js` | Strona `/aplikacja/`: plan, portfel, dziennik (tylko `localStorage`) |
| `assets/sib-alerts.js` | Włączanie powiadomień push o planie (serwer: `supabase/functions/alerts`) |
| `assets/sib-ux.js`, `sib-extra.js`, `sib-admin.js` | Przewodnik, drobne moduły, podgląd danych ręcznych |
| `assets/vendor/chart.umd.min.js` | Chart.js lokalnie (licencja MIT w `LICENSE-chartjs.md`) |

Konfiguracja strony jest w bloku `SIB_CFG` w `index.html` i `aplikacja/index.html` (adres Apps Script, `waitlist`, `analytics`, wersja ankiety). Pliki JS mają w adresie `?v=N`. **Po zmianie pliku podbij numer**, inaczej przeglądarki pokażą starą wersję.

## 3. Dane (GitHub Actions)
Workflow `update-and-deploy.yml` działa co godzinę (17 minut po pełnej, UTC) i przy każdym wypchnięciu do `main`. Kolejność:

1. `build_state.py` – cena (Bitstamp), F&G (alternative.me), kursy NBP, mempool, filmy z RSS YouTube (tylko z `resolved.json`, bez pobierania HTML YouTube).
2. `build_metrics.py` – Puell liczony samodzielnie z historii cen i emisji, CPI z BLS, stopa z NY Fed (co 6 godzin, `due()`).
3. `build_news.py` – nagłówki RSS (tytuł + link).
4. `build_daily.py` – dzienna migawka oceny, status danych.
5. `build_compare.py` – porównanie cykli. S&P 500 wyłączony (`SPX_ENABLED = False`).
6. `build_report.py` – raport tygodniowy.
7. Commit danych i publikacja Pages.

Na gałęziach działa `ci-branch.yml`: testy Python i Node plus próbne zbudowanie danych (artefakt „dane-probne”).

Testy lokalnie:
```
python3 -m unittest discover -s nowa/scripts -p "test_*.py"
node --test nowa/beta/tests/apps_script.test.mjs
```

## 4. Dane ręczne
`nowa/data/site.json` → `metrics`. Dziś ręcznie tylko `strategyAvgCost` (średni koszt BTC Strategy). Puell, CPI i stopa Fed są automatyczne. Status danych w stopce pokazuje wiek każdej wartości.

### Wykres „Kto trzyma bitcoiny?” (raz w miesiącu)
`nowa/data/static.json` → `holders`: przedziały `lo`/`hi` dla ETF, Strategy, innych spółek, państw, firm prywatnych i utraconych monet, ze źródłem i datą (`as_of`). „Ulica i reszta” oraz wydobyta podaż liczą się same. Po 45 dniach przy wykresie pojawia się „do aktualizacji”. Źródła: raporty 8-K Strategy (SEC), dane emitentów ETF, zestawienia rządowych adresów (Arkham), atestacje Tether; bez kopiowania tabel z bitcointreasuries.net (ograniczenia komercyjne). Po zmianie podbij `static.json?v=` w `index.html`.

## 5. Apps Script – typowe czynności
- **Zmiana kodu:** skopiuj `Code.gs` z repo do edytora, zapisz, potem **Wdróż → Zarządzaj wdrożeniami → ołówek → Wersja: Nowa wersja → Wdróż**. Adres `/exec` się nie zmienia. „Nowe wdrożenie” dałoby nowy adres.
- **Po zmianie kolumn:** uruchom `setup` (odpowiedzi zostają).
- **Lista oczekujących od zera:** uruchom `setupWaitlist` (tworzy arkusz i zapisuje jego ID we właściwościach skryptu).
- **Usuwanie testów:** `deleteTestRows`.
- Adres endpointu jest w `SIB_CFG.feedback.endpoint` w obu plikach HTML.

## 6. Zalecenia na najbliższy czas
1. **Klucz BLS v2.** Bez klucza BLS daje 25 zapytań dziennie na adres IP, a serwery GitHub są współdzielone. Darmowy klucz z bls.gov dodać jako sekret `BLS_API_KEY` i przekazać w workflow (wymaga drobnej zmiany w `build_metrics.py`).
2. **YouTube:** 34 z 36 kanałów działają przez RSS z ID w `resolved.json`. Brakuje tylko Instytutu Kryptografii (wpisać `channel_id` ręcznie). Lyn Alden celowo bez kanału. Klucz API niepotrzebny.
3. **Licencja ceny.** Cena na żywo z alternative.me (komercja dozwolona wprost), z niej też rośnie własna seria dzienna. Historia 2011–2026 z Bitstamp: wysłać prośbę o zgodę (wzór w `LICENSE_AUDIT.md`), przy odmowie CoinGecko Basic (348 USD rocznie).
4. **Hosting.** Przed płatnościami przenieść z GitHub Pages na Cloudflare Pages (plan darmowy). Workflow `deploy-cloudflare.yml` jest gotowy: w Cloudflare utwórz token API z uprawnieniem „Cloudflare Pages: Edit”, dodaj w GitHubie sekrety `CLOUDFLARE_API_TOKEN` i `CLOUDFLARE_ACCOUNT_ID`, a kopia strony pojawi się pod adresem `shouldibuybitcoin.pages.dev` po każdej aktualizacji. Potem podpiąć domenę. Płatności tylko przez przekierowanie do operatora (umowa Cloudflare zabrania przetwarzania kart na stronie z darmowym planem).
5. **WordPress.** Jeśli portal przejdzie na WP: front zostaje statyczny, a w `SIB_CFG.feedback.backend` ustawić `wp` i dodać endpoint `/wp-json/sib/v1/feedback` z tą samą walidacją co `Code.gs`.

## 7. Zasady, których się trzymamy
- Żadnych kluczy i tokenów w repozytorium ani w JS. Sekrety tylko w GitHub Secrets lub właściwościach Apps Script.
- Nie prosimy o klucze prywatne, frazy seed ani logowanie do giełd.
- Źródło danych dodajemy dopiero po sprawdzeniu licencji (`LICENSE_AUDIT.md`). Bez scrapingu i kopiowania danych z innych portali.
- Zmiany na osobnej gałęzi, publikacja (merge do `main`) dopiero po testach.
- Bez płatności, funkcji P2 i promocji 199 zł bez zgody właściciela.
- Zmiana metodologii = nowy numer wersji w `sib.js`, `build_daily.py`, na stronie metodologii i w `METHODOLOGY.md`.

## 8. Ocena funkcji Premium i PWA vs aplikacja natywna
Krótko (szczegóły w `BUSINESS_MODEL.md` i `DEVELOPMENT_BACKLOG.md`):
- **PWA** (manifest i ikony już są): jeden kod, instalacja z przeglądarki, powiadomienia push na Androidzie i na iOS od 16.4 po dodaniu do ekranu. Koszt prawie zerowy. Rekomendowana jako pierwszy krok.
- **Aplikacja natywna:** konto deweloperskie Apple 99 USD rocznie i Google 25 USD jednorazowo, przegląd w sklepach, prowizja sklepów od subskrypcji (15–30%). Sens dopiero, gdy PWA potwierdzi popyt.
