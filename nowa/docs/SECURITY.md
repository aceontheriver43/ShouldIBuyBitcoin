# Bezpieczeństwo

Pełny audyt z 16.12.2026: [SECURITY_AUDIT.md](SECURITY_AUDIT.md). Obowiązują zasady:

- Żadnych sekretów w repozytorium i w skryptach strony. Lista zmiennych bez wartości: `.env.example`.
- Nigdy nie prosimy o seed phrase, klucze prywatne, hasła do giełd ani dane do wypłat.
- Treści z zewnątrz (tytuły, nazwy) przechodzą przez `esc()`.
- Dostęp do funkcji Premium będzie sprawdzał serwer, nie przeglądarka.
- Przed kontami: Content-Security-Policy, akcje GitHub przypięte do SHA, limity zapytań, RLS z testami, rejestr działań administratora.

Zmiany w Etapie 1: „Usuń moje dane” kasuje wszystkie klucze `sib:` i wyłącza subskrypcję powiadomień w tej przeglądarce.
