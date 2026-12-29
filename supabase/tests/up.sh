# lokalne zaplecze: Postgres + Supabase Auth + PostgREST + brama + skrzynka SMTP
REPO=$(cd "$(dirname "$0")/../.." && pwd); cd "${1:?katalog roboczy z auth/ i postgrest}"; W=$PWD; PG=/usr/lib/postgresql/16/bin; pkill -x auth; pkill -x postgrest; pkill -f gate.py; pkill -f tests/fn.mjs
su postgres -c "$PG/pg_ctl -D $W/pg -m immediate stop" >/dev/null 2>&1; rm -rf pg mail; mkdir -p pg mail; chown postgres pg
su postgres -c "$PG/initdb -D $W/pg -A trust >/dev/null && $PG/pg_ctl -D $W/pg -o '-p 5455 -k /tmp' -l $W/pg/server.log -w start" >/dev/null
P="psql -h /tmp -p 5455 -U postgres -v ON_ERROR_STOP=1 -q"
$P <<'S'
create role anon nologin; create role authenticated nologin; create role authenticator login noinherit; create role service_role nologin bypassrls; grant anon, authenticated, service_role to authenticator;
create role supabase_auth_admin login createrole noinherit; create schema auth authorization supabase_auth_admin; grant create on database postgres to supabase_auth_admin; alter role supabase_auth_admin set search_path = auth;
grant usage on schema public, auth to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant execute on functions to anon, authenticated;
S
SECRET=super-secret-jwt-token-with-at-least-32-characters
export GOTRUE_JWT_SECRET=$SECRET GOTRUE_JWT_EXP=3600 GOTRUE_JWT_AUD=authenticated GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated GOTRUE_DB_DRIVER=postgres DATABASE_URL="postgres://supabase_auth_admin@localhost:5455/postgres" \
 GOTRUE_API_HOST=127.0.0.1 PORT=9999 API_EXTERNAL_URL=http://localhost:8091/auth/v1 GOTRUE_SITE_URL=http://localhost:8080/nowa/ GOTRUE_URI_ALLOW_LIST='http://localhost:8080/nowa/konto/' GOTRUE_DB_MIGRATIONS_PATH=$W/auth/migrations \
 GOTRUE_EXTERNAL_EMAIL_ENABLED=true GOTRUE_MAILER_AUTOCONFIRM=false GOTRUE_PASSWORD_MIN_LENGTH=10 GOTRUE_SMTP_HOST=127.0.0.1 GOTRUE_SMTP_PORT=2525 GOTRUE_SMTP_ADMIN_EMAIL=konta@example.test GOTRUE_SMTP_SENDER_NAME="Should I Buy Bitcoin?" GOTRUE_SMTP_MAX_FREQUENCY=${FREQ:-1s} \
 GOTRUE_RATE_LIMIT_EMAIL_SENT=1000 GOTRUE_MAILER_OTP_EXP=3600 GOTRUE_SECURITY_UPDATE_PASSWORD_REQUIRE_CURRENT_PASSWORD=true GOTRUE_LOG_LEVEL=warn \
 GOTRUE_MAILER_TEMPLATES_CONFIRMATION=http://localhost:8080/supabase/szablony/confirm.html GOTRUE_MAILER_TEMPLATES_MAGIC_LINK=http://localhost:8080/supabase/szablony/magic-link.html GOTRUE_MAILER_TEMPLATES_RECOVERY=http://localhost:8080/supabase/szablony/reset.html \
 GOTRUE_MAILER_SUBJECTS_CONFIRMATION="Dokończ zakładanie konta" GOTRUE_MAILER_SUBJECTS_MAGIC_LINK="Masz już konto" GOTRUE_MAILER_SUBJECTS_RECOVERY="Ustaw nowe hasło"
# udawane accounts.google.com: własny certyfikat i klucze, widzi je tylko lokalny Supabase Auth
export GOTRUE_EXTERNAL_GOOGLE_ENABLED=true GOTRUE_EXTERNAL_GOOGLE_CLIENT_ID=test-google SSL_CERT_FILE=$W/google/ca.pem HTTPS_PROXY=http://127.0.0.1:8093 NO_PROXY=localhost,127.0.0.1
pkill -f fake_google.py; mkdir -p google; nohup python3 -I $REPO/supabase/tests/fake_google.py google >google.log 2>&1 &
sleep 1
auth/auth migrate >auth.log 2>&1 || tail -3 auth.log
$P -f $REPO/supabase/konta.sql && $P -f $REPO/supabase/konta.sql
$P -f $REPO/supabase/powiadomienia.sql && $P -f $REPO/supabase/powiadomienia.sql
$P -f $REPO/supabase/trafnosc.sql && $P -f $REPO/supabase/trafnosc.sql
nohup python3 -I $REPO/supabase/tests/gate.py >gate.log 2>&1 &
nohup auth/auth serve >>auth.log 2>&1 &
PGRST_DB_URI="postgres://authenticator@localhost:5455/postgres" PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET=$SECRET PGRST_SERVER_PORT=3001 nohup ./postgrest >rest.log 2>&1 &
# funkcja alerts w Node z udawanymi cenami i serwerem push (sterowanie: http://127.0.0.1:8095)
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -keyout smtp.key -out smtp.pem -subj /CN=localhost -addext subjectAltName=DNS:localhost 2>/dev/null
CERT=$W NODE_EXTRA_CA_CERTS=$W/smtp.pem nohup node $REPO/supabase/tests/fn.mjs >fn.log 2>&1 &
sleep 2
