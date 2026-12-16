# Backlog rozwoju

P0 – potrzebne do bety. P1 – proste, poprawiające jakość. P2 – większe zmiany, **tylko po zgodzie właściciela** (nic z P2 nie zostało zaczęte).

## P0 (zrobione w `beta-p0`)

| Zadanie | Kryterium ukończenia | Stan |
|---|---|---|
| Ankieta testerów z zapisem do prywatnego arkusza | zaproszenie po 30 s aktywności lub 80% przewinięcia, „Dziękujemy” dopiero po potwierdzeniu | gotowe, czeka na adres Apps Script |
| Kod Apps Script z walidacją i ochroną | testy jednostkowe zielone, odczyt danych przez GET niemożliwy | gotowe |
| Pasek BETA i przycisk „Przekaż swoją opinię” | widoczne w PL/EN, na stronie głównej i w aplikacji | gotowe |
| Status danych | lista źródeł z wiekiem i progiem | gotowe |
| Twój Bitcoin w 60 sekund | reguły bez AI, komunikat przy braku zmian | gotowe |
| Historia oceny 0–100 | rekonstrukcja bez zaglądania w przyszłość, zmiany 1/7/30/90 dni | gotowe (ocena okazji; ryzyko dopiero od dziennych migawek) |
| Kalendarz wydarzeń | oficjalne daty, strefa Europe/Warsaw | gotowe (2027) |
| Poprawki dostępności i błędów | Lighthouse a11y 100 | gotowe |

## P1 (proste, do zrobienia po becie)

1. Rozdzielić formularz `/aplikacja/`: e‑mail osobno, odpowiedzi ankiety osobno (wymaga zmiany wtyczki WP).
2. CPI z FRED zamiast ręcznego wpisu.
3. Strona „Metodologia” z wagami i uzasadnieniem.
4. Wydajność: odroczyć Chart.js do momentu przewinięcia do wykresu, podzielić sib.js, zmniejszyć `state.json`. Cel: LCP < 2,5 s (do zmierzenia po zmianie).
5. Eksport/import wszystkich danych użytkownika (plan, portfel, dziennik) jednym plikiem JSON.
6. Podpis źródła przy wartości F&G.
7. Market Radar jako jedna lista zmian z warstwy danych (rozbudowa Briefu, bez nowych źródeł).
8. Automatyczne przypomnienie o ręcznych danych starszych niż 7 dni.

## P2 (tylko za zgodą)

- Time Machine: wybór daty i pokazanie oceny z tamtego dnia. Silnik już to potrafi (`SIB.evalAt`), dla ryzyka brakuje historii ETF i dźwigni sprzed bety, więc pokazywałbym tylko ocenę okazji.
- Mapa stanowisk ekspertów: tylko z cytatów z datą i linkiem, ręcznie weryfikowanych.
- Konta użytkowników i synchronizacja (WordPress).
- Premium i płatności.
- Aplikacja mobilna (PWA jako pierwszy krok).
- Podstrony SEO z kalkulatorami.

## Darmowe / Premium – propozycja do decyzji

| Darmowe | Premium (propozycja) |
|---|---|
| Ocena 0–100, Brief, status danych, kalendarz | Alerty e‑mail/push przy zmianie oceny |
| Historia oceny 1 rok | Pełna historia i Time Machine |
| Plan, portfel, dziennik lokalnie | Synchronizacja między urządzeniami, eksport PDF |
| Aktualności i eksperci | Filtry i podsumowania tygodniowe |

Warunek: dane z licencją niekomercyjną (Coin Metrics) nie mogą stać za płatną częścią bez umowy. Ceny nie ustalam.

## SEO (po wyjściu z testów)

Teraz `noindex` jest celowe. Po przeniesieniu na shouldibuybitcoin.app: kanoniczny adres na domenę, sitemap, osobne podstrony z treścią pod frazy „czy kupić bitcoina”, „kiedy kupić bitcoin”, „bitcoin MVRV co to”, „kalkulator DCA bitcoin”, „fear and greed index bitcoin”, „halving bitcoin 2028”. Każda podstrona z jednym narzędziem lub wyjaśnieniem, bez kopiowania treści konkurencji.

## Analityka

Wybrane: własne, minimalne zdarzenia (wejście w sekcję, otwarcie ankiety) do tego samego Apps Script, tylko po zaznaczeniu zgody w ustawieniach prywatności, domyślnie wyłączone (`analytics:false`). Bez identyfikatorów, bez IP, z datą dnia zamiast godziny. Czy włączać i jaki zapis w polityce prywatności – decyzja właściciela. Linki UTM: `?utm_source=facebook&utm_medium=social&utm_campaign=beta1` (zapisywane tylko przy ankiecie).

## Architektura pod WordPress

Front wybiera transport w `SIB_CFG.feedback.backend`: `gas` (Apps Script) lub `wp` (`/wp-json/sib/v1/feedback`). Po przejściu na WordPress wystarczy dodać ten endpoint we wtyczce z tą samą walidacją co `Code.gs` i zmienić dwie wartości w konfiguracji.
