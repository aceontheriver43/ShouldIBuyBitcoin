# Architektura

## Dziś (Etap 1)

```
źródła danych → GitHub Actions (co godzinę) → nowa/data/*.json → GitHub Pages → przeglądarka
nowa/src/*.html + site.json + i18n.json → build_pages.py → 13 gotowych stron
```

| Warstwa | Pliki |
|---|---|
| Szablony | `nowa/src/shell.html` (rama), `subnav.html`, `pages/*.html`, `i18n.json` (teksty PL i EN), `site.json` (lista stron i skryptów) |
| Generator | `nowa/scripts/build_pages.py`. Wersje plików w adresach to skróty z treści, więc nie trzeba ich podbijać ręcznie. `--check` pilnuje zgodności w CI |
| Reguły | `assets/sib-engine.js`: jedyne miejsce z wagami, progami i fazami. Bez dostępu do strony, działa też w Node |
| Widoki | `sib-view.js` (pulpit, zegar, wskaźniki), `sib.js` (wykresy, eksperci, wiadomości, panel), `sib-brief.js`, `sib-app.js` (Premium), `sib-shell.js` (menu, widok, język) |
| Dane pulpitu | `scripts/build_home.mjs` liczy historię potwierdzonych faz tym samym silnikiem i zapisuje `data/home.json` |
| Poranna prasówka | `scripts/build_press.mjs` składa raz dziennie wydanie z gotowych danych i zapisuje `data/press.json` (7 wydań), pokazuje je `assets/sib-press.js` |
| Notatki i filmy | `assets/sib-notes.js`: zapis w `sib:notes` i `sib:videos` (tylko przeglądarka), panel w oknie filmu (`sib-extra.js`) i strona `panel/notatki/`. Czas filmu z komunikatów odtwarzacza (`enablejsapi=1`), bez skryptu Google |

**Strony HTML są generowane.** Zmieniaj pliki w `nowa/src/`, potem uruchom `python3 nowa/scripts/build_pages.py`. Ręczna zmiana `index.html` zniknie. Przy konflikcie gałęzi wygeneruj strony od nowa.

Aktualizacja wykresu „Kto trzyma bitcoiny?” zmienia tylko `nowa/data/static.json`. Adres pliku odświeża się sam co godzinę.

## Docelowo

| Element | Wybór | Dlaczego |
|---|---|---|
| Strony publiczne | statyczne, obecny generator | szybkie, tanie, dobre dla SEO, brak przepisywania |
| Panel użytkownika | osobny moduł w TypeScript pod `/panel/` | tylko tu potrzebny jest stan i logowanie |
| Hosting i API | Cloudflare Pages i Workers | zgoda na użytek komercyjny, tani, worker alertów jest już napisany |
| Konta i baza | Supabase (PostgreSQL, UE) | logowanie, izolacja wierszy (RLS) i SQL w jednym miejscu |
| Płatności | Stripe | BLIK, karty, portal klienta |
| Harmonogram | Cloudflare Cron | punktualniejszy niż GitHub Actions |

| Kryterium | Obecny front + Cloudflare + Supabase | Całość w Next.js na Vercel | WordPress |
|---|---|---|---|
| Koszt startu | niski | średni (przepisanie) | niski |
| Koszt stały | ok. 0–30 USD/mies. | wyższy | zależny od hostingu |
| Bezpieczeństwo | mała powierzchnia, RLS | dobre | dużo wtyczek do pilnowania |
| Skalowanie | bardzo dobre | bardzo dobre | średnie |
| Zależność od dostawcy | średnia: baza to zwykły PostgreSQL, front to pliki | wyższa | niska |
| Aplikacje mobilne później | to samo API | to samo API | trudniej |

Rekomendacja: pierwsza kolumna. Liczby kosztów to szacunek z progów w [AUDIT_V2.md](AUDIT_V2.md).
