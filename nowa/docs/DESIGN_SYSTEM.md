# System projektowy

Źródło prawdy: zmienne na początku `assets/sib-v2.css`. Klasy nowej wersji zaczynają się od `v-`, a reguły od `.v2`.

| Kolor | Wartość | Użycie |
|---|---|---|
| Tło, karta | `#090A0D`, `#13151A` | strona, bloki |
| Linie | `#262A33`, `#3A404C` | obramowania |
| Tekst, pomocniczy | `#FFFFFF`, `#A5ACB8`, `#959DAA` | kontrast co najmniej 4,78:1 |
| Marka | `#F7931A`, `#FFB057` | akcent i linki |
| Główny przycisk | `#FF7626` z ciemnym tekstem | kontrast 7,37:1 |
| Fazy | Hossa `#22C58B`, Dystrybucja `#F7931A`, Bessa `#EF5350`, Akumulacja `#4388FF`, Niejednoznaczna `#8C94A2` | zawsze razem z nazwą |

## Hierarchia tekstu

| Poziom | Wygląd |
|---|---|
| Tytuł strony i sekcji | pomarańczowy `#F7931A`, 25–42 px, sekcje dzieli linia |
| Tytuł bloku i wskaźnika | piaskowy `#FFCB8F`, 15–20 px, w kartach z kreską pod spodem |
| Wynik, faza, liczba | biały, duży. Faza na własnym tle z paskiem w kolorze fazy |
| Treść | `#D5D9E0`, opisy pomocnicze `#A5ACB8` |

Nagłówek i wynik nigdy nie mają tego samego koloru.

## Zasady

- Pisma: Manrope (nagłówki, liczby), Inter (tekst). Polskie litery w osobnych, małych plikach.
- Najwyżej dwa główne przyciski w sekcji. Reszta to linki.
- Kolor nigdy nie jest jedyną informacją: obok jest słowo, znak albo strzałka.
- „Ryzyko” ma pomarańcz, a „Atrakcyjność” niebieski. Czerwieni i zieleni nie używamy w wynikach, bo sugerowałyby „kup” i „sprzedaj”.
- Pola dotyku w menu i na dole ekranu: co najmniej 44 px.
- Blok czekający na dane rezerwuje swoją wysokość, żeby strona nie skakała.
- Animacje wyłączają się przy ustawieniu „ogranicz ruch”.
- Treść tylko dla zaawansowanych dostaje klasę `adv`. Widok podstawowy ma zostać zrozumiały bez niej.
- Treść tylko dla widoku podstawowego dostaje klasę `bas`. Strona z dwoma widokami ma w źródle `<!--widok:KLUCZ-->` i teksty `mb.KLUCZ.b` oraz `mb.KLUCZ.a`; bez tego znacznika przełącznik się na niej nie pokazuje. Różnica ma być widoczna na pierwszym ekranie.
- Bez poleceń „kup” i „sprzedaj”, bez gwarancji. Przy odczycie zawsze data i źródło.

## Część darmowa i Premium
- Darmowe: `--sun` (nagłówki, stopnie w pikselach) i `--sun-b` (przyciski, paski), od #FFC163 przez #FF962B do #F4641E. Premium: `--gold` tylko w `.sib-apppage`.
- Gradient mają nagłówki stron i sekcji, główny przycisk i wypełnienia pasków. Wyniki zostają białe, treść jasnoszara.
- Pulpit: jeden panel zamiast wielu kart, jedna największa rzecz (faza), najwyżej dwa przyciski obok siebie. Nowy element na pierwszym ekranie wymaga usunięcia innego.
- Nagłówek, treść i stopka mają tę samą lewą krawędź.

## Światło i ruch (`sib-glow.css`)
- Kolor światła to `--lt` (składowe RGB): pomarańcz w części darmowej, szampan w `.sib-apppage`. Nowa karta dostaje poświatę po dopisaniu jej klasy do listy w `sib-glow.css` i `sib-shell.js`.
- Świecący łuk jest tylko na pulpicie. Podstrony mają samą miękką poświatę przy tytule.
- Animacje wyłącza ustawienie „ogranicz ruch”. Tekst na pomarańczowym przycisku zostaje ciemny, bo biały ma za mały kontrast.
