# Serwer powiadomień Premium (0 zł)

Bez tego serwera alarmy też działają, ale tylko wtedy, gdy strona jest otwarta w którejś karcie przeglądarki (także w tle).
Serwer dodaje dwie rzeczy: **push po zamknięciu karty** i **e-maile**.

| Element | Usługa | Darmowy limit |
|---|---|---|
| Serwer + harmonogram co 2 min | Cloudflare Workers | 100 000 zapytań/dzień, 5 harmonogramów |
| Baza (poziomy, subskrypcje, e-maile) | Cloudflare D1 | 5 GB, miliony odczytów/dzień |
| Wysyłka e-maili | Brevo | 300 e-maili/dzień (serwer sam pilnuje limitu 250) |
| Wdrożenie | GitHub Actions | bez limitu w publicznym repozytorium |

## Jednorazowa konfiguracja (ok. 15 minut, potem wszystko działa samo)

1. **Cloudflare**: załóż darmowe konto na https://dash.cloudflare.com, wejdź raz w **Workers & Pages**.
   Wtedy powstanie Twoja subdomena `*.workers.dev`.
2. **Token**: Profil → **API Tokens → Create Token → „Edit Cloudflare Workers”** → dodaj uprawnienie
   **Account → D1 → Edit** → Create. Skopiuj token. Skopiuj też **Account ID** z prawej kolumny strony głównej panelu.
3. **Brevo** (tylko dla e-maili): załóż darmowe konto na https://www.brevo.com, w **Senders** dodaj i potwierdź adres nadawcy,
   w **SMTP & API → API Keys** utwórz klucz.
4. **GitHub**: repozytorium → **Settings → Secrets and variables → Actions → New repository secret**, dodaj:
   `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, a dla e-maili `BREVO_API_KEY` i `MAIL_FROM` (potwierdzony adres nadawcy).
5. **Actions → Serwer powiadomień → Run workflow**.

Automat sam: tworzy bazę, generuje klucze VAPID, wdraża serwer, zapisuje jego adres w `nowa/data/push_config.json`
i odświeża stronę. Sukces = zielony znaczek, a w panelu powiadomień na stronie Aplikacji pojawi się pole e-mail.

Uwaga: bez własnej domeny Brevo wysyła z adresem technicznym `@brevosend.com`, więc część maili może trafić do spamu.
Własna domena z rekordami DKIM/DMARC (ok. 50 zł/rok) rozwiązuje ten problem.

## Jak to działa
- Przeglądarka wysyła losowy identyfikator, skrót klucza, swoje poziomy DCA, subskrypcję push i opcjonalnie e-mail (`POST /api/sync`).
- Co 2 minuty serwer pobiera cenę (Kraken, zapasowo Bitstamp; PLN i EUR po kursie NBP) i porównuje ją z poziomami.
- Poziom osiągnięty → jedno powiadomienie push (zaszyfrowane, RFC 8291) i e-mail (jeśli adres jest potwierdzony).
  Ponownie dopiero, gdy cena najpierw wzrośnie o 3% ponad poziom.
- E-mail działa po kliknięciu linku potwierdzającego. Każdy mail ma link „wyłącz” i nagłówek List-Unsubscribe.
- Sprzątanie: niepotwierdzone adresy po 7 dniach, nieużywane wpisy po 400 dniach.

Testy: `node --test workers/alerts/test/webpush.test.mjs` (m.in. zgodność z wektorem testowym RFC 8291).
