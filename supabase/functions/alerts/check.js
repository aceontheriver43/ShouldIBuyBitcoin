/* Co wysłać: czyste reguły bez sieci i bazy (test: supabase/tests/alerts.test.mjs).
   Poziom zakupu: cena spadła do poziomu. Próg wyjścia: cena wzrosła do progu. Każdy raz, ponownie po odsunięciu się ceny o 3%.
   Dzień zakupu: raz, od 8:00 czasu polskiego. */
const CURS = ["PLN", "USD", "EUR"], GAP = 0.03;
const num = (x) => (Number.isFinite(+x) && +x > 0 && +x < 1e10 ? +x : 0);

export function money(x, c, lang) {
  const n = Math.round(x).toLocaleString(lang === "en" ? "en-US" : "pl-PL", { useGrouping: "always" });
  return c === "PLN" ? n + " zł" : c === "EUR" ? n + " €" : "$" + n;
}
export function warsaw(now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(now).map((x) => [x.type, x.value]));
  const date = p.year + "-" + p.month + "-" + p.day;
  return { date, hour: +p.hour, day: +p.day, weekday: new Date(date + "T12:00:00Z").getUTCDay() || 7 };
}

/** px: { USD, EUR, PLN } albo null, gdy ceny nie udało się pobrać. Zwraca nowy stan i listę wiadomości. */
export function check(row, px, now) {
  const en = row.lang === "en", plan = row.plan || {}, old = (row.state && row.state.hit) || {}, hit = {}, out = [];
  const T = (pl, e) => (en ? e : pl), foot = T(" Przypomnienie o Twoim planie, nie porada.", " Reminder of your own plan, not advice.");
  const levels = (list, kind) => (Array.isArray(list) ? list : []).slice(0, 12).forEach((x) => {
    const p = num(x && x.p), c = x && CURS.includes(x.c) ? x.c : "PLN"; if (!p) return;
    const key = kind + "|" + String(x.id).slice(0, 24) + "|" + p + "|" + c, was = !!old[key], pc = px && px[c];
    if (!pc) { if (was) hit[key] = 1; return; }
    const buy = kind === "d", reached = buy ? pc <= p : pc >= p, away = buy ? pc > p * (1 + GAP) : pc < p * (1 - GAP);
    if (reached || (was && !away)) hit[key] = 1;
    if (!reached || was) return;
    const L = money(p, c, row.lang), now2 = T("Cena teraz: ", "Price now: ") + money(pc, c, row.lang) + ".";
    out.push(buy
      ? { t: T("BTC osiągnął Twój poziom ", "BTC reached your level ") + L, b: now2 + (num(x.a) ? T(" Kwota w Twoim planie: ", " Amount in your plan: ") + money(+x.a, c, row.lang) + "." : "") + foot, tag: "sib-" + key, url: "aplikacja/#plan-dca" }
      : { t: T("BTC osiągnął Twój próg wyjścia ", "BTC reached your exit threshold ") + L, b: now2 + (num(x.s) ? T(" W Twoim planie: sprzedaj ", " In your plan: sell ") + Math.min(100, +x.s) + T("% tego, co zostało.", "% of what is left.") : "") + foot, tag: "sib-" + key, url: "aplikacja/#wyjscie" });
  });
  levels(plan.dca, "d"); levels(plan.exit, "x");
  const w = warsaw(now), d = plan.day; let day = row.state && row.state.day;
  if (d && day !== w.date && w.hour >= 8 && (d.f === "w" ? +d.d === w.weekday : d.f === "m" && +d.d === w.day)) {
    day = w.date; const c = CURS.includes(d.c) ? d.c : "PLN";
    out.push({ t: T("Dziś Twój dzień zakupu", "Today is your purchase day"), b: (num(d.a) ? T("Kwota w Twoim planie: ", "Amount in your plan: ") + money(+d.a, c, row.lang) + ". " : "") + (px ? T("Cena BTC: ", "BTC price: ") + money(px[c], c, row.lang) + "." : "") + foot, tag: "sib-day-" + day, url: "aplikacja/#plan-dca" });
  }
  const state = { hit }; if (day) state.day = day;
  return { state, out };
}
