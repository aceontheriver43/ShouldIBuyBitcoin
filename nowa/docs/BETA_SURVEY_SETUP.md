# Ankieta BETA – instrukcja uruchomienia krok po kroku

Czas: ok. 20–30 minut. Koszt: 0 zł. Potrzebujesz tylko konta Google.

**Jak to działa:** strona (GitHub Pages) → aplikacja internetowa Google Apps Script → Twój **prywatny** arkusz Google.
Publiczny adres przyjmuje wyłącznie nowe odpowiedzi. Nie ma w nim żadnej funkcji, która oddaje odpowiedzi innym osobom.
Arkusz widzisz tylko Ty (dopóki sam go komuś nie udostępnisz).

> **Stan na 16.12.2026: wszystko poniżej jest już zrobione i działa.** Arkusz „SIB – ankieta BETA (prywatne)” i arkusz „SIB – lista oczekujących (prywatne)” istnieją, skrypt ma wersję 1.1.0, a adres `/exec` jest wpisany w obu stronach. Instrukcja zostaje na wypadek odtwarzania od zera lub przenosin.
> Kod serwera: [`nowa/beta/apps-script/Code.gs`](../beta/apps-script/Code.gs).

---

## 1. Utwórz prywatny arkusz
1. Wejdź na <https://sheets.google.com> (zaloguj się swoim kontem Google).
2. Kliknij **Pusty arkusz** (duży plus).

## 2. Nadaj nazwę
3. Kliknij „Arkusz bez nazwy” w lewym górnym rogu i wpisz: **SIB – ankieta BETA (prywatne)**. Enter.
4. **Nie klikaj „Udostępnij”.** Arkusz ma zostać prywatny.

## 3. Utwórz projekt Apps Script
5. W menu arkusza: **Rozszerzenia → Apps Script**. Otworzy się edytor kodu w nowej karcie.
6. U góry kliknij „Projekt bez nazwy” i nazwij go **SIB ankieta**.

## 4. Wklej kompletny kod
7. W edytorze zaznacz cały istniejący kod w pliku `Kod.gs` (Ctrl+A / Cmd+A) i usuń go.
8. Otwórz plik [`Code.gs` z repozytorium](https://github.com/aceontheriver43/ShouldIBuyBitcoin/blob/main/nowa/beta/apps-script/Code.gs) → przycisk **Raw** → zaznacz wszystko → skopiuj → wklej do edytora.
9. Zapisz: ikona dyskietki albo Ctrl+S / Cmd+S.

## 5. Identyfikator arkusza
10. Nic nie musisz wpisywać. Ponieważ otworzyłeś edytor **z arkusza**, skrypt sam go znajdzie i zapamięta przy pierwszym uruchomieniu `setup`.
    *(Opcjonalnie: jeśli kiedyś przeniesiesz kod do osobnego projektu, wpisz w `CONFIG.SHEET_ID` identyfikator z adresu arkusza – to fragment między `/d/` a `/edit`.)*

## 6. Uprawnienia i przygotowanie zakładek
11. Na pasku nad kodem wybierz z listy funkcję **setup** i kliknij **Uruchom**.
12. Google poprosi o autoryzację: **Przejrzyj uprawnienia** → wybierz swoje konto → jeśli zobaczysz „Google nie zweryfikował tej aplikacji”, kliknij **Zaawansowane → Przejdź do SIB ankieta (niebezpieczne)** → **Zezwól**.
    To normalne dla własnych skryptów: skrypt prosi o dostęp do **tego** arkusza (oraz innych arkuszy na Twoim koncie – tak Google nazywa zakres „Spreadsheets”). Skrypt nie wysyła niczego poza Twoje konto.
13. Na dole pojawi się „Gotowe. Zakładki: RAPORT, ODPOWIEDZI, SUGESTIE, ANALITYKA, STATYSTYKI”. Wróć do arkusza – zobaczysz te zakładki.

## 7. Wdróż aplikację internetową
14. W edytorze: **Wdróż → Nowe wdrożenie**.
15. Kliknij ikonę koła zębatego przy „Wybierz typ” → **Aplikacja internetowa**.
16. Ustaw:
    - Opis: `ankieta beta-1`
    - **Wykonaj jako: Ja** (Twoje konto – tylko wtedy skrypt może pisać do Twojego prywatnego arkusza)
    - **Kto ma dostęp: Każdy** (to oznacza, że każdy może *wysłać* odpowiedź; nikt nie może jej *odczytać* – w kodzie nie ma takiej funkcji)
17. **Wdróż**. Jeśli Google poprosi ponownie o uprawnienia – zezwól.

## 8. Skopiuj adres endpointu
18. Skopiuj **URL aplikacji internetowej** – wygląda jak `https://script.google.com/macros/s/AKfy…/exec`.
19. Sprawdź go: wklej adres do przeglądarki. Powinieneś zobaczyć tylko: `{"ok":true,"service":"sib-feedback","version":"1.1.0"}`.

## 9. Dodaj adres do konfiguracji portalu
20. Na GitHubie otwórz plik `nowa/index.html` → ikona ołówka (Edit).
21. Wyszukaj (Ctrl+F): `"feedback": {"endpoint": ""`.
22. Wklej adres między cudzysłowy: `"feedback": {"endpoint": "https://script.google.com/macros/s/AKfy…/exec", …`
23. To samo zrób w `nowa/aplikacja/index.html` (strona aplikacji ma ten sam przycisk opinii).
24. **Commit changes**. Po 1–2 minutach strona się opublikuje (zakładka Actions → zielony znaczek).

> Adres `/exec` nie jest sekretem – to publiczna skrzynka nadawcza. Nie da się nim odczytać odpowiedzi.
> W kodzie strony nie ma żadnych kluczy ani tokenów.

Opcjonalnie w tym samym miejscu:
- `"analytics": true` – włącza **anonimowe statystyki** (liczniki zdarzeń: wyświetlenia zaproszenia, rozpoczęte/ukończone ankiety, wejścia w sekcje). Zbierane są **tylko od osób, które same je włączą** w „Ustawieniach prywatności” w stopce. Przed włączeniem uzupełnij politykę prywatności (patrz punkt „Prywatność” niżej).
- `"waitlist": true` (włączone) – zapisy na listę oczekujących przez ten sam skrypt, ale do **osobnego** arkusza. Arkusz tworzy funkcja **setupWaitlist** (uruchom ją raz w edytorze). Zakłada „SIB – lista oczekujących (prywatne)” i zapisuje jego identyfikator we właściwościach skryptu, więc nie trafia on do repozytorium. Adresy e-mail nigdy nie trafiają do arkusza ankiety.

## 10. Wyślij testową ankietę
25. Otwórz stronę z dopiskiem `?survey=test` na końcu adresu, np. `https://aceontheriver43.github.io/ShouldIBuyBitcoin/nowa/?survey=test&utm_source=test`.
    Tryb testowy pokazuje zaproszenie po 5 s zamiast po 30 s. `utm_source=test` oznacza odpowiedź jako testową.
26. Kliknij **Wypełnij ankietę**, odpowiedz na pytania i kliknij **Wyślij opinię** (ankieta odrzuca wysłanie szybsze niż 4 sekundy – to ochrona przed automatami).
27. „Dziękujemy za Twoją opinię!” pojawi się **dopiero, gdy arkusz potwierdzi zapis**. Odpowiedz też na pytanie o cenę i opcjonalne pytanie o rozliczenie (miesięcznie / rocznie / nie wiem).

## 11. Sprawdź zapis
28. W arkuszu, zakładka **ODPOWIEDZI** – nowy wiersz z datą, odpowiedziami, typem urządzenia i źródłem `test`.
29. Jeśli wpisałeś komentarz – pojawi się też w zakładce **SUGESTIE** z typem nadanym automatycznie (Błąd / Propozycja funkcji / Czytelność / Opinia) i statusem „Nowe”.

## 12. Sprawdź statystyki
30. Zakładka **STATYSTYKI** – liczba ankiet, rozkład ocen, rankingi sekcji i funkcji, zrozumiałość, częstotliwość, ceny, urządzenia, źródła kampanii.
31. Zakładka **RAPORT** – podsumowanie z wykresami. Odświeża się samo. Puste wykresy przy braku danych to nie błąd.
    Przy pytaniach wielokrotnego wyboru procenty sumują się do ponad 100% (jedna osoba wskazuje do 3 odpowiedzi) – jest to opisane w arkuszu.

## 13. Sprawdź prywatność w trybie incognito
32. Otwórz okno incognito i wklej adres swojego arkusza. Powinieneś zobaczyć **prośbę o zalogowanie / brak dostępu**. Jeśli arkusz się otwiera – w arkuszu kliknij **Udostępnij** i ustaw „Ogólny dostęp: **Z ograniczeniami**”.
33. W incognito otwórz adres `/exec` – ma pokazać tylko `{"ok":true,…}`, bez żadnych odpowiedzi.

## 14. Usuń odpowiedzi testowe
34. W edytorze Apps Script wybierz funkcję **deleteTestRows** → **Uruchom**. Usuwa wiersze z wersją `TEST` lub źródłem `test` (oraz ich sugestie i zdarzenia).
    Możesz też usunąć wiersz ręcznie: prawy przycisk na numerze wiersza → Usuń wiersz.
    *(Funkcja **addTestRow** wstawia jeden przykładowy wiersz – przydatna, by zobaczyć wykresy przed pierwszymi testerami.)*

## 15. Sprawdzanie nowych odpowiedzi
35. Otwieraj arkusz, zakładka **RAPORT** (podsumowanie) i **SUGESTIE** (komentarze). W SUGESTIACH ustawiaj Status, Priorytet i Notatkę – to Twoja lista zadań.
36. Powiadomienia e-mail o nowych odpowiedziach (opcjonalnie): w arkuszu **Narzędzia → Reguły powiadomień → Gdy zmiany zostaną wprowadzone → Raz dziennie**.

## 16. Eksport do CSV
37. W arkuszu wybierz zakładkę → **Plik → Pobierz → Wartości rozdzielone przecinkami (.csv)**. Eksport dotyczy bieżącej zakładki.

## 17. Aktualizacja skryptu
38. Wklej nowy kod (jak w kroku 7–9) i zapisz.
39. **Wdróż → Zarządzaj wdrożeniami** → ołówek przy istniejącym wdrożeniu → **Wersja: Nowa wersja** → **Wdróż**.
    Adres `/exec` się **nie zmienia**, więc nie trzeba nic poprawiać na stronie. (Uwaga: „Nowe wdrożenie” tworzy **nowy** adres – wtedy trzeba go wpisać w `index.html`.)
40. Gdy zmienisz pytania ankiety, zmień też wersję: w `index.html` `"version": "beta-2"` i w kodzie `SURVEY_VERSIONS: ['beta-1','beta-2']`. Testerzy, którzy wypełnili starą wersję, dostaną zaproszenie ponownie.

## 18. Najczęstsze problemy

| Objaw | Przyczyna | Co zrobić |
|---|---|---|
| Ankieta mówi „nie jest jeszcze podłączona” | Pusty `endpoint` w `index.html` | Krok 20–24 |
| „Nie udało się połączyć z serwerem ankiety” | Zły adres (np. `/dev` zamiast `/exec`), wdrożenie z dostępem „Tylko ja” | Skopiuj adres `/exec` z Zarządzaj wdrożeniami; „Kto ma dostęp: Każdy” |
| Adres `/exec` pokazuje stronę logowania Google | Dostęp ustawiony na „Każdy z kontem Google” lub „Tylko ja” | Zmień na „Każdy” i wdroż nową wersję |
| Kod błędu `server_error` | Brak zakładek | Uruchom `setup` jeszcze raz (nie kasuje odpowiedzi) |
| Kod błędu `bad_version` | Strona wysyła nową wersję ankiety, skrypt jej nie zna | Dopisz wersję do `SURVEY_VERSIONS`, wdroż nową wersję |
| Kod błędu `rate_limited` | Ponad 30 ankiet/min lub 1500/dobę | Normalnie się nie zdarza; jeśli to prawdziwy ruch – podnieś limity w `CONFIG` |
| Zmiana kodu nie działa | Zapisano kod, ale nie wdrożono nowej wersji | Krok 39 |
| „Przekroczono limit” w Apps Script | Limity darmowego konta (m.in. łączny czas działania skryptów dziennie) | Przy 100 testerach to nie powinno wystąpić; wyłącz `analytics`, jeśli zdarzeń jest bardzo dużo |
| Statystyki pokazują #ERROR | Ręcznie zmieniono nagłówki/kolejność kolumn w ODPOWIEDZI | Nie zmieniaj kolumn A–S; w razie potrzeby uruchom `setup` |

## 19. Kolumny i zmiany w wersji 1.1.0
- Kolumna **S (19)** w ODPOWIEDZI: „Preferowane rozliczenie (opcjonalnie)” – Miesięcznie / Rocznie / Nie wiem. Wysyłana razem z odpowiedzią o cenę. Inne wartości serwer odrzuca (`bad_answer`).
- `setup` przepisuje wiersz nagłówków, więc po aktualizacji kodu uruchom go raz. Odpowiedzi zostają.
- Poprawka ustawień regionalnych: `setup` przełącza arkusz na ustawienia `en_US`, bo formuły statystyk są zapisane w składni angielskiej i polski arkusz odrzucał je jako błąd.
- `deleteTestRows` usuwa też wpisy z listy oczekujących oznaczone `utm_source=test`.

## 20. Lista oczekujących
- Formularz: e‑mail i osobna zgoda. Bez pytań ankiety, bez newslettera.
- Serwer sprawdza format e‑maila (formuła typu `=HYPERLINK(…)` nie przechodzi walidacji, a każda komórka i tak jest zabezpieczona przed formułami), wymaga zgody i pomija duplikaty bez względu na wielkość liter (`already`).
- Arkusz ma kolumny: data zapisu, e‑mail, język, treść zgody, źródło (utm_source), status. Przechowywanie maks. 24 miesiące (zapisane w polityce prywatności).
- Wypisanie: tester pisze e‑mail, Ty usuwasz wiersz. Wysyłki masowej nie ma.

## 21. Linki z oznaczeniem źródła (UTM)
Przy publikacji linku dodaj parametry, żeby w arkuszu było widać, skąd przyszedł tester. Zapisują się tylko przy wysłaniu ankiety lub zapisu, bez śledzenia wizyt i bez identyfikatorów.

| Gdzie | Link |
|---|---|
| Grupa na Facebooku | `…/nowa/?utm_source=facebook&utm_medium=group&utm_campaign=beta1` |
| YouTube (opis filmu) | `…/nowa/?utm_source=youtube&utm_medium=video&utm_campaign=beta1` |
| Partner / znajomy twórca | `…/nowa/?utm_source=partner-NAZWA&utm_medium=referral&utm_campaign=beta1` |
| Wiadomość prywatna | `…/nowa/?utm_source=dm&utm_medium=direct&utm_campaign=beta1` |
| Twoje testy | `…/nowa/?survey=test&utm_source=test` (usuwane przez `deleteTestRows`) |

## 22. Raport z bety – struktura
Po 2–4 tygodniach testów raport w zakładce RAPORT plus krótka notatka:
1. Liczba ankiet i źródła (UTM).
2. Ocena ogólna i zrozumiałość (rozkład, mediana).
3. Najczęściej używane i niezrozumiałe sekcje.
4. Gotowość do zapłaty: rozkład cen i preferowanego rozliczenia (miesięczne vs roczne).
5. Zapisy na listę oczekujących (liczba, źródła). Nie pokazujemy liczników publicznie.
6. Najważniejsze sugestie (SUGESTIE, status „Nowe” → decyzja).
7. Błędy zgłoszone i naprawione.
8. Decyzje: co do P1, czy cena się utrzymuje, co wyciąć.

## Prywatność – co uzupełnić przed startem testów
- **Zrobione 16.12.2026** (do weryfikacji przez prawnika): polityka ma sekcje o ankiecie (uzasadniony interes, maks. 12 miesięcy) i liście oczekujących (zgoda, maks. 24 miesiące), Google jako podmiot przetwarzający. Poniżej pierwotna lista do sprawdzenia:
- W `nowa/prawne/prywatnosc.html` dopisz sekcję o ankiecie: cel (rozwój portalu), administrator (Twoje dane kontaktowe), odbiorca/podmiot przetwarzający (Google – Apps Script i Sheets), okres przechowywania (proponuję: do końca testów, maks. 12 miesięcy), prawa (dostęp, sprzeciw, usunięcie – o ile da się powiązać odpowiedź z osobą). Taki sam skrót jest w samej ankiecie („Jak przetwarzamy odpowiedzi”).
- Jeśli włączysz `analytics` lub `waitlist` – opisz je osobno. Lista oczekujących to dane osobowe (e-mail) – wymaga podanej zgody i możliwości wypisania.
- Treść polityki to decyzja prawna – nie wpisałem jej za Ciebie.
