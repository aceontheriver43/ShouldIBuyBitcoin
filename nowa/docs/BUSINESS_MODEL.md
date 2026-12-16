# Model biznesowy Premium

Stan na **16.12.2026**. To **symulacja z jawnymi założeniami, nie prognoza i nie gwarancja dochodu**. Kod: `nowa/scripts/model/business_model.py` (zmień założenia na górze pliku i uruchom ponownie). Podatki i ZUS – do potwierdzenia z księgowym przed startem.

## Cennik (planowany, płatności nie działają)

| Plan | Cena brutto | Uwagi |
|---|---|---|
| Darmowy | 0 zł | cała obecna strona zostaje darmowa |
| Premium miesięczny | **29,90 zł** | 12 × 29,90 = 358,80 zł rocznie |
| Premium roczny | **299 zł** | średnio 24,92 zł/mies.; oszczędność 59,80 zł (16,7%), komunikat „Oszczędzasz 17% w skali roku” |

Ceny są w jednym pliku: `nowa/assets/sib-pricing.js` (`window.SIB_PRICING`, `status: "planned"`). Elementy strony z atrybutem `data-price` wypełniają się same (PL/EN).

## Założenia modelu

- Ceny brutto z VAT 23% (konserwatywnie zakładamy czynnego podatnika VAT; zwolnienie podmiotowe do 240 000 zł przychodu rocznie może być możliwe – do sprawdzenia z księgowym, w tym zasady dla usług elektronicznych B2C).
- Płatności: Stripe PL – karty EOG 1,5% + 1 zł za transakcję, BLIK 1,6% + 1 zł; do tego Stripe Billing ok. 0,7% obrotu (wartość do potwierdzenia w cenniku Billing). W aplikacji mobilnej sprzedaż przez App Store / Google Play kosztuje 15–30% – model zakłada sprzedaż przez stronę.
- ZUS 2026 („duży ZUS”, bez chorobowego): 1 788,29 zł/mies. Składka zdrowotna: liniowy 4,9% dochodu (min. 432,54 zł), ryczałt 498,35 / 830,58 / 1 495,04 zł zależnie od przychodu. Ulga na start (6 mies. bez społecznych) i preferencyjny ZUS (420,87 zł) obniżyłyby koszty w pierwszych 2,5 roku – model ich nie uwzględnia.
- Podatek: liniowy 19% albo ryczałt 12% (stawka zależy od kodu PKD – do potwierdzenia).
- Scenariusze: optymistyczny (50% planów miesięcznych, zwroty 1%, koszty stałe 600 zł + 0,30 zł/klienta), bazowy (60%, 3%, 900 zł + 0,50 zł), ostrożny (75%, 5%, 1 400 zł + 0,80 zł). Koszty stałe: hosting komercyjny, domena, poczta transakcyjna, księgowość, ewentualna licencja danych (np. CoinGecko Basic ok. 121 zł/mies.).
- Udział właściciela: wspólnik i podział nie są ustalone. Wiersz „50%” to uproszczenie (połowa zysku jednoosobowej działalności); przy spółce każdy wspólnik płaci własny ZUS, więc potrzeba więcej klientów.

## Ilu klientów potrzeba na 10 000 zł „na rękę” miesięcznie

| Scenariusz | Udział właściciela 100% | Udział 50% |
|---|---:|---:|
| Scenariusz optymistyczny, podatek liniowy | 760 | 1 400 |
| Scenariusz bazowy, podatek liniowy | 790 | 1 430 |
| Scenariusz ostrożny, podatek liniowy | 820 | 1 480 |
| Scenariusz optymistyczny, podatek ryczałt 12% | 730 | 1 320 |
| Scenariusz bazowy, podatek ryczałt 12% | 760 | 1 370 |
| Scenariusz ostrożny, podatek ryczałt 12% | 800 | 1 420 |
Wniosek: przy tych cenach potrzeba **ok. 750–850 aktywnych płacących klientów** (jedna osoba, 100% zysku) albo **ok. 1 350–1 500** (podział 50/50). Scenariusze różnią się niewiele – o wyniku decyduje liczba klientów, nie drobne koszty.

## Szczegóły – scenariusz bazowy (miesięcznie, zł)

### Scenariusz bazowy, podatek liniowy

| Klienci | Wpływy brutto | VAT | Opłaty płatności | Zwroty | Koszty | ZUS społ. | Zdrowotna | PIT | Na rękę (100% udziału) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 100 | 2 791 | 522 | 125 | 68 | 950 | 1 788 | 433 | 0 | -1 095 |
| 250 | 6 977 | 1 305 | 312 | 170 | 1 025 | 1 788 | 433 | 452 | 1 493 |
| 500 | 13 953 | 2 609 | 624 | 340 | 1 150 | 1 788 | 433 | 1 414 | 5 595 |
| 750 | 20 930 | 3 914 | 935 | 510 | 1 275 | 1 788 | 613 | 2 376 | 9 518 |
| 1 000 | 27 907 | 5 218 | 1 247 | 681 | 1 400 | 1 788 | 861 | 3 339 | 13 372 |
| 1 500 | 41 860 | 7 827 | 1 871 | 1 021 | 1 650 | 1 788 | 1 357 | 5 263 | 21 081 |
| 2 000 | 55 813 | 10 437 | 2 495 | 1 361 | 1 900 | 1 788 | 1 854 | 7 188 | 28 791 |
| 5 000 | 139 533 | 26 092 | 6 236 | 3 403 | 3 400 | 1 788 | 4 832 | 18 737 | 75 045 |
| 10 000 | 279 067 | 52 183 | 12 473 | 6 807 | 5 900 | 1 788 | 9 796 | 37 984 | 152 136 |

Cel 10 000 zł na rękę przy udziale właściciela 100%: ok. 790 aktywnych płacących klientów.

Cel 10 000 zł na rękę przy udziale właściciela 50%: ok. 1 430 aktywnych płacących klientów.

### Scenariusz bazowy, podatek ryczałt 12%

| Klienci | Wpływy brutto | VAT | Opłaty płatności | Zwroty | Koszty | ZUS społ. | Zdrowotna | PIT | Na rękę (100% udziału) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 100 | 2 791 | 522 | 125 | 68 | 950 | 1 788 | 498 | 49 | -1 210 |
| 250 | 6 977 | 1 305 | 312 | 170 | 1 025 | 1 788 | 831 | 446 | 1 101 |
| 500 | 13 953 | 2 609 | 624 | 340 | 1 150 | 1 788 | 831 | 1 106 | 5 505 |
| 750 | 20 930 | 3 914 | 935 | 510 | 1 275 | 1 788 | 831 | 1 766 | 9 910 |
| 1 000 | 27 907 | 5 218 | 1 247 | 681 | 1 400 | 1 788 | 831 | 2 426 | 14 315 |
| 1 500 | 41 860 | 7 827 | 1 871 | 1 021 | 1 650 | 1 788 | 1 495 | 3 747 | 22 461 |
| 2 000 | 55 813 | 10 437 | 2 495 | 1 361 | 1 900 | 1 788 | 1 495 | 5 067 | 31 270 |
| 5 000 | 139 533 | 26 092 | 6 236 | 3 403 | 3 400 | 1 788 | 1 495 | 12 990 | 84 129 |
| 10 000 | 279 067 | 52 183 | 12 473 | 6 807 | 5 900 | 1 788 | 1 495 | 26 195 | 172 226 |

Cel 10 000 zł na rękę przy udziale właściciela 100%: ok. 760 aktywnych płacących klientów.

Cel 10 000 zł na rękę przy udziale właściciela 50%: ok. 1 370 aktywnych płacących klientów.

Pozostałe scenariusze: uruchom `python3 nowa/scripts/model/business_model.py`.

## Utrzymanie bazy klientów (churn) i koszt pozyskania (CAC)

Założenia bazowe: miesięczny churn planu miesięcznego 6%, odnowienie planu rocznego 60%. Dla 790 klientów to ok. **40 nowych klientów miesięcznie tylko po to, żeby liczba się nie zmniejszała**.

| CAC (koszt pozyskania 1 klienta) | Koszt utrzymania bazy 790 klientów / mies. |
|---:|---:|
| 0 zł (tylko ruch organiczny) | 0 zł |
| 30 zł | ok. 1 200 zł |
| 80 zł | ok. 3 200 zł |

Przy typowej konwersji darmowy → płatny 2–4% potrzeba **20 000–40 000 aktywnych użytkowników darmowej wersji**, żeby utrzymać ok. 800 płacących. To główne ryzyko modelu i powód, dla którego SEO, newsletter i partnerstwa są w P1.

## Mieszanka miesięczny / roczny

Plan roczny daje gotówkę z góry, mniej transakcji (niższe opłaty stałe 1 zł) i niższy churn. Przy 60/40 opłaty za płatności to ok. 4,5% wpływów; przy 75/25 – ok. 5%. Wyróżniamy plan roczny spokojnie („Korzystniejsza opcja”), bez liczników czasu i sztucznej presji.

## Promocja „pierwsze 100 osób” (analiza, NIE opublikowana)

Wariant: 299 zł standard, **199 zł za pierwszy rok** dla pierwszych 100 klientów, potem 299 zł.

- Koszt: maks. 100 × 100 zł = **10 000 zł brutto** (ok. 8 130 zł netto) mniej w pierwszym roku.
- Korzyści: szybsze pierwsze opinie, studium przypadków, sprawdzenie procesu płatności na małej grupie.
- Ryzyka: kotwica cenowa (część klientów nie odnowi po 299 zł), obowiązek informacji o najniższej cenie z 30 dni przy obniżkach (dyrektywa Omnibus – do potwierdzenia u prawnika, czy dotyczy ceny wprowadzającej), uczciwe liczenie „pierwszych 100” (bez fikcyjnych liczników).
- Rekomendacja: można rozważyć po starcie płatności, z jasnym regulaminem promocji i rzeczywistym licznikiem. **Nie publikujemy bez akceptacji właściciela. Testerom nie obiecujemy darmowego roku.**

## Zwroty i prawo konsumenta

Konsument ma 14 dni na odstąpienie od umowy zawartej na odległość. Przy treściach/usługach cyfrowych prawo to można wyłączyć tylko za wyraźną zgodą i potwierdzeniem – wymaga regulaminu sprawdzonego przez prawnika. Model zakłada 1–5% zwrotów.
