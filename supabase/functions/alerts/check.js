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

/** Kwota na dziś z budżetu: miesięczny budżet × mnożnik fazy, a przy zakupach co tydzień podzielony przez liczbę takich dni w miesiącu.
    Ten sam wzór liczy strona (budgetNow w nowa/assets/sib-app.js). Bez budżetu: kwota wpisana ręcznie. */
export function dayAmount(plan, phase, date) {
  const d = plan.day || {}, b = plan.budget; if (!b || !num(b.m)) return { a: num(d.a), c: CURS.includes(d.c) ? d.c : "PLN" };
  const raw = phase && b.x ? +b.x[phase] : 1, x = Number.isFinite(raw) && raw >= 0 && raw <= 5 ? raw : 1; let n = 1;
  if (d.f === "w") { const [y, m] = date.split("-").map(Number); n = 0; for (let i = 1; i <= new Date(Date.UTC(y, m, 0)).getUTCDate(); i++) if ((new Date(Date.UTC(y, m - 1, i)).getUTCDay() || 7) === +d.d) n++; }
  return { a: num(b.m) * x / (n || 1), c: CURS.includes(b.c) ? b.c : "PLN", x, phase: phase || null };
}
const PH = { bear: ["Bessa", "Bear market"], accum: ["Akumulacja", "Accumulation"], bull: ["Hossa", "Bull market"], dist: ["Dystrybucja", "Distribution"], mixed: ["Niejednoznaczna", "Unclear"] };

/** phase: potwierdzona faza rynku albo null. px: { USD, EUR, PLN } albo null, gdy ceny nie udało się pobrać. Zwraca nowy stan i listę wiadomości. */
export function check(row, px, now, phase = null) {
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
    day = w.date; const m = dayAmount(plan, phase, w.date), c = m.c;
    out.push({ t: T("Dziś Twój dzień zakupu", "Today is your purchase day"), b: (m.x === 0 ? T("Twój plan na tę fazę rynku: bez zakupu. ", "Your plan for this market phase: no purchase. ") : m.a ? T("Kwota w Twoim planie: ", "Amount in your plan: ") + money(m.a, c, row.lang) + ". " : "")
      + (m.phase && PH[m.phase] && m.x != null ? T("Faza: ", "Phase: ") + PH[m.phase][en ? 1 : 0] + ", " + T("mnożnik ", "multiplier ") + String(m.x).replace(".", en ? "." : ",") + ". " : "") + (px ? T("Cena BTC: ", "BTC price: ") + money(px[c], c, row.lang) + "." : "") + foot, tag: "sib-day-" + day, url: "aplikacja/#plan-dca" });
  }
  const state = { hit }; if (day) state.day = day;
  return { state, out };
}
