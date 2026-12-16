# Audyt produktu – Should I Buy Bitcoin? (wersja /nowa/, gałąź `beta-p0`)

Data audytu: 16 grudnia 2026. Audyt objął kod w repozytorium, działającą wersję na GitHub Pages i testy w przeglądarce bez logowania (Chrome headless, 3 rozdzielczości, PL i EN). Gdzie coś jest moją oceną, a nie pomiarem, piszę to wprost.

## 1. Co faktycznie jest na stronie

| Sekcja | Stan | Dane |
|---|---|---|
| Hero z oceną 0–100 (okazja i ryzyko), zegar cyklu | działa | `state.json`, `metrics.json` (automatycznie co godzinę) |
| Rynek: cena, zmiana 24h, F&G, ATH, średnie 200d/200w | działa | Bitstamp, alternative.me, Coin Metrics, część ręczna |
| Wskaźniki on-chain (MVRV, Puell, NUPL, cena realizowana) | działa | Coin Metrics Community API (CC BY-NC 4.0) |
| Makro (Fed, CPI, spread HY) | działa częściowo | FRED automatycznie, CPI wpisywane ręcznie ze źródła prasowego |
| ETF, dźwignia, Strategy | **ręczne** | wpisywane w `state.json`, oznaczone w stopce |
| Wykres cyklu (Chart.js) | działa | `history.json` |
| Plan inwestycyjny / kalkulator DCA | działa lokalnie | localStorage, nic nie wysyła |
| Portfel i dziennik | działa lokalnie | localStorage |
| Eksperci (wideo YouTube) | działa | RSS YouTube, budowane skryptem |
| Aktualności | działa, ładowane leniwie | RSS, `build_news.py` |
| Premium, lista oczekujących | makieta + formularz | wtyczka WP 1.1.0 czeka na adres WordPress |
| Ukryta promocja `?promo=podglad` | wyłączona (`enabled:false`) | nie ruszałem |

Nowe w gałęzi `beta-p0`: pasek BETA, ankieta testerów, „Twój Bitcoin w 60 sekund”, historia oceny z rekonstrukcją bez zaglądania w przyszłość, kalendarz wydarzeń makro, centrum statusu danych, opcjonalne anonimowe statystyki (domyślnie wyłączone).

## 2. Oceny 1–10 w 20 obszarach

| # | Obszar | Ocena | Uzasadnienie |
|---|---|---|---|
| 1 | Jasność odpowiedzi na pytanie z nazwy | 8 | Hero daje jedną liczbę i słowne podsumowanie. Brakowało „co się zmieniło od wczoraj” – dodane w Brief. |
| 2 | Jakość i świeżość danych | 6 | Ceny i on-chain automatycznie co godzinę, ale ETF, dźwignia, Strategy, CPI i część ATH ręcznie. |
| 3 | Przejrzystość metodologii | 5 | Wagi silnika (np. MVRV 32,3, Puell 13,9) nie mają opisanego uzasadnienia. Trzeba to opisać albo uprościć. |
| 4 | Uczciwość wobec użytkownika | 8 | Kompletność danych, ostrzeżenia o nieaktualności, brak obietnic zysku. Minus za brak historii (już dodana). |
| 5 | Projekt wizualny i marka | 8 | Spójna paleta, animacja Bitcoin Sunrise z obsługą reduced-motion. |
| 6 | UX na telefonie | 7 | Brak poziomego przewijania w 360 px. Strona jest długa, nawigacja do sekcji pomaga. |
| 7 | Dostępność | 8 | Lighthouse 100 po poprawce etykiety przycisku języka. Nie testowano czytnika ekranu na prawdziwym urządzeniu. |
| 8 | Wydajność | 5 | Lighthouse mobile 70, LCP 6,2 s (lokalnie, bez kompresji). sib.js i Chart.js po ~220 KB. |
| 9 | SEO | 3 | Celowo `noindex` w testach. Kanoniczny adres wskazuje github.io, brak treści pod frazy. |
| 10 | Bezpieczeństwo frontu | 7 | Escapowanie w szablonach, brak sekretów w JS. Brak CSP (GitHub Pages nie pozwala na nagłówki). |
| 11 | Prywatność | 8 | Brak ciasteczek reklamowych i fingerprintingu. Formularz w `/aplikacja/` łączy e‑mail z odpowiedziami ankiety. |
| 12 | Automatyzacja | 7 | Godzinowy workflow, testy jednostkowe w Pythonie. Ręczne pola nie mają przypomnień o wieku. |
| 13 | Edukacja | 6 | Słowniczek i opisy wskaźników są, brak osobnych podstron do wyszukiwarki. |
| 14 | Narzędzia osobiste (plan, portfel, dziennik) | 7 | Działają lokalnie, bez konta. Brak eksportu/importu w jednym miejscu. |
| 15 | Aktualności i eksperci | 6 | Dużo treści, słaba selekcja. Brief dodaje 3 najważniejsze według reguł. |
| 16 | Kontekst makro i kalendarz | 6 | Dodany kalendarz FOMC/CPI/NFP 2027 z oficjalnych źródeł. Brak automatycznej aktualizacji. |
| 17 | Wyróżnik wobec konkurencji | 7 | Polski język, jedna ocena, narzędzia osobiste bez konta. Konkurencja ma więcej wskaźników. |
| 18 | Gotowość do zbierania opinii | 9 | Ankieta z walidacją po obu stronach, czeka tylko na podłączenie arkusza. |
| 19 | Gotowość pod WordPress i aplikację | 6 | Wtyczka WP istnieje, warstwa transportu ankiety ma tryb `wp`. Silnik nadal jest jednym dużym plikiem. |
| 20 | Model biznesowy (Premium) | 4 | Cena ustalona przez właściciela: 29,90 zł/mies. (16.12.2026). Licencja Coin Metrics NC blokuje płatny użytek bez umowy. |

Średnia: 6,6.

## 3. Najważniejsze ustalenia

**Robimy lepiej niż większość:** jedna liczba po polsku, uczciwy komunikat o brakach danych, narzędzia osobiste bez rejestracji, brak reklam.

**Robimy gorzej:** mniej wskaźników i krótsza historia niż Bitbo, Look Into Bitcoin czy Checkonchain. Ręczne dane, które łatwo się starzeją. Wolne ładowanie na telefonie.

**Brakuje:** opisu metodologii z uzasadnieniem wag, eksportu danych użytkownika, podstron SEO, automatycznego kalendarza.

**Zbędne lub do uproszczenia:** w sekcji aktualności jest za dużo pozycji na raz; część kart powtarza te same liczby (cena w trzech miejscach).

## 4. Ryzyka do decyzji właściciela

1. **Licencja Coin Metrics Community (CC BY-NC 4.0).** Wersja płatna nie może korzystać z tych danych bez licencji komercyjnej. Decyzja biznesowa: licencja, inne źródło albo dane CM tylko w wersji darmowej.
2. **alternative.me** wymaga podpisu źródła przy danych F&G. Podpis jest w stopce, warto dodać go też przy samej wartości.
3. **CPI** jest wpisywane ze źródła prasowego (forklog). Lepiej brać je z BLS lub FRED (seria CPIAUCSL jest dostępna automatycznie).
4. **Formularz w `/aplikacja/`** wysyła e‑mail razem z odpowiedziami o cenie i funkcjach, a sama ankieta zostaje tylko w przeglądarce. Brief zakazuje łączenia ankiety z listą mailową. Proponuję rozdzielić to w P1 (nie zmieniałem, bo to dotyczy działającej wtyczki WP).
5. **Polityka prywatności** nie opisuje jeszcze ankiety ani statystyk. Tekst prawny zostawiam właścicielowi.
6. **Cena Premium** i obietnice dla pierwszych 100 osób: bez decyzji nic nie zmieniałem, promocja zostaje wyłączona.

## 5. Problemy znalezione i naprawione w tej gałęzi

- Pasek podglądu zostawał po polsku w wersji EN.
- Ankieta nachodziła na kartę pierwszej wizyty i przewodnik – teraz czeka.
- Oś wykresu historii zaczynała się przed danymi.
- Etykieta przycisku języka nie zawierała widocznego tekstu (błąd dostępności).
- Stopka opisywała źródła nieaktualnie (teraz rozróżnia automatyczne i ręczne).
