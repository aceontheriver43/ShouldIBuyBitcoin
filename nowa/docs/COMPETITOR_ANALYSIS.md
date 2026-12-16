# Analiza konkurencji – Should I Buy Bitcoin?

Data weryfikacji: **16.12.2026**. Autor: Claude (na zlecenie właściciela projektu).

## Jak badano (i czego NIE zrobiono)
- Strony główne i cenniki odczytano automatycznie jako tekst (WebFetch). Strony renderowane w JavaScript (BitcoinCycles, Kryptopity) otwarto w przeglądarce i odczytano tekst.
- **Nie zakładano kont, nie logowano się i nie płacono.** Funkcje płatne opisuję wyłącznie na podstawie stron marketingowych (oznaczenie **M**). Funkcje, które dało się zobaczyć bez logowania na stronie, oznaczam **T** (widoczne/testowane publicznie).
- Część stron pokazuje dane po załadowaniu skryptów; gdy w odczycie było „Loading…”, piszę to wprost.
- Ceny mogą się różnić od widocznych po zalogowaniu, w innym kraju lub w promocji.
- Nie kopiowano kodu, treści, grafik ani zastrzeżonych metodologii. Wnioski dotyczą sposobu rozwiązania problemu.

## Wnioski w skrócie
1. **Najbliższa konkurencja to darmowe „pulpity cyklu”**: Cyclometer (22 wskaźniki, formuły, bez paywalla), Bitcoin Risk Observatory (wynik 0–100, DCA, „fails closed” przy starych danych, Pro jeszcze bez płatności), BTC Signal (13 wskaźników, metoda i ograniczenia jawne), BitcoinCycles (etap cyklu „Bull Early”, badania, API). Wszystkie są **po angielsku** i dla zaawansowanych lub średnio zaawansowanych.
2. **Płatne produkty premium** (Into The Cryptoverse 49–109 USD/mies., Look Into Bitcoin 29–99 USD/mies., Counterflow 250–1990 USD/rok) sprzedają: alerty, „strategie”, gotowe wskaźniki, społeczność, AI. Kierują się do traderów i aktywnych inwestorów.
3. **Polski rynek** to portale newsowe z reklamami i linkami afiliacyjnymi (Bitcoin.pl, BitHub, Cryps, Comparic, Independent Trader) oraz narzędzia podatkowe (Rozlicz Kryptowaluty, Kryptopity) i portfelowe (Portfeo). **Nie znalazłem polskiego, niezależnego „kompasu cyklu” dla początkujących** z jawną metodologią, bez reklam i afiliacji – to jest nasza nisza.
4. Najlepsze praktyki do zaadaptowania (bez kopiowania): jawne formuły i wersja metodologii (Cyclometer, BTC Signal), „nie licz, gdy dane są stare” (Bitcoin Risk Observatory), etap cyklu z datą „od kiedy” i „następny do obserwacji” (BitcoinCycles), budowniczy planu DCA z regułami sprzedaży (Risk Observatory, ITC – drabinka wyjścia), dzienny krótki komentarz (ITC „Daily Dose”, Glassnode „Vector”), mapa nastrojów analityków (CryptoQuant „Analyst Consensus”).
5. Funkcje, których **nie** warto kopiować dla naszej grupy: terminale z dźwignią (CoinGlass, Counterflow), SQL i API (CryptoQuant, Glassnode), sygnały tradingowe AI, setki wykresów.

## Macierz porównawcza

Legenda: Trudność/Wartość/Monetyzacja: N – niska, Ś – średnia, W – wysoka. Priorytet dotyczy **pomysłu do zaadaptowania** u nas (P0 przed testami, P1 po starcie testów, P2 przyszłość, – nie wdrażać). „Bez kosztów” = czy możemy to zrobić darmowo i legalnie.

| Platforma | Adres | Grupa docelowa | Główna przewaga | Najlepsze rozwiązania | Największe słabości | Darmowe | Płatne / cena | Czego brakuje u nas | Bez kosztów? | Trudność | Wartość | Monetyzacja | Priorytet | Weryfikacja |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Cyclometer | cyclometer.io | detaliczni, edukacja (EN) | 22 wskaźniki na 1 stronie, wszystko za darmo | formuły przy wskaźnikach, „odczyt z dnia X”, cache 12 h, uczciwe „no indicator predicted a top” | gęsto, żargon, brak planu i portfela, tylko EN | wszystko | brak (napiwki) | odczyt „z dnia” przy każdym wskaźniku (mamy daty – OK), Mayer Multiple, Hash Ribbons | tak (Coin Metrics NC!) | N | Ś | N | P1 (Mayer) | T, 16.12.2026 – część kafli „loading” |
| Bitbo | bitbo.io, charts.bitbo.io/pl | szeroko, PL wersja wykresów | dużo danych: ETF, skarbce, MSTR, 70+ wykresów, wersja PL | szybki przegląd liczb, przelicznik walut, kalkulatory | brak wyjaśnień dla początkujących, reklamy Trezor, część wartości 0 USD w odczycie | wykresy, alerty po rejestracji | nieujawnione na stronie | kalkulatory (DCA, sats) jako podstrony SEO | tak | N | Ś | N | P1 | T (tekst), 16.12.2026 |
| BitcoinCycles | bitcoincycles.com | indywidualni, badacze, instytucje | „etap cyklu” z datą (Bull Early od 19.08.2026), raporty tygodniowe, API | etap + „następny do obserwacji” + liczba wskaźników walidujących, monitor zmian | etykieta „Bull Early” przy F&G 6 i −65% od ATH pokazuje, jak model może przeczyć intuicji – ryzyko dezorientacji początkujących | rynki, wykresy, sygnały, newsletter | API/instytucje (cena nieujawniona) | „od kiedy trwa faza” i „co by zmieniło ocenę” w zegarze | tak | N | W | Ś | P1 | T (przeglądarka), 16.12.2026 |
| Look Into Bitcoin (dawniej Bitcoin Magazine Pro) | lookintobitcoin.com (bitcoinmagazinepro.com przekierowuje) | inwestorzy średnio-zaawansowani | 200+ wykresów, alerty na wykresach, „Top Strategies” | darmowe wykresy jako lejek do płatnych alertów; AI Analyst | wyniki strategii hipotetyczne; ceny niejasne (29 vs 35 USD); dużo marketingu | wybrane wykresy, research | Advanced 29 USD/mies. (rocznie), Pro 99 USD/mies. (rocznie) – M | alerty wskaźników (P2), wybrane wykresy z wyjaśnieniem | częściowo | Ś | Ś | W | P2 | M, 16.12.2026 – zmiana nazwy |
| Bitcoin Risk Observatory | bitcoinobservatory.com | uczący się, DCA, długoterminowi | wynik 0–100 „gdzie jesteśmy na tle historii”, budowniczy DCA | „fails closed” przy starych danych, jawne wagi V1/V2, „Measurement, not advice” | dane się nie załadowały w odczycie; Pro bez cennika | prawie wszystko | Pro planowane („payments not available yet”) | historia wyniku i porównanie strategii DCA | tak | Ś | W | Ś | **P0 (historia wyniku – zrobione)**, P1 (DCA) | T/M, 16.12.2026 |
| BTC Signal | btcsignal.io | inwestorzy/analitycy (EN) | 13 wskaźników → jedna ocena „Deep value…Extended” | jawne: „wagi ustalone ręcznie, to mapowanie redakcyjne” | brak personalizacji; odczyt na żywo się nie załadował | wszystko widoczne | brak cennika | uczciwy opis pochodzenia wag | tak | N | Ś | N | **P0 (opis wag w metodologii)** | T, 16.12.2026 |
| Into The Cryptoverse | intothecryptoverse.com | detaliczni traderzy i inwestorzy | „Price Risk” 0–1 dla wielu aktywów, Daily Dose, wideo | drabinka wyjścia (sprzedaż % przy progach ryzyka), dzienny komentarz | drogi, zastrzeżona metoda, przekreślone „regular price” bez daty | Lite: newsletter, 5 wykresów, 1 narzędzie | Standard 49 USD/mies. (449 USD/rok), Pro 109 USD/mies. (1099 USD/rok) – M | plan wyjścia użytkownika (mamy demo w Aplikacji), dzienny skrót | tak (bez metody ITC) | Ś | W | W | P1 | M, 16.12.2026 |
| CryptoQuant | cryptoquant.com | traderzy, instytucje | przepływy giełd, wieloryby, alerty, Analyst Consensus | „konsensus analityków” jako indeks nastrojów | dla profesjonalistów; on-chain dopiero w planie Professional | Basic: 30 dni historii, dane dzienne | od Advanced (cennik osobno) – M | mapa stanowisk ekspertów (ręczna, ze źródłem) | tak, ręcznie | Ś | Ś | Ś | P1 | M, 16.12.2026 |
| Glassnode | glassnode.com | instytucje | 1700+ metryk, Studio, Vector Risk On/Off | dzienna jednoznaczna etykieta reżimu + raporty | brak oferty dla początkujących; ceny ukryte | newsletter z badaniami | Studio/Vector – cena nieujawniona | – | nie (dane płatne) | W | N | – | – | M, 16.12.2026 |
| CoinGlass | coinglass.com | traderzy pochodnych | funding, OI, likwidacje, ETF | tabela przepływów ETF | żargon, brak edukacji | większość danych | „pro” – cena nieujawniona | – (dźwignia nie jest dla naszej grupy) | – | – | N | – | – | T (tabele puste w odczycie) |
| TradingView | tradingview.com | wszyscy inwestujący | najlepsze wykresy | – | złożoność dla początkujących | Basic: 1 wykres na kartę, reklamy | Essential 12,95 / Plus 29,95 / Premium 59,95 / Ultimate 199,95 USD/mies. (rocznie) – M | – | – | – | N | – | – | M, 16.12.2026 |
| CoinMarketCap | coinmarketcap.com | wszyscy | ranking, F&G, Altcoin Season, Academy | słownik i Academy | reklamy, altcoiny, „AI alerts” | prawie wszystko | API/CMC Max – M | słownik pojęć dostępny w miejscu (mamy) | – | – | N | – | – | T, 16.12.2026 |
| CoinGecko | coingecko.com | wszyscy | ranking, portfel, Learn | śledzenie portfela po adresie bez podpisu | reklamy, ogrom altcoinów | portfel, Learn | Premium (bez ceny na stronie), API – M | – | – | – | N | – | – | T, 16.12.2026 |
| Alternative.me F&G | alternative.me/crypto/fear-and-greed-index | wszyscy | standard indeksu strachu | API bez klucza, historia | ankiety w indeksie wstrzymane | wszystko | – | **wymóg podpisu źródła obok danych** (mamy) | tak | N | W | – | P0 (podpis – OK) | T, 15.12.2026 |
| Checkonchain | checkonchain.com | inwestorzy/profesjonaliści | analizy on-chain, newsletter | „personal trainer” – edukacyjny ton | brak cen, wykresy na osobnej stronie | wykresy | Pro – bez ceny | – | – | – | N | – | – | M, 16.12.2026 |
| Bitcoin Counterflow | bitcoincounterflow.com | aktywni traderzy | heatmapa likwidacji, sygnały | – | sygnały AI z deklaracją „80% win rate” (niezweryfikowane), brak zwrotów | Pleb z reklamami | Maxi 250 / Nakamoto Pro 550 / Pro Desk 1990 USD rocznie – M | – | – | – | N | – | – | M, 16.12.2026 |
| CoinStats | coinstats.app | posiadacze wielu aktywów | 300+ giełd i portfeli, AI, DeFi | synchronizacja przez API/adres | brak info o podatkach i cenach na stronie | nieujawnione | Pricing – M | import CSV z giełd (mamy w Aplikacji – demo) | tak (CSV) | Ś | Ś | Ś | P1 | M, 16.12.2026 |
| Delta (eToro) | delta.app | inwestorzy multi-aktywa | 200+ połączeń, kalendarz finansowy | kalendarz wydarzeń w portfelu | PRO cena nieujawniona | ograniczona liczba połączeń | PRO – M | kalendarz (zrobione w P0) | tak | N | Ś | Ś | **P0 (kalendarz – zrobione)** | M, 16.12.2026 |
| Portfeo | portfeo.pl | polscy inwestorzy (Independent Trader) | portfel PLN, historia wartości | historia wartości portfela | płatny od 14 zł/mies., brak opisu PIT-38/krypto | demo, darmowe konto | Basic 14–17, Standard 33–40, Premium 37–44 zł/mies. – M | historia wartości portfela, benchmark | tak (lokalnie) | Ś | Ś | Ś | P1 | M, 16.12.2026 |
| Koinly | koinly.io | rozliczający podatki krypto | 800+ integracji, raporty | podgląd podatku za darmo, płatny raport | brak wzmianki o Polsce/PIT-38 na stronie | podgląd | płatne raporty – cena nieujawniona | PIT-38 (P2) | częściowo | W | Ś | W | P2 | M, 16.12.2026 |
| CryptoPanic | cryptopanic.com | traderzy, newsy | agregacja z tagami monet | tagi monet przy newsach | w odczycie brak opisu filtrów i cen | czytanie | Pro/API – nieujawnione | mamy własną agregację RSS z kategoriami | – | – | Ś | – | – | M (ograniczony odczyt) |
| CoinDesk / Cointelegraph / Bitcoin Magazine | coindesk.com, cointelegraph.com, bitcoinmagazine.com | wszyscy | newsroomy | – | – | RSS | – | już agregujemy ich RSS (tytuł + link, bez treści) | tak | – | Ś | – | – | źródła w `data/news_sources.json` |
| Bitcoin.pl | bitcoin.pl | PL początkujący | dużo poradników PL, F&G widget | „Bitcoin od podstaw” FAQ | AdSense, afiliacje (Satsback, Bitpanda, giełdy) | wszystko | reklamy/afiliacja | – (FAQ mamy) | – | – | Ś | – | – | T, 16.12.2026 |
| BitHub | bithub.pl | PL newsy finansowe | szeroki zakres, ujawnienia konfliktów interesów | strona „konflikt interesów i ujawnienia” | reklamy, sponsorowane | wszystko | reklamy | **strona „Niezależność i ujawnienia”** | tak | N | Ś | – | P1 | T, 16.12.2026 |
| Cryps | cryps.pl | PL krypto | kalkulator podatku PIT-38, ostrzeżenia o oszustwach | sekcja „Ostrzeżenia”, słownik | afiliacje, „polecana giełda” | wszystko | reklamy/afiliacja | prosty kalkulator podatku (P2) | tak | Ś | Ś | Ś | P2 | T, 16.12.2026 |
| Independent Trader | independenttrader.pl | PL inwestorzy | długie analizy, Trader21 | tygodniowe podsumowania | wiele banerów brokerów | artykuły, newsletter | produkty partnerskie | – | – | – | N | – | – | T, 15.12.2026 |
| Comparic | comparic.pl | PL inwestorzy/forex | newsy, rankingi | – | afiliacje brokerów | artykuły | Premium – M | – | – | – | N | – | – | T, 16.12.2026 |
| Rozlicz Kryptowaluty | rozliczkryptowaluty.pl | PL podatnicy | import z giełd, raport | szablon CSV dla transakcji spoza giełd | ceny na osobnej stronie | darmowy test | plany wg liczby transakcji – M | szablon CSV (mamy import/eksport) | tak | N | Ś | Ś | P2 | M, 16.12.2026 |
| Kryptopity | kryptopity.pl | PL podatnicy | współpraca z kancelarią, szybkie rozliczenie | jasne FAQ o ograniczeniach (P2P, Coinbase fee) | wymaga klucza API giełdy | – | nieujawnione | uczciwa lista ograniczeń (mamy w PIT-demo?) | – | – | Ś | – | P2 | T (przeglądarka), 16.12.2026 |
| Newhedge (dodatkowo) | newhedge.io | zaawansowani | 300+ wykresów, alerty, MCP | darmowe konto z alertami | brak trybu dla początkujących | konto, alerty | Pricing – M | – | – | – | N | – | – | M, 16.12.2026 |
| Glassnode Market Compass (dodatkowo) | research.glassnode.com/market-compass | zaawansowani | podsumowanie reżimu rynku | – | – | – | – | – | – | – | – | – | – | tylko wynik wyszukiwania |
| Clark Moody Dashboard (dodatkowo) | bitcoin.clarkmoody.com/dashboard | zaawansowani | „cała gospodarka BTC na 1 ekranie” | – | treść w JS, nie odczytano | darmowe (donacje) | – | – | – | – | – | – | – | nie odczytano treści |

## Ocena Should I Buy Bitcoin? na tle konkurencji
- **Robimy lepiej:** po polsku i po angielsku; bez reklam i afiliacji; dwie niezależne skale (wycena i ryzyko) zamiast jednej „magicznej liczby”; każdy odczyt ma datę i źródło; stare dane nie są liczone; porównanie cykli na prawdziwych danych dziennych; lokalny portfel bez konta; katalog polskich ekspertów; aktualności z kategorią „bezpieczeństwo” (CERT, KNF, Bitcoin Core).
- **Konkurencja robi lepiej:** szersza i dłuższa historia wskaźników (Cyclometer, BTC Signal), interaktywne narzędzia DCA z backtestem (Risk Observatory), prostsza nawigacja na jednej osi „co dziś” (BitcoinCycles), dopracowane alerty (Look Into Bitcoin), raporty tygodniowe z autorem (Checkonchain, ITC).
- **Czego brakuje (P1):** budowniczy planu DCA z historycznym backtestem, Mayer Multiple i Pi Cycle jako wskaźniki edukacyjne (nie do wyniku), strona metodologii pod osobnym adresem, kalkulatory jako podstrony SEO, „od kiedy trwa faza” w zegarze, strona „Niezależność i ujawnienia”.
- **Zbędne / do uproszczenia:** w sekcji Makro i „Dołek czy szczyt” jest dużo tabel ręcznych; część z nich powiela informacje z wyników 0–100 – przy testach warto sprawdzić, czy użytkownicy je rozumieją (pytanie 3 ankiety).

## Ryzyka licencyjne wykryte przy analizie
> **Aktualizacja 16.12.2026:** dane Coin Metrics zostały wyłączone (metodologia 1.1), Puell liczymy sami. Pełny audyt w `LICENSE_AUDIT.md`.

- **Coin Metrics Community API jest na licencji CC BY-NC 4.0 (niekomercyjnej).** Ten sam zapis podaje Cyclometer. Dziś (bez opłat) to w porządku, ale **przed uruchomieniem płatnego Premium** trzeba: (a) kupić licencję komercyjną, (b) zastąpić źródło (np. liczyć MVRV/Realized Price z własnego węzła – koszt serwera), albo (c) pokazywać dane Coin Metrics wyłącznie w darmowej części i nie używać ich w funkcjach płatnych (do konsultacji prawnej). Szczegóły: [DATA_SOURCES.md](DATA_SOURCES.md).
- **alternative.me F&G**: użycie komercyjne dozwolone przy podpisie źródła obok danych – podpis jest w brief i w kafelkach.

## Analiza biznesowa konkurencji (dodane 16.12.2026)

Zasada: piszę tylko to, co widać na publicznych stronach. **Ruchu, przychodów, liczby klientów i kosztu pozyskania klienta (CAC) konkurencji nie znam.** Nie mam dostępu do narzędzi typu Similarweb czy Ahrefs, a szacunki z darmowych wersji byłyby zgadywaniem. Takie pola oznaczam „nieznane”.

| Serwis | Model przychodu (widoczny) | Cena wejścia | Pozyskanie (widoczne kanały) | Ruch / SEO / opinie |
|---|---|---|---|---|
| Into The Cryptoverse | subskrypcja | 49 USD/mies. | YouTube (kanał autora), newsletter | nieznane |
| Look Into Bitcoin | freemium → subskrypcja | 29 USD/mies. | darmowe wykresy jako lejek, alerty | nieznane |
| Bitcoin Counterflow | subskrypcja roczna | 250 USD/rok | X/Twitter, sygnały | nieznane |
| Portfeo (PL) | subskrypcja | 14 zł/mies. | społeczność Independent Trader | nieznane |
| Cyclometer, BTC Signal, Risk Observatory | darmowe (napiwki / plan Pro bez ceny) | 0 | treści, polecenia | nieznane |
| Bitcoin.pl, Cryps, Comparic (PL) | reklamy i afiliacje giełd | 0 dla czytelnika | SEO na poradniki | nieznane |
| Rozlicz Kryptowaluty, Kryptopity (PL) | jednorazowa opłata za rozliczenie | wg liczby transakcji | sezon PIT, SEO | nieznane |

### Wnioski
1. **Cena 29,90 zł/mies.** jest poniżej globalnych narzędzi premium (29–109 USD) i powyżej Portfeo (14 zł). Pasuje do produktu „dla posiadacza BTC po polsku”, jeśli Premium da coś, czego nie ma za darmo (alerty, historia, plan).
2. **Luka rynkowa:** nie znalazłem polskiego, niezależnego narzędzia „gdzie jesteśmy w cyklu” bez reklam i afiliacji. Polskie serwisy zarabiają na poleceniach giełd, co osłabia ich wiarygodność przy ocenie „kupić czy nie”.
3. **Kanały, które działają u innych:** YouTube autora (ITC), darmowe wykresy jako lejek (Look Into Bitcoin), społeczność (Portfeo). Dla nas najtańsze: współpraca z polskimi twórcami YouTube z katalogu, grupy na Facebooku, SEO na podstrony edukacyjne.
4. **Ryzyka:** darmowi konkurenci z jawną metodologią obniżają skłonność do płacenia za samą ocenę. Premium musi sprzedawać wygodę (alerty, plan, historia), nie dostęp do liczby.
5. **Co sprawdzić w becie:** pytanie o cenę i rozliczenie w ankiecie oraz liczbę zapisów na listę oczekujących według źródła UTM. To jedyne twarde dane o popycie, jakie możemy mieć bez wydawania pieniędzy.
