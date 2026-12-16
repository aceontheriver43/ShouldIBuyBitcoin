# Changelog

## 2.2.0-beta (gałąź `beta-p0`, nieopublikowane)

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
