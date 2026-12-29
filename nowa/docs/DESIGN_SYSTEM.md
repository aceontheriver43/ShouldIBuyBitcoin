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

- Pisma: Manrope (nagłówki, liczby), Inter (tekst). Polskie litery w osobnych, małych plikach.
- Najwyżej dwa główne przyciski w sekcji. Reszta to linki.
- Kolor nigdy nie jest jedyną informacją: obok jest słowo, znak albo strzałka.
- „Ryzyko” ma pomarańcz, a „Atrakcyjność” niebieski. Czerwieni i zieleni nie używamy w wynikach, bo sugerowałyby „kup” i „sprzedaj”.
- Pola dotyku w menu i na dole ekranu: co najmniej 44 px.
- Blok czekający na dane rezerwuje swoją wysokość, żeby strona nie skakała.
- Animacje wyłączają się przy ustawieniu „ogranicz ruch”.
- Treść tylko dla zaawansowanych dostaje klasę `adv`. Widok podstawowy ma zostać zrozumiały bez niej.
- Bez poleceń „kup” i „sprzedaj”, bez gwarancji. Przy odczycie zawsze data i źródło.
