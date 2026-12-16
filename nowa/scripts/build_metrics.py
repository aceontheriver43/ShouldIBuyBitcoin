#!/usr/bin/env python3
"""Automatyczne wskaźniki on-chain i makro z darmowych źródeł bez kluczy API.

Źródła:
  * Puell Multiple: obliczenie własne z data/history.json (cena) i harmonogramu emisji BTC (bez zewnętrznego API).
    Metodologia 1.1: Coin Metrics (CC BY-NC 4.0) wyłączone – MVRV, NUPL, Realized Price i MVRV Z nie są publikowane.
  * BLS Public Data API v1 (domena publiczna, bez klucza): CPI-U r/r (seria CUUR0000SA0)
  * New York Fed Markets API (licencja „personal or business purposes”, z podpisem): EFFR → kierunek stóp Fed
  Metodologia 1.1: bez spreadu ICE BofA HY (FRED/ICE zabrania publikacji) i bez FRED (użytek komercyjny wymaga zgody).
Wynik: data/metrics_auto.json (pamięć ostatnich poprawnych odczytów) i scalenie z data/state.json.
Zasada: jeśli źródło nie odpowie, zostaje ostatni poprawny odczyt z jego datą. Nic nie jest zmyślane;
strona sama oznacza odczyt jako nieaktualny, gdy jest za stary.
"""
import datetime as dt
import json
import os
import sys
import urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
DATA = os.path.join(ROOT, "data")
STATE = os.path.join(DATA, "state.json")
CACHE = os.path.join(DATA, "metrics_auto.json")
HIST = os.path.join(DATA, "metrics_hist.json")  # dzienne serie do historii wyceny (bez look-ahead)
HIST_FROM = "2018-02-01"  # od tej daty istnieje też historia Fear & Greed
HSER = {}
UA = "ShouldIBuyBitcoin-static/1.0 (+GitHub Actions)"
HISTORY = os.path.join(DATA, "history.json")
BLS = "https://api.bls.gov/publicAPI/v1/timeseries/data/CUUR0000SA0"
NYFED = "https://markets.newyorkfed.org/api/rates/unsecured/effr/last/200.json"
REMOVED = ("hySpread", "oiChange", "funding", "mvrv", "mvrvz", "nupl", "realizedPrice", "etfFlow13d")  # metodologia 1.1 – usunięte z powodów licencyjnych


def get(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read(20_000_000).decode("utf-8", "replace")


def load(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


# ---------------- obliczenia (testowane w test_build_metrics.py) ----------------
HALVINGS = (("2012-11-28", 25.0), ("2016-07-09", 12.5), ("2020-05-11", 6.25), ("2024-04-20", 3.125), ("2028-04-15", 1.5625))


def subsidy(day):
    """Nagroda za blok obowiązująca danego dnia (daty halvingów; 2028 to szacunek, aktualizowany przy zbliżaniu się)."""
    r = 50.0
    for d, v in HALVINGS:
        if day >= d:
            r = v
    return r


def issuance_from_prices(d0, closes):
    """Szacowana dzienna emisja w USD = cena zamknięcia × nagroda za blok × 144 bloki (teoretycznie 1 blok / 10 min)."""
    start = dt.date.fromisoformat(d0)
    out = []
    for i, c in enumerate(closes):
        d = (start + dt.timedelta(days=i)).isoformat()
        out.append((d, c * subsidy(d) * 144 if c else None))
    return out


def puell(issuance_usd):
    xs = [x for x in issuance_usd if x is not None]
    if len(xs) < 365:
        return None
    ma = sum(xs[-365:]) / 365
    return None if ma <= 0 else xs[-1] / ma


def puell_series(iss, start):
    """Puell Multiple dla każdego dnia od `start`: emisja dnia / średnia z 365 dni do tego dnia włącznie (tylko przeszłość)."""
    vals = [v for _, v in iss]
    out, run, win = [], 0.0, []
    for i, (d, v) in enumerate(iss):
        win.append(v or 0.0)
        run += v or 0.0
        if len(win) > 365:
            run -= win.pop(0)
        if d >= start:
            ok = len(win) == 365 and v is not None and run > 0
            out.append((d, round(v / (run / 365), 3) if ok else None))
    return out


def hist_columns(series_map):
    """{nazwa: [(data, wartość)]} -> {"d0": pierwsza data, nazwa: [wartości dzień po dniu]}; brak dnia = null."""
    days = sorted({d for ser in series_map.values() for d, _ in ser})
    if not days:
        return None
    d0 = dt.date.fromisoformat(days[0])
    n = (dt.date.fromisoformat(days[-1]) - d0).days + 1
    out = {"d0": days[0], "d1": days[-1]}
    for k, ser in series_map.items():
        col = [None] * n
        for d, v in ser:
            col[(dt.date.fromisoformat(d) - d0).days] = v
        out[k] = col
    return out


def yoy(series):
    """series: [(date, value)] miesięczne, rosnąco -> zmiana r/r w % ostatniego punktu."""
    if len(series) < 13:
        return None
    d1, v1 = series[-1]
    d0, v0 = series[-13]
    return None if not v0 else (v1 / v0 - 1) * 100


def trend(series, days=90):
    """Kierunek stóp: +1 podwyżki, -1 obniżki, 0 bez zmian (porównanie z wartością sprzed `days`)."""
    if not series:
        return None
    d_last, v_last = series[-1]
    cut = d_last - dt.timedelta(days=days)
    past = [v for d, v in series if d <= cut]
    if not past:
        return None
    v0 = past[-1]
    return 1 if v_last > v0 + 1e-9 else -1 if v_last < v0 - 1e-9 else 0


# ---------------- pobieranie ----------------
def bls_cpi(payload):
    """Odpowiedź BLS API -> [(date, value)] miesięczne, rosnąco (bez średnich rocznych M13)."""
    j = json.loads(payload) if isinstance(payload, str) else payload
    if j.get("status") != "REQUEST_SUCCEEDED":
        raise ValueError("BLS: " + str(j.get("message"))[:150])
    rows = []
    for r in j["Results"]["series"][0]["data"]:
        per = r.get("period", "")
        if not per.startswith("M") or per == "M13":
            continue
        try:
            rows.append((dt.date(int(r["year"]), int(per[1:]), 1), float(r["value"])))
        except (ValueError, KeyError):
            continue
    rows.sort()
    if not rows:
        raise ValueError("BLS: brak danych")
    return rows


def nyfed_effr(payload):
    """Odpowiedź NY Fed Markets API -> [(date, EFFR %)] rosnąco."""
    j = json.loads(payload) if isinstance(payload, str) else payload
    rows = []
    for r in j.get("refRates", []):
        try:
            rows.append((dt.date.fromisoformat(r["effectiveDate"]), float(r["percentRate"])))
        except (ValueError, KeyError, TypeError):
            continue
    rows.sort()
    if not rows:
        raise ValueError("NY Fed: brak danych")
    return rows


def rate_trend(series, days=90, tol=0.15):
    """Kierunek stóp z EFFR: dzienne wahania EFFR (1–2 pb) to nie decyzja Fed, więc próg tol = 0,15 pp."""
    if not series:
        return None
    d_last, v_last = series[-1]
    past = [v for d, v in series if d <= d_last - dt.timedelta(days=days)]
    if not past:
        return None
    v0 = past[-1]
    return 1 if v_last > v0 + tol else -1 if v_last < v0 - tol else 0


def puell_own(out, errors):
    """Puell Multiple liczony wyłącznie z własnej historii cen (history.json) i harmonogramu emisji – bez Coin Metrics."""
    h = load(HISTORY, None)
    if not h or not h.get("c"):
        errors["puell"] = "brak history.json"
        return
    iss = issuance_from_prices(h["d0"], h["c"])
    p = puell([v for _, v in iss])
    HSER["puell"] = puell_series(iss, HIST_FROM)
    if p is not None:
        out["puell"] = {"value": round(p, 2), "date": iss[-1][0], "source": "metodologia/",
                        "note": "Szacunek własny: cena Bitstamp × nagroda za blok × 144 bloki / średnia z 365 dni"}


def due(cache, key, hours):
    """BLS API v1 bez klucza ma limit 25 zapytań/dzień – makro pobieramy najwyżej co `hours` godzin."""
    t = (cache.get("checked") or {}).get(key)
    try:
        return not t or (dt.datetime.now(dt.timezone.utc) - dt.datetime.fromisoformat(t)).total_seconds() > hours * 3600
    except ValueError:
        return True


def macro(out, errors, cache=None):
    cache = cache if cache is not None else {}
    if not due(cache, "macro", 6):
        return
    cache.setdefault("checked", {})["macro"] = dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()
    try:
        cpi = bls_cpi(get(BLS))
        y = yoy(cpi)
        if y is not None:
            # data = pierwszy dzień miesiąca, którego dotyczy odczyt (publikacja ok. 2 tygodnie później)
            out["cpi"] = {"value": round(y, 1), "date": cpi[-1][0].isoformat(), "source": "https://www.bls.gov/cpi/",
                          "note": "U.S. Bureau of Labor Statistics, CPI-U (CUUR0000SA0), r/r"}
    except Exception as e:  # noqa: BLE001
        errors["bls_cpi"] = str(e)[:200]
    try:
        ff = nyfed_effr(get(NYFED))
        tr = rate_trend(ff)
        if tr is not None:
            out["fedTrend"] = {"value": tr, "date": ff[-1][0].isoformat(), "source": "https://www.newyorkfed.org/markets/reference-rates/effr",
                               "note": "Content from the New York Fed subject to the Terms of Use at newyorkfed.org (EFFR)"}
    except Exception as e:  # noqa: BLE001
        errors["nyfed_effr"] = str(e)[:200]


def merge(state, cache):
    """Odczyt automatyczny zastępuje ręczny tylko, gdy jest nowszy albo ręcznego brak."""
    auto = cache.get("metrics", {})
    state["metrics"] = [m for m in state.get("metrics", []) if m.get("id") not in REMOVED]
    for m in state.get("metrics", []):
        a = auto.get(m.get("id"))
        if not a:
            continue
        if m.get("value") is None or not m.get("date") or a["date"] >= m["date"]:
            m.update({"value": a["value"], "date": a["date"], "source": a["source"], "auto": True})
    state["metrics_auto"] = {"updated": cache.get("updated"), "errors": cache.get("errors", {})}
    return state


def main():
    cache = load(CACHE, {"metrics": {}})
    fresh, errors = {}, {}
    puell_own(fresh, errors)  # liczone lokalnie, działa też w trybie --offline
    if "--offline" not in sys.argv:
        macro(fresh, errors, cache)
    cache.setdefault("metrics", {}).update(fresh)  # błąd źródła = zostaje poprzedni poprawny odczyt
    for k in REMOVED:  # metodologia 1.1: nie przechowujemy i nie publikujemy danych bez licencji
        cache["metrics"].pop(k, None)
    for k in [k for k, v in cache["metrics"].items() if "fred.stlouisfed.org" in str(v.get("source", ""))]:
        cache["metrics"].pop(k)  # stare odczyty z FRED (użytek komercyjny wymaga zgody) – czekamy na BLS / NY Fed
    cache["errors"] = errors
    if fresh:
        cache["updated"] = dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()
    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False, indent=1)
    if HSER.get("puell"):
        h = hist_columns(HSER)
        h.update({"source": "Puell: obliczenia własne z cen Bitstamp i harmonogramu emisji (metodologia 1.1)", "updated": cache.get("updated")})
        old = load(HIST, {})
        if old.get("fng") and old.get("d0") == h["d0"]:  # kolumnę F&G dopisuje build_daily.py – zachowaj ją
            n = len(h["puell"])
            h["fng"] = (old["fng"] + [None] * n)[:n]
            h["fng_source"] = old.get("fng_source")
        with open(HIST, "w", encoding="utf-8") as f:
            json.dump(h, f, ensure_ascii=False, separators=(",", ":"))
    state = load(STATE, None)
    if state is not None:
        with open(STATE, "w", encoding="utf-8") as f:
            json.dump(merge(state, cache), f, ensure_ascii=False, separators=(",", ":"))
    print("metrics: nowe", sorted(fresh), "błędy", errors)


if __name__ == "__main__":
    main()
