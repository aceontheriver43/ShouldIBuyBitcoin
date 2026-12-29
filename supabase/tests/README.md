# Lokalny test kont

Uruchamia prawdziwy Supabase Auth, PostgREST i PostgreSQL 16 oraz skrzynkę, która zapisuje listy do plików. Nic nie wychodzi do internetu. Bramka `gate.py` zastępuje bramę Supabase, a tabele `auth` tworzą migracje Supabase Auth.

1. W pustym katalogu, np. `/tmp/sb`, rozpakuj [supabase/auth](https://github.com/supabase/auth/releases) do `auth/` i plik `postgrest` z [PostgREST](https://github.com/PostgREST/postgrest/releases). Sprawdzone: auth v2.200.0, PostgREST 14.3.
2. Skopiuj `nowa/` i `supabase/` do `/tmp/site`, w kopii ustaw w `nowa/src/site.json` pole `accounts` na `{"url":"http://localhost:8091","key":"test"}` i uruchom `python3 /tmp/site/nowa/scripts/build_pages.py`.
3. `cd /tmp/site && python3 -m http.server 8080 &`, potem jako root `bash supabase/tests/up.sh /tmp/sb`.
4. `NODE_PATH=$(npm root -g) node nowa/tests/konto.cjs /tmp/sb/mail`
5. `PSQL="psql -h /tmp -p 5455 -U postgres -q" NODE_PATH=$(npm root -g) node nowa/tests/powiadomienia.cjs` sprawdza zamek na narzędziach i powiadomienia. Funkcję `alerts` uruchamia `fn.mjs` w Node (22.18 lub nowszy), a ceny i serwer push są udawane.
