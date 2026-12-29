# Stan realizacji

Aktualizacja: 29 grudnia 2026. Gałąź `v2-strona-glowna`, **nieopublikowana**. Zacznij czytanie projektu od tego pliku.

## Wdrożone na gałęzi
- 13 podstron z jednego szablonu, menu na telefon i komputer, dolny pasek, przekierowania starych adresów.
- Pulpit: potwierdzona faza, dwa wyniki, liczby dnia, wyjaśnienie oceny, zegar cyklu, skrót dnia, wskaźniki, warunki dołka i szczytu, porównanie cykli, filmy, wiadomości.
- Widok podstawowy i zaawansowany, zapamiętywany.
- Silnik w osobnym pliku, metodologia 1.2, historia faz w `home.json`.
- Oprowadzanie przez podstrony (15 kroków, PL i EN).
- Strony prawne, polskie litery w małych plikach, rezerwacja miejsca na dane.

## Przetestowane
Wyniki i polecenia w [TESTING.md](TESTING.md).

## Częściowe
- „Powiadom mnie o zmianie fazy”: informuje przy następnej wizycie, nie wysyła wiadomości.
- Alerty cenowe: działają tylko przy otwartej stronie.
- Mój panel: dane tylko w jednej przeglądarce.
- Metodologia i strony prawne: tylko po polsku (metodologia mówi o tym po angielsku).

## Oczekuje
Etapy 1a–8 z [ROADMAP.md](ROADMAP.md).

## Zależności zewnętrzne
Zgoda na publikację. Sekrety Cloudflare. Konto Supabase. Domena. Prawnik przed sprzedażą.

## Znane problemy
- Średni koszt Strategy (`data/site.json`) wpisujemy ręcznie co najmniej raz w miesiącu. Na gałęzi: 75 340 USD z 27.12.2026 (raport 8-K z 28.12). W `main` jest starsza wartość, ważna do 5 stycznia 2027.
- YouTube okresowo odrzuca RSS, wtedy zostają ostatnie filmy.
- Harmonogram GitHuba bywa spóźniony o kilka godzin.
- Zadanie miesięczne „Kto trzyma bitcoiny?” po publikacji ma zmieniać tylko `static.json`. Numeru `?v=` w `index.html` już nie ma.
- Nie sprawdzono na prawdziwym iPhonie.

## Najbliższe zadania
1. Podgląd i zgoda właściciela, połączenie z `main`, kontrola na żywo.
2. Automatyczny odczyt kosztu Strategy z raportów SEC, jeśli źródło na to pozwoli.
3. Etap 1a: Cloudflare i domena.
4. Etap 2: migracje SQL z [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) i logowanie.
