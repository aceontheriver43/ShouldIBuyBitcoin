# Audyt bezpieczeństwa i lista kwestii prawnych

Data: 16 grudnia 2026. Zakres: statyczny portal na GitHub Pages (`nowa/`), skrypty danych w GitHub Actions, backend ankiety i listy oczekujących w Google Apps Script, serwer powiadomień w `workers/alerts` (niewdrożony). Audyt wykonał Claude na podstawie kodu i testów. **To nie jest audyt prawnika ani zewnętrzny test penetracyjny.**

## Podsumowanie

| Obszar | Ocena | Najważniejsze |
|---|---|---|
| Sekrety w repozytorium | 🟢 | Brak kluczy i tokenów w kodzie i JS. ID arkusza listy oczekujących trzymane we właściwościach skryptu, nie w repo. |
| Dane użytkowników w przeglądarce | 🟢 | Plan, portfel i dziennik tylko w `localStorage`. Nie prosimy o klucze prywatne, frazy seed ani logowanie do giełd. |
| Endpoint Apps Script | 🟢 | Tylko zapis (POST). GET zwraca wersję, bez danych. Walidacja, limity, honeypot, deduplikacja, ochrona przed formułami. |
| XSS | 🟡 | Dane zewnętrzne (tytuły newsów, nazwy kanałów) przechodzą przez `esc()`. Dużo `innerHTML` (ok. 80 miejsc), więc każda zmiana wymaga przeglądu. Brak CSP (GitHub Pages nie ustawia nagłówków). |
| Łańcuch dostaw | 🟡 | Biblioteki front-endu są lokalnie w `assets/vendor` (bez CDN). Akcje GitHub przypięte do wersji głównej (`@v4`), nie do SHA. |
| Uprawnienia workflow | 🟡 | `contents: write` w workflow danych i gałęzi. Potrzebne do commitów z danymi, ale szersze niż minimum. |
| Prywatność | 🟢 | Bez IP, bez fingerprintingu, statystyki domyślnie wyłączone, UTM tylko przy wysłaniu formularza. |
| Hosting | 🟡 | GitHub Pages zabrania używania do sprzedaży i działalności komercyjnej jako głównego celu. Przed Premium trzeba przenieść hosting. |

## Szczegóły i zalecenia

### 1. Endpoint ankiety i listy oczekujących
Sprawdzone na żywo 16.12.2026:
- zapis → `saved`, powtórka → `already`/`duplicate`;
- zły e‑mail, e‑mail w postaci formuły `=HYPERLINK(…)`, brak zgody, zła wartość rozliczenia → odrzucone;
- honeypot → udawane `ok` bez zapisu.

Ryzyka resztkowe:
- **Spam z wielu adresów.** CacheService limituje po odcisku treści, nie po IP (IP celowo nie zbieramy). Botnet może zapełnić arkusz. Wtedy: zmienić adres wdrożenia albo dodać prosty token czasowy. Nie dodawałem CAPTCHA (zbędne śledzenie).
- **Wyciek adresu `/exec`.** Adres jest publiczny z założenia. Pozwala tylko zapisywać.
- **Dostęp do arkuszy.** Oba arkusze („SIB – ankieta BETA (prywatne)”, „SIB – lista oczekujących (prywatne)”) mają tylko właściciela. Nie udostępniać linkiem.

### 2. XSS i treści zewnętrzne
- Tytuły RSS i opisy kanałów są escapowane. Usunąłem pobieranie opisów kanałów z HTML YouTube (`about.json`).
- Zalecenie P1: dodać `<meta http-equiv="Content-Security-Policy">` z `default-src 'self'` i wyjątkami dla alternative.me, mempool.space, api.nbp.pl i Apps Script. Wymaga testu, bo część skryptów jest w liniach (`inline`).

### 3. GitHub Actions
- Zalecenie P1: przypiąć akcje do SHA commitów i ograniczyć `permissions` w `ci-branch.yml` do `contents: read`, jeśli zapis danych próbnych nie jest potrzebny.
- Dawny serwer powiadomień na Cloudflare usunięto 29.12.2026 bez wdrożenia. Zastąpiła go funkcja Supabase, której ten audyt nie obejmuje.
- Zalecenie: klucz BLS v2 (darmowy) trzymać w GitHub Secrets, nigdy w kodzie.

### 4. Kopie i odtwarzanie
- Kod i dane w Git, każda zmiana przez gałąź (`beta-p0`, `beta-p2`).
- Arkusze Google: włączyć historię wersji (jest domyślnie). Raz w miesiącu zrobić eksport do pliku na dysk właściciela.

### 5. Historia Git
Wcześniejsze commity zawierają dane Coin Metrics (CC BY‑NC) i Farside. Dziś nie są publikowane na stronie, ale są w historii repozytorium. Usunięcie z historii wymaga przepisania historii (force push) i zgody właściciela. Rekomendacja: zostawić, bo repozytorium nie służy jako źródło danych, ale mieć to na uwadze przy ewentualnym audycie licencyjnym.

## Lista kwestii prawnych (do konsultacji z prawnikiem)

Dokumenty w `nowa/prawne/` przygotował Claude. **Nie były sprawdzane przez prawnika.**

1. **Regulamin i polityka prywatności** – przegląd przed sprzedażą Premium (RODO, ustawa o świadczeniu usług drogą elektroniczną, prawa konsumenta).
2. **Prawo odstąpienia od umowy (14 dni)** dla treści cyfrowych i subskrypcji. Wymaga wyraźnej zgody na rozpoczęcie świadczenia przed upływem terminu.
3. **Charakter treści.** Portal nie jest doradztwem inwestycyjnym. Trzeba ocenić z prawnikiem, czy ocena 0–100 i „fazy rynku” nie podpadają pod rekomendacje w rozumieniu MAR lub przepisy KNF. Dziś w treściach jest zastrzeżenie „to nie jest porada”.
4. **Działalność gospodarcza** – forma (JDG, działalność nierejestrowana do limitu), VAT (zwolnienie podmiotowe do 200 tys. zł, ale usługi elektroniczne dla konsumentów z UE poza Polską rozlicza się w OSS), kasa fiskalna przy sprzedaży online osobom fizycznym. Szczegóły w `BUSINESS_MODEL.md`.
5. **Licencje danych** – Bitstamp (warunki API), Farside (brak zgody, wyłączone), YouTube (miniatury i RSS), S&P 500 (wyłączony). Szczegóły w `LICENSE_AUDIT.md`.
6. **Hosting** – GitHub Pages nie pozwala na serwis komercyjny jako główny cel. Przenieść przed płatnościami.
7. **Newsletter** – podwójne potwierdzenie (double opt‑in), osobna zgoda marketingowa, rejestr zgód, łatwe wypisanie. Nie łączyć z ankietą.
8. **Powierzenie danych** – Google (arkusze), w przyszłości dostawca e‑mail i płatności. Umowy powierzenia (DPA) w ustawieniach kont.
9. **Znaki towarowe** – nazwa „Should I Buy Bitcoin?” i domena: sprawdzić w bazie EUIPO/UPRP przed kampanią.
10. **Opinie ekspertów** – archiwum cytatów tylko z datą, linkiem i krótkim cytatem (prawo cytatu), bez ocen osób, które mogłyby naruszać dobra osobiste.
