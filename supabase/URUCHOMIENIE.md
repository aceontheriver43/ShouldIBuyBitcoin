# Uruchomienie kont (0 zł)

Ekrany i reguły bazy są gotowe. Brakuje tylko Twojego darmowego konta Supabase i skrzynki, z której wychodzą listy. Haseł i kluczy tajnych nie wklejaj do czatu ani do repozytorium.

## 1. Skrzynka do wysyłki
Darmowy Supabase sam wysyła listy tylko do członków zespołu, dlatego potrzebna jest własna skrzynka.
1. Załóż osobne konto Gmail dla strony. Użytkownicy zobaczą ten adres jako nadawcę.
2. Włącz weryfikację dwuetapową i utwórz [hasło do aplikacji](https://myaccount.google.com/apppasswords).

## 2. Projekt Supabase
1. Załóż konto na [supabase.com](https://supabase.com) i projekt w planie **Free**, region w UE (np. Frankfurt).
2. **SQL Editor**: wklej cały plik `supabase/konta.sql` i kliknij **Run**.

## 3. Ustawienia w dziale Authentication
| Miejsce | Co wpisać |
|---|---|
| URL Configuration → Site URL | `https://aceontheriver43.github.io/ShouldIBuyBitcoin/nowa/` (z ukośnikiem na końcu) |
| Providers → Email | potwierdzanie adresu włączone, hasło co najmniej 10 znaków |
| SMTP Settings | host `smtp.gmail.com`, port `465`, użytkownik i nadawca: adres skrzynki, hasło: hasło do aplikacji, nazwa: Should I Buy Bitcoin? |
| Email Templates → Confirm signup | temat „Dokończ zakładanie konta”, treść z `supabase/szablony/confirm.html` |
| Email Templates → Magic Link | temat „Masz już konto”, treść z `supabase/szablony/magic-link.html` |
| Email Templates → Reset Password | temat „Ustaw nowe hasło”, treść z `supabase/szablony/reset.html` |

SMTP trzeba ustawić przed szablonami: bez niego nowe darmowe projekty nie mogą ich zmieniać.

## 4. Włączenie na stronie
W `nowa/src/site.json` wpisz w `accounts` adres projektu (`url`) i klucz **publishable** (`key`), potem `python3 nowa/scripts/build_pages.py`. Oba są jawne z założenia, danych pilnują reguły w bazie. Klucza `secret` ani `service_role` generator nie przyjmie. Puste pola wyłączają konta: nie ma wtedy ani podstrony, ani przycisku.

## 5. Powiadomienia push i e-mail
1. **SQL Editor**: uruchom `supabase/powiadomienia.sql` (po `konta.sql`). W innym projekcie zmień w ostatnim bloku adres funkcji.
2. Wdróż funkcję `alerts` z katalogu `supabase/functions/alerts` z wyłączonym `verify_jwt`. Uprawnienia sprawdza sama funkcja.
3. Klucze do podpisywania powiadomień tworzy pierwsze wywołanie funkcji z nagłówkiem `x-cron` (hasło jest w `private.push_config`). Dopóki ich nie ma, przycisk włączania jest nieaktywny.

4. E-mail: w panelu Supabase otwórz **Edge Functions → Secrets** i dodaj `SMTP_USER` (adres skrzynki) oraz `SMTP_PASS` (hasło do aplikacji Gmail). Inną skrzynkę ustawisz przez `SMTP_HOST` i `SMTP_PORT` (tylko port z szyfrowaniem od początku, np. 465). Bez sekretów działa samo push.
5. Sprawdzenie skrzynki bez wysyłania listu: wywołaj funkcję z `?mailcheck` i nagłówkiem `x-cron`.

## 6. Raport „Trafność ekspertów”
1. **SQL Editor**: uruchom `supabase/trafnosc.sql` (po `konta.sql`). Raport oddaje tylko funkcja `expert_report` i tylko kontu z aktywnym Premium.
2. Lista prognoz jest poza repozytorium, bo repozytorium jest publiczne. Raport tworzy `python3 nowa/scripts/build_track.py prognozy.json raport.json raport.sql`.
3. Uruchom w bazie po kolei `raport-1.sql`, `raport-2.sql` itd. Porcja jest zapisana, gdy `uszkodzone` jest puste. Ostatni plik składa raport: `zapisano` pokazuje jego datę. Strona zawsze bierze najnowszy raport, zmiana kodu nie jest potrzebna.

## Przed włączeniem publicznie
- Polityka prywatności i regulamin mówią dziś, że serwis nie ma kont. Trzeba dopisać konta, Supabase i Google jako dostawców oraz dane administratora (dziś są tam puste pola w nawiasach). Potem ustaw nową datę dokumentów w `TERMS` w `nowa/assets/sib-konto.js`.
- W Moim panelu, w bloku „Twoje dane” (`sib.js`), jest zdanie „Wszystko jest zapisane tylko w tej przeglądarce”. Po włączeniu kont trzeba dopisać, że wyjątkiem jest kopia zapisana na koncie.
- Załóż konto testowe na prawdziwym adresie i sprawdź list, logowanie, reset hasła i usunięcie konta.

## Ograniczenia za 0 zł
- Projekt bez ruchu przez tydzień jest usypiany. Supabase uprzedza mailem, dane zostają, a wznawia się go w panelu. Do tego czasu nikt się nie zaloguje i nie przychodzą powiadomienia, reszta strony działa.
- Brak automatycznych kopii zapasowych bazy.
- Po włączeniu własnego SMTP limit to 30 listów na godzinę (można go zmienić).
- Bez CAPTCHA ktoś złośliwy może wyczerpać limit listów. Supabase obsługuje darmowy Cloudflare Turnstile, na stronie trzeba by go dopisać.
- Sesja jest w pamięci przeglądarki, a nie w ciasteczku niedostępnym dla skryptów: tego drugiego nie da się zrobić bez własnej domeny.

## Przenosiny
To zwykły PostgreSQL. Listę kont, skróty haseł i kopie danych można wyeksportować. Rozmowę z serwerem w przeglądarce trzyma jeden obiekt `S` w `sib-konto.js`. Odłożony wariant WordPress jest na gałęzi `konta-wordpress` (nietestowany).
