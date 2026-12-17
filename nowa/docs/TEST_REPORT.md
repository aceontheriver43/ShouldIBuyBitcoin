# Raport z testów

Rozróżniam testy **wykonane przeze mnie** od tych, które **musi wykonać właściciel** (prawdziwe urządzenia, czytnik ekranu).

## Gałąź `beta-p2` – 16 grudnia 2026 (metodologia 1.1)

### Testy automatyczne
- Python `nowa/scripts/test_*.py`: 32 testy, wszystkie zielone. Nowe: emisja i Puell własny, BLS CPI, NY Fed, trend stóp, usuwanie danych bez licencji ze scalania, limit zapytań makro co 6 h, brak pobierania HTML YouTube, fazy w raporcie bez MVRV.
- Python `scripts/tests`: zielone.
- Node `nowa/beta/tests/apps_script.test.mjs`: 6 z 6 zielonych.
- `node --check` dla wszystkich plików JS: bez błędów.
- CI na gałęzi (przebieg 49807288511): sukces. Dane pobrane w CI: CPI, stopa Fed, Puell, bez błędów źródeł. Komunikaty „brak channel_id” w logu pochodziły z testu jednostkowego; w prawdziwym przebiegu brakuje tylko 2 kanałów (korekta 17.12.2026).

### Puell własny
Korelacja z dawną serią Coin Metrics 0,969. Wartości liczone w przeglądarce i na serwerze identyczne na 3 240 dniach (maks. różnica 0).

### Backtest
Wyniki w `METHODOLOGY_BACKTEST.md` (2015–2026, 4 367 dni, osobny okres rozwoju i walidacji, bez zaglądania w przyszłość).

### Przeglądarka (Chromium, Playwright, lokalny serwer)
- 5 stron (główna, aplikacja, metodologia, polityka prywatności, nota prawna) × PL/EN × 1280 px i 390 px: 0 błędów JS, 0 poziomego przewijania.
- Ceny: 29,90 zł, 299 zł, 24,92 zł, 17%, 59,80 zł (PL) i 29.90 zł… (EN).
- Na stronie nie ma wartości MVRV, NUPL, Farside ani „undefined”/„NaN”. Nazwy MVRV/NUPL zostają tylko w akademii (opis pojęć z dopiskiem o wyłączeniu) i w historii wersji metodologii.
- Zegar fazy rynku: PL i EN, desktop i telefon, liczba dni zgodna w nagłówku i tabeli.
- Ankieta z pytaniem o rozliczenie (atrapa serwera): poprawny ładunek `"billing":"yearly"`.
- Lista oczekujących na obu stronach (atrapa): ostrzeżenie bez zgody, komunikat sukcesu, poprawny ładunek.

### Na żywo (prawdziwy Apps Script 1.1.0, z przeglądarki właściciela)
- Ankieta: zapis → `saved`; WTP z rozliczeniem → zapis, w arkuszu „Rocznie” w kolumnie S; powtórka → `already`; zła wartość → `bad_answer`.
- Lista oczekujących: zapis → `saved`; ten sam e‑mail wielkimi literami → `already`; zły e‑mail, formuła, brak zgody → odrzucone; honeypot → bez zapisu.
- Arkusz listy: tylko właściciel ma dostęp. `deleteTestRows` usunął wpisy testowe z obu arkuszy.

### Po publikacji (github.io, przeglądarka właściciela)
- Strona na żywo: ceny 29,90 / 299 / 24,92 zł / 17%, link do metodologii, `/metodologia/` odpowiada 200, zegar fazy się wyświetla, brak wartości MVRV i Farside, brak „NaN”.
- `metrics_auto.json` po przebudowie na żywo: tylko puell, cpi, fedTrend.
- API cen alternative.me (alerty) odpowiada z poprawnym CORS.

### Nie testowałem
- Safari na iPhonie, Chrome na Androidzie, Firefox, Edge, czytnik ekranu.
- Lighthouse po zmianach.

## Gałąź `beta-p0` – 16 grudnia 2026

### Wykonane

#### Testy jednostkowe
- Python (`nowa/scripts/test_*.py`): wszystkie zielone, w tym 7 nowych dla `build_daily.py` i 2 nowe dla historii w `build_metrics.py` (Puell bez zaglądania w przyszłość, układ kolumnowy).
- Node (`nowa/beta/tests/apps_script.test.mjs`): 6 z 6 zielonych – poprawny wiersz, odrzucanie błędnych danych, ochrona przed formułami, UTM, klasyfikacja komentarzy, walidacja e‑mail.
- CI na gałęzi: przebiegi 49789698839 i 49790062077 zakończone sukcesem.

### Ankieta end-to-end (Chrome headless, prawdziwy `Code.gs` w atrapie Apps Script)
37 z 38 kontroli zaliczonych. Jedna niezaliczona była błędem samego testu (zła długość wiersza nagłówka), zrzut arkusza potwierdził poprawne dane. Sprawdzone m.in.:
- zaproszenie po 30 s aktywności, nie przy ukrytej karcie; po 80% przewinięcia;
- „Dalej” zablokowane bez odpowiedzi, limit 3 wyborów, „Żadna” wyklucza inne;
- „Wstecz” zachowuje odpowiedzi, Esc zamyka, ponowne otwarcie wraca do kroku;
- „Dziękujemy” dopiero po `ok:true`; błąd 500 i brak sieci pokazują komunikat i zachowują odpowiedzi;
- duplikat → `duplicate`, drugie WTP → `already`, za duży ładunek → odrzucony, honeypot → bez zapisu, GET nie zwraca danych;
- „Może później” = następna wizyta, „Zamknij” = 7 dni, po wysłaniu brak kolejnych zaproszeń;
- bez adresu endpointu brak automatycznego zaproszenia;
- na telefonie zaproszenie małe, na dole, nie zasłania treści.

### Regresja
pl-PL i en-US × 1440×900, 768×1024, 360×640 × `/nowa/`, `/nowa/aplikacja/`, polityka prywatności, cookies: 0 błędów JS, 0 nieudanych żądań, 0 poziomego przewijania.

### Lighthouse 12 (emulacja telefonu, lokalny serwer bez kompresji)
Wydajność 70, Dostępność 100, Dobre praktyki 100, SEO 66 (`noindex` celowo). FCP 2,7 s, LCP 6,2 s, TBT 190 ms, CLS 0,011. Na GitHub Pages z kompresją wynik może być inny – nie mierzyłem.

### Historia oceny
Rekonstrukcja od 2018-02-01: m.in. 2018-12-15 → 98, 2021-04-14 → 7, 2021-11-10 → 22, 2022-11-21 → 95, 2025-10-06 (ATH) → 32. Ocena na żywo 94, rekonstrukcja z dnia poprzedniego 93.

## Do wykonania przez właściciela

1. Prawdziwy Apps Script i arkusz według `BETA_SURVEY_SETUP.md`, krok „test końcowy”.
2. Safari na iPhonie, Chrome na Androidzie, Firefox i Edge na komputerze (nie miałem tych przeglądarek).
3. Czytnik ekranu (VoiceOver lub NVDA) – przejście przez ankietę.
4. Okno prywatne: czy bez zgody nie wychodzą żadne zdarzenia statystyk.
5. Pomiar Lighthouse na adresie github.io po publikacji.

## Ograniczenia
Sieć w moim środowisku blokowała część API (Coin Metrics, alternative.me), więc dane historyczne pobrał workflow CI. Nie testowałem wtyczki WordPress ani prawdziwych limitów Google.
