# Changelog

## 2.16.0-beta (30.12.2026)
- „Trafność ekspertów” obejmuje lata od 2021, czyli od poprzedniego szczytu i bessy. Raport można filtrować po roku, a przy każdej osobie widać lata, z których nie ma źródeł.
- Sprawdzone są wszystkie osoby z katalogu. Zdania zbyt ogólne są pokazane, ale bez oceny.
- `scripts/build_track.py` dzieli raport na kilka poleceń SQL ze skrótami kontrolnymi.

## 2.15.0-beta (30.12.2026)
- Nowy wygląd „Wschód” (`sib-glow.css`): granatowa czerń, świecący łuk za panelem pulpitu, wyśrodkowany tytuł, karty z poświatą od dołu i pod kursorem, szklany nagłówek, łagodne wejścia sekcji. Treść, dane i funkcje bez zmian.
- Premium używa tych samych zasad w kolorze szampana.
- Aktualności: strona nie skacze podczas wczytywania.
- Automat: chwilowa awaria YouTube nie zatrzymuje już odświeżania cen ani publikacji.

## 2.14.0-beta (29.12.2026)
- „Trafność ekspertów” na stronie Premium: dawne prognozy z datą, źródłem i jawną regułą oceny. Raport jest w bazie i dostaje go tylko konto z aktywnym Premium (`supabase/trafnosc.sql`, `expert_report`). Wynik eksperta dopiero od 5 rozstrzygniętych prognoz.
- Ocenę liczy `scripts/build_track.py` z dziennych cen zamknięcia. Lista prognoz jest poza repozytorium. Nowy raport co 6 miesięcy.
- Usunięta stara publiczna tabela trafności ze strony Eksperci i z `data/static.json`: część wierszy nie miała źródeł.

## 2.13.0-beta (29.12.2026)
- Alerty o planie także mailem (`supabase/functions/alerts/smtp.js`). Wysyłka rusza po wpisaniu sekretów `SMTP_USER` i `SMTP_PASS`. Limit: 10 listów na osobę i 100 łącznie na dobę.
- Plan DCA: budżet miesięczny i mnożniki dla faz rynku. Faza potwierdzona, ta sama co na stronie głównej.
- Usunięte z Premium: „Co by było gdyby”, kalkulator PIT-38 i import z giełd (nie czytał układu Krakena ani dat w polskim zapisie). Zapisane transakcje można pobrać jako CSV.
- Nowa strona `akademia/podatek/`: jak rozlicza się kryptowaluty, ze źródłami.

## 2.12.0-beta (29.12.2026)
- Nowi eksperci: Maciej Tomczyk i Gotowy na Krypto. 321 Crypto był już w katalogu, ma teraz potwierdzony kanał i wyższą pozycję.
- Lista „Twoi eksperci” z boku strony Eksperci, na telefonie jako pasek u góry. Kliknięcie osoby pokazuje jej filmy.
- „Tydzień Twoich ekspertów” na stronie Eksperci i w raporcie Premium: tylko obserwowane osoby, tylko po zalogowaniu. Punkty pochodzą z rozdziałów i opisów w RSS YouTube (`data/week.json`, `assets/sib-week.js`). Bez AI, bez napisów i bez zgadywania treści.

## 2.11.0-beta (29.12.2026)
- Pulpit od nowa ułożony: pytanie, odpowiedź jednym akapitem, jeden panel (faza, dwa wyniki, trzy liczby) i najwyżej dwa przyciski. Porównanie cykli na pulpicie tylko w widoku zaawansowanym.
- Część darmowa ma pomarańczowy gradient (nagłówki, przyciski, paski, karty), Premium zostaje złote. Zamiast monety w tle jest spokojna poświata.
- Nagłówek ma szerokość treści i jeden wiersz od 1200 px. Przełącznik widoku na komputerze jest tylko nad treścią.
- Oba wyniki mają te same nazwy i kolory na pulpicie i w Analizach.

## 2.10.0-beta (29.12.2026)
- Narzędzia Premium (plan DCA, plan wyjścia, symulator, PIT-38, import, raport, checklista) są tylko dla zalogowanych. Dane zapisane wcześniej w przeglądarce zostają i można je pobrać bez logowania. Zamek działa po stronie przeglądarki.
- Powiadomienia push o poziomach zakupu, progach wyjścia i dniu zakupu, także przy zamkniętej stronie. Wysyła je funkcja `supabase/functions/alerts`, budzona co 5 minut przez bazę.
- Usunięty stary, nigdy niewdrożony serwer powiadomień na Cloudflare (`workers/alerts`) i alarmy działające tylko w otwartej karcie.

## 2.9.0-beta (29.12.2026)
- Widok podstawowy i zaawansowany naprawdę się różnią na 10 stronach. Podstawowy: krótkie wnioski i kilka wskaźników. Zaawansowany: tabela składników i wag, wszystkie wskaźniki, progi, warunki, historia i ustawienia wykresów.
- Pasek na górze strony mówi, który widok jest włączony i co pokazuje drugi. Przełącznik znika tam, gdzie nic nie zmienia.

## 2.8.0-beta (29.12.2026)
- Testowe Premium: każde konto dostaje 30 dni od pierwszego logowania. Daty ustala baza (tabela `premium`, funkcja `my_premium`), strona tylko je pokazuje. Narzędzia są nadal otwarte dla wszystkich.
- Strona Premium: przy każdej funkcji widać, czy działa i czego brakuje. Zniknęły ranking ekspertów na zmyślonych danych i makieta powiadomień. Złoty wygląd (`sib-premium.css`).
- Import z giełd: transakcje w USDT i innych kryptowalutach nie trafiają już do PIT-38 jako dolary.

## 2.7.1-beta (29.12.2026)
- Ikona konta w nagłówku każdej podstrony pokazuje, czy jesteś zalogowany.
- Logowanie przez Google, bez skryptów Google na stronie. Identyfikator klienta jest w `site.json` (`accounts.google`), sekret nie jest potrzebny.

## 2.7.0-beta (29.12.2026)
- Konta użytkowników na Supabase (`konto/`): rejestracja linkiem z e-maila, logowanie, reset i zmiana hasła, kopia portfela na życzenie, usunięcie konta. Notatki i filmy zostają w przeglądarce.

## 2.6.0-beta (29.12.2026)
- Widok filmu z notatkami: czas filmu wstawia się sam, zapis bez przycisku, klik w czas przewija film. Panel można ukryć.
- Strona „Moje notatki” (`panel/notatki/`): szukanie, #tagi, przypinanie, listy zadań, przypomnienia, kosz na 30 dni, eksport MD, TXT i PDF, zapisane filmy i ostatnio oglądane.
- Eksport i import danych w Moim panelu obejmuje notatki i filmy.

## 2.5.1-beta (29.12.2026)
- Nastroje na pulpicie: oś od 0 do 100 z kropką w miejscu odczytu Fear & Greed.

## 2.5.0-beta (29.12.2026)
- Poranna prasówka (`aktualnosci/prasowka/`): jedno wydanie dziennie od 5:00 czasu polskiego. Rynek względem poprzedniego wydania, pięć wiadomości ze źródłami, alerty, kalendarz i nowe filmy. Bez AI i bez prognoz. Wejście z pulpitu i z Aktualności, 7 ostatnich wydań.

## 2.4.1-beta (29.12.2026)
- Wyraźna hierarchia na całej stronie: nagłówki sekcji pomarańczowe i oddzielone linią, tytuły bloków piaskowe, wyniki białe. Faza rynku na własnym tle.

## 2.4.0-beta (29.12.2026)
- Nowy pulpit i 12 podstron zamiast jednej długiej strony. Stare adresy kierują na nowe miejsca.
- Widok podstawowy i zaawansowany.
- Metodologia 1.2: inflacja CPI ważna 80 dni zamiast 45. „Ryzyko” w dniu zmiany 95 → 85, „Atrakcyjność” i fazy bez zmian.
- Faza na pulpicie i w raporcie tygodniowym to faza potwierdzona (14 dni).
- „Usuń moje dane” usuwa wszystkie zapisy strony w przeglądarce.
- Poprawione nieprawdziwe opisy częstotliwości aktualizacji. „NIEAKTUALNE” przy cenie zmienione na „opóźnione”.
- Średni koszt Strategy: 75 340 USD (stan na 27.12.2026).
- Strona główna waży 309 kB zamiast 577 kB.
- Dokumentacja 2.0, start w `IMPLEMENTATION_STATUS.md`.

## 2.3.1-beta (17.12.2026)
- Wykres „Kto trzyma bitcoiny?” w sekcji Cykle (ETF-y, Strategy, inne spółki, państwa, firmy prywatne, utracone, ulica i reszta), przedziały zamiast jednej liczby, źródła i data, aktualizacja raz w miesiącu. Nowy krok w oprowadzaniu (15 kroków).
- Nowe oprowadzanie po stronie (14 kroków, PL/EN): odczyt na dziś, Brief, odczyty, wyniki, historia i faza, zegar cyklu, sygnały, gospodarka i kalendarz, eksperci, aktualności, edukacja, portfel, Premium, stopka. Przyciski „Jak korzystać ze strony?” na górze, „Oprowadź mnie” w karcie pierwszej wizyty i „Oprowadzanie po stronie” w stopce. Krok „Wstecz”.
- Etykieta przy wynikach: „beta · metodologia 1.1” zamiast „eksperymentalny v0.2.0”.
- Naprawa zgniecionych pasków w sekcji cykli.
- Przegląd darmowych zamienników dla ceny, ETF, YouTube i hostingu (`LICENSE_AUDIT.md`, z wzorami listów do Bitstamp i Farside).
- Przygotowana kopia na Cloudflare Pages (`deploy-cloudflare.yml`, uśpiona do czasu dodania sekretów) i nagłówki bezpieczeństwa `_headers`.
- Korekta: kanały YouTube działają (34 z 36); log nie ostrzega już o ekspertach celowo bez kanału.

## 2.3.0-beta – metodologia 1.1 (gałąź `beta-p2`)

### Dodane
- Strona „Jak liczymy?” (`/metodologia/`) z wagami, progami, obsługą braków danych, ograniczeniami i historią wersji. Link w stopce i przy ocenie.
- Numer wersji metodologii w silniku i w dziennych migawkach.
- „Faza rynku w czasie”: od kiedy trwa potwierdzona faza (14 dni), ile dni, poprzednia faza, kompletność danych, co mogłoby zmienić fazę, ostatnie 8 faz.
- Cennik w jednym pliku `sib-pricing.js`: 29,90 zł miesięcznie, 299 zł rocznie (oszczędność 59,80 zł, 17%). Premium oznaczone jako planowane, bez płatności.
- Opcjonalne pytanie o preferowane rozliczenie w ankiecie (kolumna S).
- Lista oczekujących w osobnym prywatnym arkuszu (`setupWaitlist`), formularz tylko e‑mail i zgoda.
- Własny Puell Multiple z historii cen i emisji. Makro z BLS (CPI) i NY Fed (stopa), co 6 godzin.
- Backtest 2015–2026 (`scripts/backtest/`) i model biznesowy (`scripts/model/`).
- Dokumenty: LICENSE_AUDIT, METHODOLOGY, METHODOLOGY_BACKTEST, BUSINESS_MODEL, SECURITY_AUDIT, TECHNICAL_HANDOVER.

### Usunięte (brak licencji na użycie komercyjne)
- Coin Metrics: MVRV, MVRV Z, NUPL, cena realizowana.
- Farside: przepływy ETF.
- S&P 500 w porównaniu.
- CoinGecko w alertach cenowych (zastąpione alternative.me + kurs NBP).
- Pobieranie stron HTML YouTube (opisy kanałów).
- Wartości ręczne zastąpione automatycznymi (Puell, CPI, stopa Fed); usunięte nieaktualne ręczne średnie 200‑dniowe i 200‑tygodniowe.

### Zmienione
- Faza „akumulacja” liczona z F&G i Puell zamiast MVRV.
- Polityka prywatności: ankieta (uzasadniony interes, maks. 12 miesięcy), lista oczekujących (zgoda, maks. 24 miesiące), Google jako podmiot przetwarzający.
- Nota prawna: aktualna lista źródeł.

## 2.2.0-beta (gałąź `beta-p0`, opublikowane 16.12.2026)

### Dodane
- Pasek BETA i przycisk „Przekaż swoją opinię” (strona główna i aplikacja).
- Ankieta testerów: 5 pytań + komentarz + opcjonalne pytanie o cenę Premium; zapis do prywatnego arkusza przez Google Apps Script (`nowa/beta/apps-script/Code.gs`).
- „Twój Bitcoin w 60 sekund” – dzienne podsumowanie zmian według reguł.
- Historia oceny 0–100 z wykresem i zmianami 1/7/30/90 dni.
- Kalendarz wydarzeń makro 2027 (FOMC, CPI, raport o zatrudnieniu).
- Centrum statusu danych (`#status`).
- Opcjonalne anonimowe statystyki testów (domyślnie wyłączone).
- Skrypt `build_daily.py` (migawki dzienne, status danych) i historia w `build_metrics.py`.
- Workflow CI dla gałęzi (`ci-branch.yml`).
- Dokumentacja w `nowa/docs/`.

### Zmienione
- Opisy źródeł w stopce rozróżniają dane automatyczne i ręczne.
- Silnik oceny udostępnia `evalAt()` do liczenia oceny dla dowolnej daty.

### Naprawione
- Pasek podglądu w wersji EN był po polsku.
- Etykieta dostępności przycisku języka.
- Okienka nie nachodzą na siebie (karta pierwszej wizyty, przewodnik, ankieta).
