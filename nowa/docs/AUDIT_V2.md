# Audyt i plan wersji 2.0 (Etap 0)

Stan na 29 grudnia 2026. Punkty odpowiadają sekcji 52 specyfikacji. Kopia poprzedniej wersji: gałąź `v1-przed-przebudowa` (commit 93cc733).

## 1. Diagnoza

Serwis ma solidną podstawę: jawną metodologię, sprawdzone licencje danych, automatyczną aktualizację i dobre narzędzia (portfel, plan DCA, PIT-38, symulator). Największym problemem była forma. Wszystko leżało na jednej bardzo długiej stronie, a odpowiedź na pytanie „gdzie jesteśmy?” ginęła wśród równorzędnych bloków.

| Pomiar (29.12.2026) | Stara strona główna | Nowy pulpit |
|---|---:|---:|
| Długość na telefonie 390 px | 30 879 px (ok. 37 ekranów) | 9 341 px (ok. 11) |
| Długość na komputerze 1440 px | 19 633 px | ok. 5 300 px |
| Waga pierwszego wczytania | 577 kB | 309 kB |
| Blokowanie procesora (wolny telefon) | ok. 1 600 ms | ok. 510 ms |
| Największy element (LCP) | 1,2 s, ale to sam nagłówek bez danych | 2,3 s, razem z wynikami |
| Skakanie treści (CLS) | 0,03 | 0,002 |
| Faza, cena i oba wyniki na pierwszym ekranie telefonu | nie | tak |

Pomiar: Chromium, ekran 390 px, łącze 1,6 Mb/s, opóźnienie 150 ms, procesor spowolniony 4 razy, mediana 3 prób, serwer lokalny, bez miniatur YouTube.

## 2. Najważniejsze problemy

| Problem | Skutek | Stan |
|---|---|---|
| Cała treść na jednej stronie, 298 przycisków i linków | nowy użytkownik nie wie, od czego zacząć | naprawione |
| Wyniki 0–100 pokazane w trzech miejscach, a nie na pierwszym ekranie | powtórzenia i brak hierarchii | naprawione |
| Okno powitalne zasłaniało dane przy pierwszej wizycie | słabe pierwsze wrażenie | naprawione |
| Inflacja CPI była ważna 45 dni, a publikowana jest z opóźnieniem | składnik znikał z „Ryzyka” przez większość miesiąca, wynik był zawyżony (95 zamiast 85) | naprawione, metodologia 1.2 |
| Faza na górze strony była odczytem z jednego dnia | nazwa mogła przeskakiwać z dnia na dzień | naprawione, zmiana po 14 dniach |
| Raport tygodniowy używał innej reguły Dystrybucji | dwa miejsca mogły podać różne fazy | naprawione |
| Teksty o aktualizacji „co 15 minut” i „co kilka minut” | nieprawda, serwer robi to mniej więcej co godzinę | naprawione |
| Polityka cookies obiecywała usunięcie wszystkich danych, a przycisk usuwał część | niezgodność z obietnicą | naprawione |
| Średni koszt Strategy wpisywany ręcznie (6.12.2026, ważny 30 dni) | po 5 stycznia „Ryzyko” straciłoby składnik (79% kompletności) | na gałęzi wpisane 75 340 USD z 27.12.2026, dalej ręcznie |
| Harmonogram GitHuba spóźnia się o kilka godzin | cena bywa opóźniona, strona to pokazuje | do rozwiązania przy zmianie hostingu |
| YouTube odrzuca część zapytań RSS (błąd 503 dla 26 z 36 kanałów w ostatnim odczycie) | filmy pojawiają się z opóźnieniem | znane, zostają ostatnie poprawne dane |
| Szczyt ceny z danych śróddziennych, wykres z zamknięć Bitstamp | drobne różnice (np. −67,7% i −66%) | opisane przy danych |
| Hosting GitHub Pages | nie nadaje się do sprzedaży subskrypcji | przed Etapem 5 |

## 3. Funkcje, które zachowujemy

Wyniki 0–100 i jawna metodologia, potwierdzone fazy, zegar cyklu, „Twój Bitcoin w 60 sekund”, nakładane cykle, warunki dołka i szczytu, „Dziś na tle dawnych dołków” z wartościami nad kropkami, „Kto trzyma bitcoiny?”, kalendarz makro, eksperci, aktualności z alertami bezpieczeństwa, Akademia, portfel z kursem NBP, plan DCA, plan wyjścia, PIT-38, symulator, raport tygodniowy, oprowadzanie PL/EN, ankieta i lista oczekujących, status danych.

## 4. Funkcje do przebudowy

| Funkcja | Co trzeba zmienić | Etap |
|---|---|---|
| Nawigacja, pulpit, wskaźniki, zegar | nowy układ | 1, zrobione |
| Portfel i ustawienia | zapis na koncie zamiast w jednej przeglądarce | 2 |
| Eksperci | notatki, znaczniki czasu, zapisane filmy | 3 |
| Alerty | działanie po zamknięciu strony, wymaga serwera | 4 |
| Premium | prawdziwy cennik, okres próbny, płatności | 5 |
| Kod `sib.js` (ok. 200 kB) | podział na moduły według podstron | przy każdym etapie |

## 5. Architektura docelowa

Szczegóły i porównanie w [ARCHITECTURE.md](ARCHITECTURE.md). W skrócie: publiczne strony zostają statyczne (szybkie, tanie, dobre dla SEO), hosting na Cloudflare, konta i dane użytkowników w Supabase (PostgreSQL w regionie UE), płatności w Stripe. Przepisywanie całości na React lub Next.js teraz nie daje korzyści wartej kosztu.

## 6. Plan migracji

1. Nowa wersja powstaje na gałęzi `v2-strona-glowna`. Publikacja dopiero po obejrzeniu przez właściciela.
2. Stare adresy z kotwicami (`#cykle`, `#portfel` i inne) kierują na nowe podstrony.
3. Klucze w pamięci przeglądarki zostają bez zmian, więc portfel i ustawienia obecnych użytkowników działają dalej.
4. Powrót do starej wersji: przywrócenie plików z gałęzi `v1-przed-przebudowa` jednym commitem.
5. W Etapie 2 dane lokalne trafią na konto tylko po wyraźnej zgodzie użytkownika, z podglądem i możliwością rezygnacji.

## 7. Kolejność

Etap 1 (ta gałąź), potem przeniesienie hostingu i domena, Etap 2, 3, 4, 5, 6, 7 i 8. Uzasadnienie w [ROADMAP.md](ROADMAP.md).

## 8. Ryzyka

| Ryzyko | Ocena | Jak ograniczamy |
|---|---|---|
| Wyniki 0–100 uznane za rekomendację inwestycyjną | wysokie | opis zamiast poleceń, zastrzeżenia, konsultacja prawna przed Premium |
| Mała próba (3–4 cykle) | wysokie | ograniczenia widoczne przy każdym wskaźniku |
| Licencja historii cen Bitstamp | średnie | zapytanie o zgodę, plan awaryjny w `LICENSE_AUDIT.md` |
| Zbyt mało użytkowników, żeby Premium się spinało | wysokie | najpierw ruch i konta, potem płatności (`BUSINESS_MODEL.md`) |
| Dane osobowe po wprowadzeniu kont | średnie | izolacja w bazie, minimum danych, eksport i usuwanie konta |
| Zależność od darmowych źródeł | średnie | ostatni poprawny odczyt z datą, próg 60% kompletności |
| Duży plik `sib.js` | średnie | silnik już wydzielony i przetestowany, dalszy podział etapami |

## 9. Potencjalne koszty zewnętrzne

Na Etap 1 koszt wynosi 0 zł. Niczego nie kupiono ani nie założono. Ceny odczytane 29.12.2026 z cenników dostawców.

| Usługa | Kiedy potrzebna | Darmowy próg | Płatnie |
|---|---|---|---|
| [Cloudflare](https://developers.cloudflare.com/workers/platform/pricing/) | przed Etapem 2 | 100 000 zapytań dziennie | od 5 USD/mies. |
| [Supabase](https://supabase.com/pricing) | Etap 2 | 500 MB bazy, 50 000 aktywnych użytkowników, usypia po tygodniu bez ruchu | od 25 USD/mies., z kopiami dziennymi |
| E-maile ([Resend](https://resend.com/pricing)) | Etap 2 | 3 000 miesięcznie, 100 dziennie | od 20 USD/mies. |
| [Stripe](https://stripe.com/pl/payments/pricing) | Etap 5 | bez abonamentu | karty EOG 1,5% + 1 zł, BLIK 1,6% + 1 zł, subskrypcje [+0,7%](https://stripe.com/pl/billing/pricing) |
| Domena | przed SEO | brak | do sprawdzenia u rejestratora |
| Prawnik, księgowość | przed Etapem 5 | brak | wycena indywidualna |

## 10. Zależności

- **Od właściciela:** zgoda na publikację, domena, konta Cloudflare i Supabase, konsultacja prawna przed sprzedażą.
- **Od dostawców:** alternative.me, Bitstamp, NBP, BLS, NY Fed, RSS YouTube, GitHub Actions, Google Apps Script.
- **Kolejność techniczna:** hosting i domena przed kontami, konta przed synchronizacją i alertami, konta i dokumenty prawne przed płatnościami.

## Dodatkowe możliwości

| Pomysł | Po co biznesowo | Technicznie |
|---|---|---|
| Osobne podstrony pod wyszukiwarkę | pierwszy tani kanał ruchu | podstrony już są, trzeba zdjąć `noindex` po decyzji |
| Powiadomienie o zmianie potwierdzonej fazy | rzadki, ważny powód powrotu | faza i data zmiany są już w `home.json` |
| Zapis „Ryzyka” codziennie | za kilka miesięcy własny test historyczny | działa od grudnia 2026 |
