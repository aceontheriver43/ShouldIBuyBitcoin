-- Baza powiadomień Premium (Cloudflare D1). Bezpieczne do wielokrotnego uruchomienia.
CREATE TABLE IF NOT EXISTS subs (
  id TEXT PRIMARY KEY,          -- losowy identyfikator przeglądarki (bez związku z osobą)
  tok TEXT NOT NULL,            -- skrót SHA-256 sekretnego klucza przeglądarki
  push TEXT,                    -- subskrypcja Web Push (JSON) albo NULL
  email TEXT,                   -- adres e-mail albo NULL
  em_st TEXT,                   -- 'pending' (czeka na potwierdzenie) | 'ok'
  em_key TEXT,                  -- losowy klucz do linków potwierdź / wypisz
  em_sent INTEGER DEFAULT 0,    -- ile maili potwierdzających wysłano (limit nadużyć)
  lang TEXT DEFAULT 'pl',
  levels TEXT NOT NULL DEFAULT '[]',
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT, t INTEGER);
