#!/usr/bin/env python3
"""Dzienne migawki odczytów + historia Fear & Greed – podstawa „Twój Bitcoin w 60 sekund” i historii wyników 0–100.

Zasady:
  * Python NIE liczy wyników 0–100. Zapisuje tylko surowe odczyty (te same pola co data/state.json).
    Wynik dla każdego dnia liczy przeglądarka tym samym silnikiem co na żywo (jedna metodologia).
  * Jedna migawka na dzień UTC: kolejne uruchomienia tego samego dnia nadpisują ją najnowszym odczytem.
  * Brak danych = brak pola. Nic nie jest uzupełniane ani zgadywane.
  * Historia F&G pochodzi z alternative.me (wymóg licencji: podpis źródła obok danych – robi to strona).

Wyniki:
  data/daily.json         – migawki z ostatnich 400 dni (od dnia uruchomienia; wcześniejszych nie wymyślamy)
  data/metrics_hist.json  – dopisuje kolumnę "fng" do serii MVRV/Puell zapisanych przez build_metrics.py
  data/data_status.json   – stan źródeł danych dla centrum statusu na stronie
"""
import datetime as dt
import json
import os
import sys
import urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
DATA = os.path.join(ROOT, "data")
STATE = os.path.join(DATA, "state.json")
DAILY = os.path.join(DATA, "daily.json")
MHIST = os.path.join(DATA, "metrics_hist.json")
NEWS = os.path.join(DATA, "news.json")
STATUS = os.path.join(DATA, "data_status.json")
UA = "ShouldIBuyBitcoin-static/1.0 (+GitHub Actions)"
FNG = "https://api.alternative.me/fng/?limit=0&format=json"
KEEP_DAYS = 400
METRIC_KEYS = ("id", "value", "date", "source")

# maksymalny wiek odczytu (dni), po którym centrum statusu pokazuje „nieaktualne” – te same progi co silnik w assets/sib-engine.js (test: test_engine_sync.py)
METHODOLOGY = "1.2"  # zmiana wag/wejść = nowa wersja; zapis dnia pamięta, według której liczono
MAX_AGE = {"price": 0.125, "fng": 2, "fx": 4, "chain": 1, "history": 2,
           "puell": 3, "ma200w": 14, "ma200d": 14, "fedTrend": 60, "cpi": 80, "strategyAvgCost": 30, "news": 0.25, "videos": 0.25}


def now():
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0)


def load(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def dump(path, obj, pretty=False):
    with open(path, "w", encoding="utf-8") as f:
        if pretty:
            json.dump(obj, f, ensure_ascii=False, indent=1)
        else:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))


def snapshot(state, at):
    """Surowe odczyty z state.json w kształcie, który rozumie silnik w przeglądarce (metrics(src))."""
    m = state.get("market") or {}
    mk = {}
    p = m.get("price") or {}
    if p.get("usd"):
        mk["price"] = {k: p[k] for k in ("usd", "chg24", "at") if p.get(k) is not None}
    f = m.get("fng") or {}
    if f.get("value") is not None:
        mk["fng"] = {"value": f["value"], "at": f.get("at")}
    for k in ("ath", "ma200d", "ma200w"):
        v = m.get(k)
        if isinstance(v, dict) and v.get("value"):
            mk[k] = {"value": v["value"], "date": v.get("date")}
    metrics = [{k: x.get(k) for k in METRIC_KEYS} for x in state.get("metrics", []) if x.get("value") not in (None, "")]
    return {"d": at.date().isoformat(), "at": at.isoformat(), "methodology": METHODOLOGY, "market": mk, "metrics": metrics}


def upsert(days, snap, keep=KEEP_DAYS):
    """Jedna migawka na dzień: zastąp dzisiejszą, dopisz nową, przytnij do `keep` ostatnich dni. Pusta migawka = bez zmian."""
    if not snap["market"].get("price"):
        return days
    out = [d for d in days if d.get("d") != snap["d"]]
    out.append(snap)
    out.sort(key=lambda x: x["d"])
    return out[-keep:]


def fng_series(raw):
    """Odpowiedź API alternative.me -> [(data ISO, wartość)] rosnąco; duplikaty dni: ostatni odczyt."""
    by = {}
    for r in (raw or {}).get("data", []):
        try:
            d = dt.datetime.fromtimestamp(int(r["timestamp"]), dt.timezone.utc).date().isoformat()
            by[d] = int(r["value"])
        except (KeyError, ValueError, TypeError):
            continue
    return sorted(by.items())


def put_column(hist, name, series):
    """Wstawia serię [(data, v)] jako kolumnę w istniejącym układzie d0..d1 (rozszerza zakres, jeśli trzeba)."""
    if not series:
        return hist
    if not hist or not hist.get("d0"):
        hist = {"d0": series[0][0], "d1": series[-1][0]}
    d0 = dt.date.fromisoformat(hist["d0"])
    d1 = max(dt.date.fromisoformat(hist.get("d1") or hist["d0"]), dt.date.fromisoformat(series[-1][0]))
    n = (d1 - d0).days + 1
    for k, v in list(hist.items()):
        if isinstance(v, list):
            hist[k] = (v + [None] * n)[:n]
    col = [None] * n
    for d, v in series:
        i = (dt.date.fromisoformat(d) - d0).days
        if 0 <= i < n:
            col[i] = v
    hist[name] = col
    hist["d1"] = d1.isoformat()
    return hist


def age_days(iso, at):
    if not iso:
        return None
    try:
        t = dt.datetime.fromisoformat(str(iso).replace("Z", "+00:00"))
    except ValueError:
        return None
    if t.tzinfo is None:
        t = t.replace(tzinfo=dt.timezone.utc)
    return round((at - t).total_seconds() / 86400, 2)


def news_brief(news, at, hours=24):
    """Krótki wyciąg z aktualności do porannego podsumowania: liczby z ostatnich 24 h, 3 najważniejsze tytuły, alerty bezpieczeństwa.
    Tylko tytuł, źródło, data i link – bez treści artykułów."""
    cut = at - dt.timedelta(hours=hours)
    fresh = []
    for it in (news or {}).get("items", []):
        try:
            t = dt.datetime.fromisoformat(str(it.get("p", "")).replace("Z", "+00:00"))
        except ValueError:
            continue
        if t >= cut and it.get("u") and it.get("t"):
            fresh.append(it)
    cats = {}
    for it in fresh:
        cats[it.get("c") or "mkt"] = cats.get(it.get("c") or "mkt", 0) + 1
    rank = lambda it: sum(v for v in (it.get("w") or {}).values() if isinstance(v, (int, float))) + (15 if it.get("c") in ("sec", "reg") else 0)
    top = sorted(fresh, key=rank, reverse=True)[:3]
    alerts = []
    for a in (news or {}).get("alerts", []):
        age = age_days(a.get("updated") or a.get("published"), at)
        if age is not None and age <= 7:
            alerts.append({k: a.get(k) for k in ("title", "url", "published", "status", "src_name")})
    return {"hours": hours, "total": len(fresh), "by_cat": cats, "alerts": alerts[:3],
            "top": [{"t": it["t"][:200], "u": it["u"], "s": it.get("s"), "p": it.get("p"), "c": it.get("c"), "l": it.get("l")} for it in top]}


def status(state, news, at):
    """Lista źródeł: ostatni poprawny odczyt, wiek, czy aktualne, ostatni błąd. Bez wartości zastępczych."""
    rows = []
    st = (state.get("market") or {}).get("status") or {}
    labels = {"price": "Cena BTC (alternative.me)", "fng": "Fear & Greed (alternative.me)", "fx": "Kursy walut (NBP)",
              "chain": "Wysokość bloku (mempool.space)", "history": "Historia cen dziennych (Bitstamp)"}
    for k, lab in labels.items():
        s = st.get(k) or {}
        a = age_days(s.get("last_ok"), at)
        rows.append({"id": k, "label": lab, "group": "market", "last_ok": s.get("last_ok"), "age_days": a,
                     "fresh": a is not None and a <= MAX_AGE[k], "ok": bool(s.get("ok")), "error": s.get("error")})
    errs = (state.get("metrics_auto") or {}).get("errors") or {}
    for m in state.get("metrics", []):
        k = m.get("id")
        a = age_days(m.get("date"), at)
        rows.append({"id": k, "label": m.get("label") or k, "group": "auto" if m.get("auto") else "manual", "last_ok": m.get("date"),
                     "age_days": a, "fresh": a is not None and a <= MAX_AGE.get(k, 30) + 1, "ok": m.get("value") not in (None, ""),
                     "source": m.get("source")})
    feeds = state.get("feeds") or {}
    a = age_days(feeds.get("updated"), at)
    rows.append({"id": "videos", "label": "Filmy ekspertów (YouTube RSS)", "group": "content", "last_ok": feeds.get("updated"),
                 "age_days": a, "fresh": a is not None and a <= MAX_AGE["videos"], "ok": a is not None})
    a = age_days((news or {}).get("updated"), at)
    rows.append({"id": "news", "label": "Aktualności (RSS wydawców)", "group": "content", "last_ok": (news or {}).get("updated"),
                 "age_days": a, "fresh": a is not None and a <= MAX_AGE["news"], "ok": bool((news or {}).get("ok"))})
    return {"generated": at.isoformat(), "sources": rows, "auto_errors": errs,
            "stale": [r["id"] for r in rows if not r["fresh"]]}


def main():
    at = now()
    state = load(STATE, None)
    if state is None:
        print("daily: brak state.json – pomijam")
        return
    daily = load(DAILY, {"version": 1, "days": []})
    daily["days"] = upsert(daily.get("days", []), snapshot(state, at))
    daily["news"] = news_brief(load(NEWS, {}), at)
    daily.update({"version": 1, "updated": at.isoformat(),
                  "note": "Surowe odczyty dzienne. Wyniki 0–100 liczy strona tym samym silnikiem co na żywo."})
    dump(DAILY, daily)

    hist = load(MHIST, None)
    have = (hist or {}).get("fng") or []
    last_fng = None
    if have and hist.get("d0"):
        idx = max((i for i, v in enumerate(have) if v is not None), default=None)
        if idx is not None:
            last_fng = (dt.date.fromisoformat(hist["d0"]) + dt.timedelta(days=idx)).isoformat()
    need = last_fng is None or last_fng < (at.date() - dt.timedelta(days=1)).isoformat()  # pobieraj raz dziennie, nie co godzinę
    if need and "--offline" not in sys.argv:
        try:
            req = urllib.request.Request(FNG, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=30) as r:
                ser = fng_series(json.loads(r.read(5_000_000)))
            if hist is not None or ser:
                hist = put_column(hist or {}, "fng", [x for x in ser if x[0] >= "2018-02-01"])
                hist["fng_source"] = "alternative.me Crypto Fear & Greed Index"
                dump(MHIST, hist)
        except Exception as e:  # noqa: BLE001 – błąd źródła = zostaje poprzednia historia
            print("daily: F&G historia – błąd", str(e)[:200])
    dump(STATUS, status(state, load(NEWS, {}), at), pretty=True)
    print("daily: migawek", len(daily["days"]), "· nieaktualne:", ", ".join(load(STATUS, {}).get("stale", [])) or "brak")


if __name__ == "__main__":
    main()
