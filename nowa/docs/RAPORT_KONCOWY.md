# Raport końcowy – audyt licencji, biznes i beta (16.12.2026)

Poprzedni raport (beta P0) jest w historii Git. Ten dotyczy gałęzi `beta-p2`, metodologii 1.1.

1. **Gdzie jest praca:** gałąź `beta-p2`, publikacja na żywo przez połączenie z `main` dopiero po testach.
2. **Audyt licencji:** `LICENSE_AUDIT.md`, karta dla każdego źródła (17 pól), osobno: dostęp, użycie komercyjne, wyświetlanie, przechowywanie, redystrybucja, wskaźniki pochodne.
3. **Wyłączone (🔴):** Coin Metrics (MVRV, MVRV Z, NUPL, cena realizowana), Farside (ETF), S&P 500, CoinGecko w alertach, pobieranie stron YouTube. Decyzja właściciela: „Wyłącz od razu”.
4. **Zastąpione:** Puell liczony samodzielnie (korelacja 0,969 z dawną serią), CPI z BLS, stopa z NY Fed. Wszystko bez abonamentów (zasada „zero subskrypcji”).
5. **Do decyzji (🟡):** licencja ceny Bitstamp (albo płatne API, ok. 348 USD/rok), zgoda Farside, klucz YouTube Data API, przeniesienie z GitHub Pages przed sprzedażą.
6. **Cennik:** 29,90 zł/mies. lub 299 zł/rok (24,92 zł/mies., oszczędność 59,80 zł, „Oszczędzasz 17% w skali roku”). Jedno miejsce w kodzie: `sib-pricing.js`. Premium oznaczone jako planowane, płatności wyłączone.
7. **Promocja 199 zł dla pierwszych 100:** przeanalizowana w `BUSINESS_MODEL.md`, nieopublikowana.
8. **Metodologia:** strona „Jak liczymy?” (`/metodologia/`) i `METHODOLOGY.md`. Dwie osobne oceny, nigdy przedstawiane jako prawdopodobieństwo. Wersja 1.1 widoczna przy ocenie.
9. **Backtest:** `METHODOLOGY_BACKTEST.md`. Ocena 75–100: mediana +124% po roku, 97% dni na plus. Ocena 0–39: −7%. Na okresie walidacji korelacja 0,49, na okresie rozwoju −0,06 (uczciwie opisane). Fazy z potwierdzeniem 14 dni: 31 zmian zamiast 242.
10. **Zegar rynku:** faza od kiedy, ile dni, poprzednia faza, kompletność danych, co mogłoby ją zmienić, historia 8 faz.
11. **Ankieta:** nowe opcjonalne pytanie o rozliczenie (kolumna S), sprawdzone na żywo.
12. **Lista oczekujących:** działa, osobny prywatny arkusz, tylko e‑mail i zgoda, bez newslettera. Sprawdzone na żywo, wpisy testowe usunięte.
13. **UTM i raport z bety:** gotowe linki i struktura raportu w `BETA_SURVEY_SETUP.md` (punkty 21–22). Bez fingerprintingu.
14. **Model biznesowy:** `BUSINESS_MODEL.md`. 10 000 zł netto miesięcznie to ok. 730–820 płacących klientów przy całym dochodzie dla właściciela, ok. 1 320–1 480 przy 50%. VAT, ZUS, podatek, prowizje, churn i CAC w scenariuszach.
15. **Konkurencja:** `COMPETITOR_ANALYSIS.md` z częścią biznesową. Ruchu i przychodów konkurencji nie znam i tego nie zgaduję.
16. **Bezpieczeństwo i prawo:** `SECURITY_AUDIT.md`. Bez kluczy w repo, endpoint tylko do zapisu. 10 kwestii dla prawnika. Dokumenty prawne nie były sprawdzane przez prawnika.
17. **Przekazanie:** `TECHNICAL_HANDOVER.md` (struktura, workflow, Apps Script, zalecenia).
18. **Newsletter, Weekly Brief, track record ekspertów, SEO, Premium, PWA:** opisane w `DEVELOPMENT_BACKLOG.md` jako P1/P2. P2 nie uruchomione bez zgody.
19. **Testy:** `TEST_REPORT.md`. Nie testowałem Safari/iPhone, Androida, Firefoksa, Edge ani czytnika ekranu.
20. **Ryzyko pozostałe:** historia Git nadal zawiera dawne dane Coin Metrics i Farside (strona ich nie pokazuje). Usunięcie wymaga przepisania historii i zgody właściciela.
