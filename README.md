# Should I Buy Bitcoin? – strona www (PWA)

Prosta strona, która działa jak aplikacja: na telefonie można ją „dodać do ekranu głównego”,
otwiera się bez paska przeglądarki i pokazuje ostatnie dane także offline.
Koszt: 0 zł (GitHub Pages + GitHub Actions). Opcjonalnie domena ok. 50–100 zł/rok.

## Co jest na stronie
| Zakładka | Zawartość | Skąd dane | Jak często |
|---|---|---|---|
| Rynek | cena BTC (USD/PLN), zmiana 24h, wykres 1M/3M/1R, Fear & Greed, spadek od ATH, dni od ATH, sygnalizator dołka, najnowsze filmy | CoinGecko i alternative.me (na żywo w przeglądarce), reszta z `data/*.json` | cena co 60 s |
| Sygnały | „teraz na tle dawnych dołków” + lista kontrolna 15 warunków | `data/rulers.json`, `data/signals.json` | ręcznie |
| Cykle | bessy, scenariusze dołka, halvingi, analogie Realized Price | `data/bears.json`, `scenarios.json`, `halv_tab.json`, `analogs.json` | ręcznie |
| Eksperci | najnowsze filmy 9 twórców + analizy z materiałów projektu | **automatycznie**: YouTube RSS → `data/videos_auto.json`; ręcznie: `data/videos.json` | co 3 h |
| Makro | sygnały cyklu 18-letniego, historia, prognozy autorów, przepływy ETF | `data/c18_*.json`, `data/etf.json` | ręcznie |
| Aplikacja | zapowiedź aplikacji mobilnej, zapis e-mail, instrukcja instalacji PWA | – | – |

Prywatny plan zakupów (`plan.json`) i portfel z dashboardu **nie** są publikowane.

## Automatyczne filmy – jak to działa
`scripts/fetch_videos.py` czyta oficjalne kanały RSS YouTube (`youtube.com/feeds/videos.xml?channel_id=…`).
Nie potrzeba klucza API ani płatnego planu. Zapisuje tylko: tytuł, datę, link, miniaturę, liczbę wyświetleń
i oczyszczony opis autora (bez linków reklamowych). Liczby cen z tytułu (np. „38K”) są wypisywane jako „Poziomy w tytule”.

**Czego nie robi:** nie ogląda filmów i nie streszcza ich treści. RSS nie daje transkrypcji, a pobieranie
napisów cudzych filmów przez API wymaga uprawnień właściciela kanału. Streszczenia w sekcji
„Analizy z materiałów projektu” powstają ręcznie.

Kanały (`data/channels.json`) sprawdzono 14.12.2026 w wyszukiwarce YouTube i po zgodności tytułów z materiałami projektu.
Uwagi: filmy Tradera21 wychodzą na kanale **Independent Trader**; Pifagor Trade nagrywa po rosyjsku;
dla Benjamina Cowena istnieją kanały-podróbki; kanał @strategy nie jest podlinkowany ze strategy.com (oznaczony `verified:false`).

Test lokalny: `python3 -m unittest discover -s scripts/tests` (4 testy: wykrycie nowego filmu, brak duplikatów, awaria kanału, poziomy cen).

## Uruchomienie krok po kroku (ok. 20 minut, 0 zł)
1. Załóż konto na https://github.com (jeśli nie masz).
2. Kliknij **New repository**, nazwa np. `btc-www`, ustaw **Public** (darmowe GitHub Pages wymaga repozytorium publicznego), **Create**.
3. Na stronie repozytorium: **uploading an existing file** → przeciągnij **całą zawartość** rozpakowanego folderu `btc-www`
   (razem z ukrytym folderem `.github`; na Macu pokażesz go skrótem Cmd+Shift+kropka) → **Commit changes**.
4. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
5. **Settings → Actions → General → Workflow permissions: Read and write permissions** → Save.
6. **Actions → Aktualizuj i publikuj → Run workflow**. Po 1–2 minutach strona działa pod adresem
   `https://TWOJA-NAZWA.github.io/btc-www/`. Sukces = zielony znaczek przy zadaniu i widoczna strona.
7. Na telefonie otwórz adres i dodaj do ekranu głównego (Android: menu ⋮ → Zainstaluj aplikację; iPhone: Udostępnij → Do ekranu początkowego).

Od tej chwili GitHub co 3 godziny sam pobiera nowe filmy i publikuje stronę.
GitHub wyłącza harmonogram w repozytorium bez aktywności przez 60 dni; zapis nowych filmów liczy się jako aktywność,
ale gdyby zadanie się zatrzymało, wystarczy kliknąć **Enable workflow** w zakładce Actions.

### Zapisy e-mail (opcjonalnie)
1. Załóż darmowe konto na https://formspree.io (plan darmowy: 50 zgłoszeń miesięcznie).
2. Utwórz formularz i skopiuj adres w rodzaju `https://formspree.io/f/abcdwxyz`.
3. W pliku `assets/config.js` wpisz go w `formEndpoint: "…"` i zapisz (na GitHubie: ikona ołówka → Commit).
4. Uzupełnij dane administratora w `privacy.html`.
Dopóki adres jest pusty, formularz uczciwie pokazuje „Zapisy ruszą wkrótce” i niczego nie wysyła.

### Własna domena (opcjonalnie)
Kup domenę (np. w OVH, home.pl, Cloudflare), w **Settings → Pages → Custom domain** wpisz ją i dodaj u rejestratora rekord CNAME wskazujący `TWOJA-NAZWA.github.io`.

## Aktualizacja z 14.12.2026 (wersja 2): co podmienić w repozytorium

Na GitHubie: repozytorium → **Add file → Upload files** → przeciągnij pliki z paczki `aktualizacja-v2.zip`
**z zachowaniem folderów** (przeciągnij całe foldery `assets`, `data`, `cloudflare-worker` razem z plikami w głównym folderze) → **Commit changes**.

| Plik | Co się zmieniło |
|---|---|
| `index.html` | nowa, prostsza struktura: Start, Eksperci, Rynek, Portfel, FAQ |
| `assets/app.js` | przewodnik, portfel, wybór ekspertów, podział zakupów, trafność prognoz, FAQ |
| `assets/style.css` | nowy wygląd kart, przewodnika i formularzy |
| `sw.js` | nowa wersja pamięci offline (telefony pobiorą nowe pliki) |
| `data/experts.json` | **nowy**: stanowiska ekspertów z datą i źródłem |
| `data/track_record.json` | **nowy**: 24 dawne prognozy i ich wynik |
| `cloudflare-worker/worker.js` | **nowy, opcjonalny**: pośrednik dla własnych youtuberów |

**Nie nadpisuj:** `assets/config.js`, jeśli wpisałeś w nim adres Formspree (dopisz tylko linię `feedProxy: "",`; bez niej strona też działa),
oraz `data/videos_auto.json`, bo ten plik co 3 godziny aktualizuje GitHub.

**Folder `.github`**: przeglądarka często pomija ukryte foldery przy przeciąganiu. Jeśli w repozytorium nie ma pliku
`.github/workflows/update-and-deploy.yml`, kliknij **Add file → Create new file**, w polu nazwy wpisz dokładnie
`.github/workflows/update-and-deploy.yml` (ukośniki same utworzą foldery), wklej zawartość pliku z paczki i **Commit changes**.
W tej aktualizacji ten plik się nie zmienił.

Sprawdzenie: po 1–2 minutach otwórz stronę. Przy pierwszej wizycie powinien pojawić się przewodnik „Witaj!”.
Jeśli telefon pokazuje starą wersję, zamknij stronę i otwórz ją ponownie (lub odśwież dwa razy).

### Własni youtuberzy: pośrednik Cloudflare (opcjonalnie, 0 zł, ok. 10 minut)
YouTube nie pozwala przeglądarce pobierać kanałów RSS z innych stron (brak nagłówków CORS), więc filmy dodanych
przez użytkownika kanałów muszą przejść przez mały pośrednik. Bez niego kanał się zapisze, ale filmy się nie wczytają.
1. Załóż darmowe konto na https://dash.cloudflare.com (plan Free).
2. **Workers & Pages → Create → Create Worker** → nazwa np. `sib-feed` → **Deploy**.
3. **Edit code** → usuń przykładowy kod, wklej całość `cloudflare-worker/worker.js` → **Deploy**.
4. Skopiuj adres workera (np. `https://sib-feed.twojanazwa.workers.dev`) i wpisz go w `assets/config.js` w `feedProxy: "…"`.
5. Test: otwórz `https://sib-feed.twojanazwa.workers.dev/feed?id=UCjF8qr5XHHWJF-L7BIUx0xA`. Sukces = tekst XML z filmami Tonie Kapitał.
Pośrednik obsługuje tylko pobranie kanału i zamianę @nazwy na identyfikator, przyjmuje zapytania tylko z Twojej strony i nic nie zapisuje.

### Dane użytkownika
Budżet, zakupy, wybrani eksperci i własne kanały zapisują się w `localStorage` przeglądarki. Strona nie ma serwera
ani kont, więc nie przechowuje danych osobowych. Minus: dane nie przechodzą między telefonem a komputerem (jest eksport w Portfelu).

### Aktualizacja stanowisk ekspertów
`data/experts.json`: po nowym filmie zmień `stance` (action: buy/wait/cautious/out/none, label, date, bottom, levels, entry, src).
`levels` to poziomy cen podane przez eksperta. Na ich podstawie strona proponuje podział zakupów na części.

## Aktualizacja danych on-chain i makro
Wskaźniki są w `data/*.json` w formacie `{"rows": [...], "input": [...]}`.
Po aktualizacji dashboardu (`btc-dashboard/gen.py`, `c18.py`) skopiuj nowe pliki JSON do `data/`
(bez `plan.json`) i wgraj je do repozytorium. Strona pokazuje datę i źródło każdego odczytu.

## Pliki
- `index.html`, `assets/style.css`, `assets/app.js` – strona (bez frameworków i zewnętrznych skryptów), czcionka Inter w `assets/fonts` (licencja OFL).
- `manifest.webmanifest`, `sw.js`, `icons/` – instalacja na telefonie i tryb offline.
- `scripts/fetch_videos.py` – pobieranie filmów; `.github/workflows/update-and-deploy.yml` – harmonogram i publikacja.
- `privacy.html` – szkic polityki prywatności (do uzupełnienia przed publicznym startem).

Strona ma charakter edukacyjny i nie jest poradą inwestycyjną.
