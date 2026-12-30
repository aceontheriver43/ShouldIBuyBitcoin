# Stan realizacji

Aktualizacja: 29 grudnia 2026. Etap 1 opublikowany 29 grudnia 2026 za zgodą właściciela. Zacznij czytanie projektu od tego pliku.

## Wdrożone
- 13 podstron z jednego szablonu, menu na telefon i komputer, dolny pasek, przekierowania starych adresów.
- Odświeżony wygląd całej strony, `sib-glow.css` (2.15.0-beta).
- Nowy układ pulpitu i pomarańczowa identyfikacja części darmowej (2.11.0-beta).
- Pulpit: potwierdzona faza, dwa wyniki, liczby dnia, wyjaśnienie oceny, zegar cyklu, skrót dnia, wskaźniki, warunki dołka i szczytu, porównanie cykli, filmy, wiadomości.
- Widok podstawowy i zaawansowany, zapamiętywany, z wyraźną różnicą na 10 stronach (2.9.0-beta).
- Silnik w osobnym pliku, metodologia 1.2, historia faz w `home.json`.
- Poranna prasówka (2.5.0-beta): wydanie raz dziennie z danych strony, bez AI. Testy w `tests/press.test.mjs`.
- Notatki do filmów, znaczniki czasu, zapisane filmy, historia i przypomnienia na stronie (Etap 3, tylko w przeglądarce). Opublikowane 29.12.2026, czeka na sprawdzenie z prawdziwym odtwarzaczem YouTube. Brakuje: foldery, prognozy, synchronizacja z kontem.
- Oprowadzanie przez podstrony (15 kroków, PL i EN).
- Strony prawne, polskie litery w małych plikach, rezerwacja miejsca na dane.

## Przetestowane
Wyniki i polecenia w [TESTING.md](TESTING.md).

## Częściowe
- „Powiadom mnie o zmianie fazy”: informuje przy następnej wizycie, nie wysyła wiadomości.
- Alerty cenowe: działają tylko przy otwartej stronie.
- Mój panel: dane w jednej przeglądarce, kopia na koncie tylko po kliknięciu.
- Metodologia i strony prawne: tylko po polsku (metodologia mówi o tym po angielsku).

## Konta (włączone 29.12.2026)
- rejestracja linkiem, logowanie, reset i zmiana hasła, lista urządzeń, kopia portfela na życzenie, eksport, usunięcie konta. Konfiguracja: [URUCHOMIENIE.md](../../supabase/URUCHOMIENIE.md). Logowanie przez Google bez sekretu i bez skryptów Google. Brakuje MFA, onboardingu i automatycznej synchronizacji.

## Oczekuje
Etapy 1a–8 z [ROADMAP.md](ROADMAP.md).

## Zależności zewnętrzne
Sekrety Cloudflare. Dane administratora w polityce prywatności. Domena. Prawnik przed sprzedażą.

## Znane problemy
- Średni koszt Strategy (`data/site.json`) wpisujemy ręcznie co najmniej raz w miesiącu. Teraz: 75 340 USD z 27.12.2026 (raport 8-K z 28.12).
- YouTube okresowo odrzuca RSS, wtedy zostają ostatnie filmy.
- Harmonogram GitHuba bywa spóźniony o kilka godzin.
- Zadanie miesięczne „Kto trzyma bitcoiny?” ma zmieniać tylko `static.json`. Numeru `?v=` w `index.html` już nie ma.
- Nie sprawdzono na prawdziwym iPhonie.

## Najbliższe zadania
1. Obserwacja strony po publikacji.
2. Automatyczny odczyt kosztu Strategy z raportów SEC, jeśli źródło na to pozwoli.
3. Etap 1a: Cloudflare i domena.
4. Etap 2: migracje SQL z [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) i logowanie.
