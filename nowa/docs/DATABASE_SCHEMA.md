# Schemat bazy (projekt na Etap 2)

**Stan: konta, zgody i kopia portfela są gotowe w `supabase/konta.sql` (`consents`, `user_copies`), ale baza jeszcze nie działa. Reszta to projekt.**

Zasady: PostgreSQL, klucze `uuid`, czas `timestamptz`, kwoty `numeric` (nigdy `float`), każda tabela użytkownika ma `user_id` z `on delete cascade` i RLS `user_id = auth.uid()`. Tabele rynkowe są publiczne tylko do odczytu. Plan i status subskrypcji zapisuje wyłącznie serwer.

| Obszar | Tabele | Najważniejsze pola i reguły |
|---|---|---|
| Konto | `users` (Supabase Auth), `profiles`, `user_preferences`, `consent_history` | język, waluta, widok; zgody tylko dopisywane, z wersją dokumentu |
| Rynek | `indicators`, `indicator_sources`, `indicator_history`, `market_snapshots`, `market_phases`, `methodology_versions` | unikalność (`indicator_id`, `date`, `methodology_version`), dawnych odczytów nie nadpisujemy |
| Eksperci | `experts`, `expert_channels`, `videos`, `user_followed_experts` | unikalne `youtube_id` |
| Wiedza | `notes`, `note_tags`, `note_folders`, `saved_videos`, `video_history`, `reminders` | notatka może mieć film i sekundę filmu |
| Inwestowanie | `portfolios`, `transactions`, `investment_plans`, `journal_entries` | `transactions`: typ, ilość, cena, waluta, prowizja, kurs NBP i jego data |
| Powiadomienia | `alerts`, `alert_history`, `notifications`, `calendar_events`, `weekly_reports` | jeden alert na zdarzenie (klucz idempotencji) |
| Płatności | `subscriptions`, `trial_history`, `payments` | jeden okres próbny na konto, unikalne ID zdarzenia Stripe |
| Rozwój | `referrals`, `partners`, `promo_codes` | limity użyć po stronie serwera |
| Administracja | `admin_audit_logs` | tylko dopisywanie, dostęp tylko dla roli administratora |

Indeksy: (`user_id`, `created_at desc`) w tabelach użytkownika, (`date desc`) w historii, (`status`, `next_check_at`) w alertach.

Dane z przeglądarki (`sib:wp:v1`: `tx`, `follow`, `custom`, `cur`, `lang`; `sib:app:dca`, `sib:app:exit`) przenosimy na konto tylko po zgodzie, z podglądem. Import jest idempotentny po identyfikatorze transakcji. Kopia lokalna zostaje do potwierdzenia.
