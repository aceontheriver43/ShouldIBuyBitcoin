# Publikacja

- Każde wypchnięcie do `main` publikuje stronę. Workflow `update-and-deploy.yml` robi to też co godzinę po odświeżeniu danych.
- Gałęzie sprawdza `ci-branch.yml`. Niczego nie publikuje.
- `deploy-cloudflare.yml` czeka na sekrety i do tego czasu nic nie robi.
- Serwer powiadomień wdraża się osobno, opis w `supabase/URUCHOMIENIE.md`.

## Wydanie zmiany
1. Zmień źródła, uruchom `build_pages.py` i testy z [TESTING.md](TESTING.md).
2. Wypchnij gałąź i poczekaj na zielone testy.
3. Zgoda właściciela, połączenie z `main`. Konflikt w `index.html` rozwiąż przez ponowne wygenerowanie, a w `nowa/data/` weź wersję z `main`.
4. Sprawdź stronę na żywo i status danych.

## Powrót do starej wersji
Gałąź `v1-przed-przebudowa`: przywróć z niego `nowa/` poza `nowa/data/` i workflow, zapisz nowym commitem. Nie przepisuj historii `main`.
