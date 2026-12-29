# Backlog rozwoju

P0 – potrzebne do bety. P1 – proste, poprawiające jakość, bez kosztów. P2 – większe zmiany, **tylko po zgodzie właściciela** (nic z P2 nie zostało zaczęte).

## P0 – zrobione

### Gałąź `beta-p0` (opublikowane)
Ankieta z zapisem do prywatnego arkusza, pasek BETA, status danych, „Twój Bitcoin w 60 sekund”, historia oceny 0–100, kalendarz makro 2027, poprawki dostępności. Cena 29,90 zł.

### Gałąź `beta-p2` (16.12.2026)
| Zadanie | Kryterium ukończenia | Stan |
|---|---|---|
| Audyt licencji i wyłączenie danych bez zgody | każde źródło z kartą w `LICENSE_AUDIT.md`; 🔴 nie są pokazywane | gotowe: Coin Metrics, Farside, S&P 500, CoinGecko w alertach, scraping YouTube wyłączone |
| Własny Puell zamiast Coin Metrics | korelacja z dawną serią > 0,9 | 0,969 |
| Makro z BLS i NY Fed (zamiast FRED i wpisów ręcznych) | dane w CI bez błędów | gotowe, limit co 6 h |
| Cennik w jednym pliku, miesięczny i roczny | zmiana ceny w jednym miejscu | `sib-pricing.js` |
| Strona „Jak liczymy?” | wagi, progi, braki danych, ograniczenia, wersje | `nowa/metodologia/` |
| Backtest i wersjonowanie metodologii | okresy dev/walidacja, bez zaglądania w przyszłość | `METHODOLOGY_BACKTEST.md`, wersja 1.1 |
| Faza rynku w czasie | od kiedy, ile dni, poprzednia faza, co mogłoby ją zmienić, historia | gotowe |
| Pytanie o rozliczenie w ankiecie | opcjonalne, zapis w kolumnie S | przetestowane na żywo |
| Lista oczekujących w osobnym arkuszu | bez ankiety, bez newslettera, z osobną zgodą | przetestowane na żywo |

## P1 – proste, do zrobienia w trakcie bety

1. Klucz BLS v2 w GitHub Secrets (limit zapytań).
2. Wpisać ręcznie `channel_id` Instytutu Kryptografii (pozostałe kanały działają; klucz API niepotrzebny).
3. Content-Security-Policy w `<meta>`, przypięcie akcji GitHub do SHA.
4. Wydajność na telefonie: odroczyć Chart.js, podzielić `sib.js`. Cel LCP < 2,5 s.
5. Eksport/import wszystkich danych użytkownika jednym plikiem JSON.
6. Strona „Niezależność i ujawnienia” (brak afiliacji, brak reklam, kto stoi za portalem).
7. Mayer Multiple i Pi Cycle jako wskaźniki edukacyjne (liczone z ceny, bez licencji zewnętrznych), poza oceną.
8. Historia oceny ryzyka – rośnie z dziennych migawek; po 90 dniach pokazać wykres.

## P2 – tylko za zgodą właściciela

| Pomysł | Wartość | Koszt / ryzyko | Uwagi |
|---|---|---|---|
| **Weekly Brief + newsletter** | wysoka (powrót użytkowników) | dostawca e‑mail (np. Brevo, darmowy próg), obowiązki RODO | Tylko podwójne potwierdzenie (double opt‑in), osobna zgoda, nie łączyć z ankietą ani listą oczekujących, bez wysyłki masowej przed konfiguracją i akceptacją. Treść: automatyczny raport z `build_report.py` + 2–3 zdania od autora. |
| **Archiwum trafności ekspertów (track record)** | średnia | ręczna weryfikacja cytatów, ryzyko sporów | Zrobione 29.12.2026 w Premium (`supabase/trafnosc.sql`, `build_track.py`). Nowy raport co 6 miesięcy. Do zrobienia: osoby jeszcze niesprawdzone. |
| Time Machine (ocena z wybranego dnia) | średnia | niski, silnik to umie (`evalAt`) | tylko ocena okazji; ryzyko bez historii |
| Premium: alerty e‑mail/push przy zmianie fazy | wysoka | rozszerzenie `supabase/functions/alerts` | push działa dla planu użytkownika, brakuje zmiany fazy i e‑maili |
| Premium: plan DCA z backtestem i raportem PDF | wysoka | średni | dane cen własne (Bitstamp – licencja do wyjaśnienia) |
| Synchronizacja między urządzeniami / konta | średnia | konta = dane osobowe, backend | dopiero po hostingu poza GitHub Pages |
| PWA z powiadomieniami | średnia | niski | pierwszy krok przed aplikacją natywną |
| Aplikacja natywna | niska na start | 99 USD/rok Apple, 25 USD Google, prowizje sklepów | dopiero gdy PWA potwierdzi popyt |
| Płatności | – | operator płatności, regulamin, prawo konsumenta | **nie uruchamiać** bez zgody i przeglądu prawnego |
| Promocja „pierwsze 100 osób – 199 zł/rok” | – | – | przeanalizowana w `BUSINESS_MODEL.md`, **nieopublikowana** |
| Kalkulator podatku PIT-38 | średnia | ryzyko błędów podatkowych | tylko z wyraźnym zastrzeżeniem |

## Ocena funkcji Premium
Premium powinno sprzedawać wygodę, nie dostęp do samej oceny (konkurenci dają oceny za darmo). Kandydaci, od najmocniejszego: alerty przy zmianie fazy i progów, plan DCA z przypomnieniami, pełna historia i Time Machine, raport tygodniowy PDF, synchronizacja. Ocena i faza zostają darmowe. Decyzja po wynikach ankiety (pytania o cenę i rozliczenie).

## Strategia SEO (po wyjściu z testów)
Dziś `noindex` jest celowe. Po przeniesieniu na własną domenę: adres kanoniczny, sitemap, podstrony z jednym narzędziem lub wyjaśnieniem, każda z datą aktualizacji i linkiem do metodologii.

| Podstrona | Fraza | Zawartość |
|---|---|---|
| `/czy-kupic-bitcoina/` | czy kupić bitcoina | aktualna ocena + wyjaśnienie, bez porady |
| `/kalkulator-dca-bitcoin/` | kalkulator DCA bitcoin | kalkulator na danych własnych |
| `/fear-and-greed-index/` | fear and greed index bitcoin | wartość z podpisem alternative.me + historia |
| `/puell-multiple/` | puell multiple co to | wyjaśnienie i nasz wykres |
| `/halving-bitcoin-2028/` | halving bitcoin 2028 | odliczanie, wpływ na emisję |
| `/cykl-bitcoina/` | cykl bitcoina | porównanie cykli |
| `/metodologia/` | – | już istnieje |

Bez kopiowania treści konkurencji. Treści pisane od nowa, z linkami do źródeł pierwotnych.

## Analityka
Własne, minimalne zdarzenia, domyślnie wyłączone (`analytics:false`), tylko po zgodzie. Bez identyfikatorów, bez IP, bez fingerprintingu. UTM zapisywany tylko przy wysłaniu ankiety lub zapisu (linki w `BETA_SURVEY_SETUP.md`, punkt 21).

## Architektura pod WordPress
Front wybiera transport w `SIB_CFG.feedback.backend`: `gas` (Apps Script) lub `wp` (`/wp-json/sib/v1/feedback`). Po przejściu na WordPress wystarczy endpoint we wtyczce z tą samą walidacją co `Code.gs`.
