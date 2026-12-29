# Testy

| Co | Polecenie | Wynik 29.12.2026 |
|---|---|---|
| Skrypty danych | `cd nowa/scripts && python3 -m unittest discover` | 34 zaliczone |
| Skrypty starszej wersji | `python3 -m unittest discover -s scripts/tests` | 4 zaliczone |
| Silnik wyników | `node --test nowa/tests/engine.test.mjs` | 7 zaliczonych |
| Zgodność stron ze źródłami | `python3 nowa/scripts/build_pages.py --check` | zgodne |
| Konta | `node nowa/tests/konto.cjs` ([opis](../../supabase/tests/README.md)) | 63 sprawdzenia zaliczone na lokalnym Supabase Auth. W jednym z trzech przebiegów pierwsze zapytanie do bazy dostało raz odmowę (401), czego nie udało się powtórzyć. Strona ponawia teraz takie zapytanie |
| Logowanie przez Google | `node nowa/tests/google.cjs <skrzynka>` | 41 sprawdzeń zaliczonych na lokalnym Supabase Auth z udawanym Google (podpisany token, zła odpowiedź, zgoda, łączenie kont, usuwanie) |
| Przeglądarka | `node nowa/tests/browser.cjs [adres]` (Playwright) | 416 kombinacji bez problemów, 45 sprawdzeń zachowania zaliczonych |

Test przeglądarkowy sprawdza 13 podstron na 8 szerokościach (320–1920 px), po polsku i angielsku, w obu widokach: błędy skryptów, przewijanie w bok, jeden nagłówek H1, wielkość pól dotyku, puste bloki, język. Osobno sprawdza zachowania: przekierowania starych adresów, menu, klawiaturę, zegar, zapamiętywanie widoku, brak danych i oprowadzanie.

Regresja silnika: stara i nowa wersja policzyły 3 253 dni od 2018 r. Różnic w atrakcyjności i fazie: 0.

**Nie sprawdzono:** prawdziwego iPhone'a i Safari, czytnika ekranu z użytkownikiem, miniatur YouTube (sieć testowa je blokuje), prędkości na docelowym serwerze. Na działającym projekcie Supabase z wysyłką przez Gmail sprawdzono tylko rejestrację (e-mail, hasło, sesja, zapis zgody) i logowanie przez Google. Reset hasła, kopię danych i usunięcie konta sprawdzono lokalnie. Płatności nie istnieją.
