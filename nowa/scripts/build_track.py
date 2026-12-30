"""Trafność ekspertów: ocenia zebrane prognozy według jawnych reguł i dziennych cen zamknięcia BTC (nowa/data/history.json).

Użycie:  python3 nowa/scripts/build_track.py prognozy.json raport.json [raport.sql]  (powstają raport-1.sql, raport-2.sql itd.)
Plik z prognozami NIE trafia do repozytorium (jest publiczne, a zestawienie jest tylko dla Premium). Wynik wgrywa się do tabeli private.expert_reports:
patrz supabase/URUCHOMIENIE.md. Reguły są też opisane na stronie, w zakładce Premium.
"""
import hashlib
import json
import os
import sys
from datetime import date, timedelta

HIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "history.json")
NEAR = 0.10        # do tylu brakuje do celu: częściowo trafiona
ON_NEAR = 0.25     # cena na konkretny dzień: do 10% trafiona, do 25% częściowo
WHEN_NEAR = 31     # dni poza zapowiadanym terminem szczytu lub dołka: częściowo trafiona
SETTLED = 180      # szczyt lub dołek uznajemy za ustalony, gdy przez tyle dni nie padł nowy
MIN_SCORED = 5     # poniżej tylu rozstrzygniętych prognoz nie podajemy wyniku eksperta
REASONS = ("possible", "undated", "conditional", "vague")
FLAGS = ("outlet", "video")   # stałe dopiski: słowa redakcji, streszczenie filmu
FROM_YEAR = 2021   # od poprzedniego szczytu i bessy: każdy rok bez wypowiedzi strona pokazuje jako lukę


class Prices:
    def __init__(self, h):
        d0 = date.fromisoformat(h["d0"])
        self.s = [(d0 + timedelta(i), float(x)) for i, x in enumerate(h["c"])]
        self.by, self.last = dict(self.s), self.s[-1][0]

    def ext(self, a, b, pick):
        """(cena, dzień) najwyższego albo najniższego zamknięcia w okresie."""
        v = [(x, d) for d, x in self.s if a <= d <= b]
        return pick(v) if v else None


def day(x):
    return date.fromisoformat(x) if x else None


def judge(f, p):
    """Zwraca (status, fakt): hit | part | miss | open | none oraz cenę i dzień, które o tym przesądziły."""
    if f.get("skip"):
        assert f["skip"] in REASONS, f["id"]
        return "none", None
    k, made, until = f["kind"], day(f["date"]), day(f.get("until"))
    over = until is not None and until <= p.last
    end = min(until or p.last, p.last)
    v = f.get("value")
    if k in ("above", "below"):                      # cena dojdzie do poziomu w terminie
        x, d = p.ext(made, end, max if k == "above" else min)
        gap = (v - x) / v if k == "above" else (x - v) / v
        if gap <= 0:
            d = next(d for d, c in p.s if made <= d and (c >= v if k == "above" else c <= v))
            return "hit", (p.by[d], d)
        return ("open" if not over else "part" if gap <= NEAR else "miss"), (x, d)
    if k in ("notabove", "notbelow"):                # cena w terminie nie przekroczy poziomu
        x, d = p.ext(made, end, max if k == "notabove" else min)
        if x > v if k == "notabove" else x < v:
            return "miss", (x, d)
        return ("hit" if over else "open"), (x, d)
    if k == "on":                                    # cena na konkretny dzień
        if not over:
            return "open", None
        e = abs(v - p.by[until]) / p.by[until]
        return ("hit" if e <= NEAR else "part" if e <= ON_NEAR else "miss"), (p.by[until], until)
    if k == "end_above":                             # koniec okresu powyżej poziomu
        if not over:
            return "open", None
        gap = (v - p.by[until]) / v
        return ("hit" if gap <= 0 else "part" if gap <= NEAR else "miss"), (p.by[until], until)
    if k in ("up", "down"):                          # kierunek: koniec okresu względem początku
        base = p.by[day(f["base"])]
        if not over:
            return "open", (p.by[p.last], p.last)
        return ("hit" if (p.by[until] > base) == (k == "up") else "miss"), (p.by[until], until)
    # reszta dotyczy szczytu lub dołka cyklu: liczymy go od podanego dnia (od poprzedniego dołka albo szczytu)
    top = k.startswith("top")
    x, d = p.ext(day(f["since"]), min(day(f.get("cycle_end")) or p.last, p.last), max if top else min)
    settled = (p.last - d).days >= SETTLED
    if k in ("top_when", "low_when"):
        a, b = day(f["from"]), until
        out = max((a - d).days, (d - b).days, 0)
        if d > b + timedelta(WHEN_NEAR):             # nowy szczyt lub dołek już po terminie: później może być tylko dalej
            return "miss", (x, d)
        return ("open" if not settled else "hit" if out == 0 else "part" if out <= WHEN_NEAR else "miss"), (x, d)
    if k == "top_after":                             # cykl nie skończy się przed podanym dniem
        return ("hit" if d >= day(f["from"]) else "miss" if settled else "open"), (x, d)
    if k == "low_ahead":                             # dołek jeszcze przed nami
        return ("hit" if d > made else "miss" if settled else "open"), (x, d)
    if k == "low_behind":                            # dołek już był
        return ("miss" if d > made else "hit" if settled else "open"), (x, d)
    if k == "top_min":                               # szczyt cyklu co najmniej na poziomie
        gap = (v - x) / v
        return ("hit" if gap <= 0 else "open" if not settled else "part" if gap <= NEAR else "miss"), (x, d)
    if k == "low_level":                             # dołek w przedziale
        lo, hi = f["range"]
        if x < lo * (1 - NEAR):
            return "miss", (x, d)
        gap = max((x - hi) / hi, (lo - x) / lo, 0)
        return ("open" if not settled else "hit" if gap == 0 else "part" if gap <= NEAR else "miss"), (x, d)
    raise ValueError(f"{f['id']}: nieznany rodzaj {k}")


def label(k, st):
    """Co pokazuje cena przy prognozie: podpis dobiera strona."""
    if k in ("above", "below") and st == "hit":
        return "reached"
    if k in ("on", "end_above", "up", "down"):
        return "now" if st == "open" else "on"
    return {"above": "max", "notabove": "max", "below": "min", "notbelow": "min"}.get(k) or ("top" if k.startswith("top") else "low")


def check(f, today):
    for k in ("id", "date", "claim", "src"):
        assert f.get(k), f"{f.get('id')}: brak pola {k}"
    assert f["claim"].get("pl") and f["claim"].get("en"), f"{f['id']}: treść po polsku i angielsku"
    assert f["src"].get("name") and f["src"].get("url", "").startswith("https://"), f"{f['id']}: źródło z linkiem"
    assert day(f["date"]) <= today, f"{f['id']}: data z przyszłości"
    assert f.get("skip") or f.get("kind"), f"{f['id']}: brak rodzaju prognozy"
    assert f.get("flag") in (None,) + FLAGS, f"{f['id']}: nieznany dopisek"


def build(src, hist):
    p, out, seen = Prices(hist), [], set()
    for e in src["experts"]:
        rows, n = [], dict.fromkeys(("hit", "part", "miss", "open", "none"), 0)
        for f in sorted(e.get("forecasts", []), key=lambda f: f["date"], reverse=True):
            check(f, p.last + timedelta(2))
            assert f["id"] not in seen, f"powtórzone id {f['id']}"
            seen.add(f["id"])
            st, fact = judge(f, p)
            n[st] += 1
            row = {k: f[k] for k in ("date", "claim", "quote", "src", "until", "note", "flag") if f.get(k)}
            row["st"] = st
            if f.get("skip"):
                row["why"] = f["skip"]
            if fact:
                row["px"], row["pd"] = round(fact[0]), str(fact[1])
                row["pl"] = label(f["kind"], st)
            rows.append(row)
        done = n["hit"] + n["part"] + n["miss"]
        out.append({"key": e["key"], "name": e["name"], "region": e["region"], "n": n, "done": done, "enough": done >= MIN_SCORED,
                    **({"note": e["note"]} if e.get("note") else {}), "rows": rows})
    return {"v": 1, "as_of": str(p.last), "from_year": FROM_YEAR, "next": src["next"], "min": MIN_SCORED, "experts": out, "unchecked": src.get("unchecked", [])}


SHORT = [("~a", '"},{"date":"'), ("~b", '","claim":{"pl":"'), ("~c", '","en":"'), ("~d", '"src":{"name":"'), ("~e", '","url":"https://'), ("~f", '"until":"'), ("~g", '"note":{"pl":"'),
         ("~h", '"st":"none","why":"'), ("~i", '"flag":"outlet",'), ("~j", ',"pd":"'), ("~k", '"st":"hit","px":'), ("~l", '"st":"miss","px":'), ("~m", '"st":"open","px":'), ("~n", '"quote":"'),
         ("~o", ', YouTube~ewww.youtube.com/watch?v='), ("~p", 'BeInCrypto Polska~epl.beincrypto.com/'), ("~q", 'The Daily Hodl~edailyhodl.com/')]   # skróty powtarzanych fragmentów: mniej do przeklejenia, baza je rozwija


def sql(r, size=16000):
    """Polecenia dla bazy, dzielone na porcje. Każda część ma skrót: przy najmniejszej literówce porcja się nie zapisze, a wynik wskaże uszkodzoną część.
    Porcje czekają pod datami z roku 1900 (strona bierze najnowszy raport, więc ich nie pokaże), a ostatnie polecenie składa raport i je usuwa."""
    dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    parts = [dump({k: v for k, v in r.items() if k != "experts"})] + [dump(e) for e in r["experts"]]
    assert not any("$j$" in x or "~" in x for x in parts)
    sums, wide = [hashlib.md5(x.encode()).hexdigest() for x in parts], "x"
    for a, b in SHORT:
        parts = [x.replace(b, a) for x in parts]
    for a, b in reversed(SHORT):
        wide = f"replace({wide},'{a}','{b}')"
    packs, n = [[]], 0
    for i, x in enumerate(parts):
        if n and n + len(x) > size:
            packs.append([])
            n = 0
        packs[-1].append(i)
        n += len(x)
    out = []
    for d, ids in enumerate(packs, 1):
        rows = ",\n".join(f"({i},$j${parts[i]}$j$,'{sums[i]}')" for i in ids)
        out.append(f"""with s(i,x,h) as (values
{rows}),
p as (select i,{wide} x,h from s),
bad as (select i from p where md5(x)<>h),
ins as (insert into private.expert_reports (as_of,data) select date '1900-01-01'+{d}, (select jsonb_object_agg(i,x::jsonb) from p)
where not exists (select 1 from bad) on conflict (as_of) do update set data=excluded.data returning as_of)
select (select array_agg(i) from bad) as uszkodzone, (select as_of from ins) as zapisano;
""")
    out.append(f"""with q as (delete from private.expert_reports where as_of<'1901-01-01' and (select count(*) from private.expert_reports where as_of<'1901-01-01')={len(packs)} returning data),
p as (select e.key::int i, e.value x from q, jsonb_each(q.data) e),
ins as (insert into private.expert_reports (as_of,data) select '{r["as_of"]}', (select x from p where i=0)||jsonb_build_object('experts',(select jsonb_agg(x order by i) from p where i>0))
where (select count(*) from p)={len(parts)} on conflict (as_of) do update set data=excluded.data, published_at=now() returning as_of)
select (select as_of from ins) as zapisano, (select count(*) from p) as czesci;
""")
    return out


def main(argv):
    with open(argv[1], encoding="utf-8") as f, open(HIST, encoding="utf-8") as h:
        r = build(json.load(f), json.load(h))
    with open(argv[2], "w", encoding="utf-8") as f:
        json.dump(r, f, ensure_ascii=False, separators=(",", ":"))
    if len(argv) > 3:
        for i, q in enumerate(sql(r), 1):
            with open(argv[3].replace(".sql", f"-{i}.sql"), "w", encoding="utf-8") as f:
                f.write(q)
    for e in r["experts"]:
        print(f"{e['name']}: {e['n']}{'' if e['enough'] else '  (za mało danych na wynik)'}")
        for x in e["rows"]:
            print("   ", x["st"], x.get("why", ""), x["date"], x["claim"]["pl"][:90], "|", x.get("px"), x.get("pd"))


if __name__ == "__main__":
    main(sys.argv)
