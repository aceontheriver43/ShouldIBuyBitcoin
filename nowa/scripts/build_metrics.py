#!/usr/bin/env python3
"""Automatyczne wskaźniki on-chain i makro z darmowych źródeł bez kluczy API.

Źródła:
  * Coin Metrics Community API (bezpłatne, bez klucza): kapitalizacja, MVRV, podaż, emisja w USD
    -> MVRV, Realized Price, NUPL, MVRV Z-Score, Puell Multiple
  * FRED (fredgraph.csv, bez klucza): spread High Yield, CPI r/r, górna granica stóp Fed
Wynik: data/metrics_auto.json (pamięć ostatnich poprawnych odczytów) i scalenie z data/state.json.
Zasada: jeśli źródło nie odpowie, zostaje ostatni poprawny odczyt z jego datą. Nic nie jest zmyślane;
strona sama oznacza odczyt jako nieaktualny, gdy jest za stary.
"""
import csv
import datetime as dt
import io
import json
import math
import os
import sys
import urllib.parse
import urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
DATA = os.path.join(ROOT, "data")
STATE = os.path.join(DATA, "state.json")
CACHE = os.path.join(DATA, "metrics_auto.json")
HIST = os.path.join(DATA, "metrics_hist.json")  # dzienne serie do historii wyceny (bez look-ahead)
HIST_FROM = "2018-02-01"  # od tej daty istnieje też historia Fear & Greed
HSER = {}
UA = "ShouldIBuyBitcoin-static/1.0 (+GitHub Actions)"
CM = "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics"
FRED = "https://fred.stlouisfed.org/graph/fredgraph.csv?id="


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
def realized_price(mcap, mvrv, supply):
    if not (mcap and mvrv and supply) or mvrv <= 0 or supply <= 0:
        return None
    return mcap / mvrv / supply


def nupl(mvrv):
    return None if not mvrv or mvrv <= 0 else 1 - 1 / mvrv


def mvrv_z(mcaps, mvrvs):
    """(kapitalizacja - kapitalizacja zrealizowana) / odchylenie standardowe kapitalizacji z całej historii."""
    pairs = [(m, v) for m, v in zip(mcaps, mvrvs) if m and v and v > 0]
    if len(pairs) < 365:
        return None
    xs = [m for m, _ in pairs]
    mean = sum(xs) / len(xs)
    sd = math.sqrt(sum((x - mean) ** 2 for x in xs) / len(xs))
    m, v = pairs[-1]
    return None if sd <= 0 else (m - m / v) / sd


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
def cm_series(metric):
    """Cała dzienna historia jednej metryki BTC z Coin Metrics Community (stronicowanie)."""
    q = {"assets": "btc", "metrics": metric, "frequency": "1d", "page_size": "10000", "start_time": "2010-07-18"}
    url = CM + "?" + urllib.parse.urlencode(q)
    out = []
    for _ in range(5):
        j = json.loads(get(url))
        for row in j.get("data", []):
            v = row.get(metric)
            out.append((row["time"][:10], float(v) if v not in (None, "") else None))
        url = j.get("next_page_url")
        if not url:
            break
    if not out:
        raise ValueError("pusta odpowiedź " + metric)
    return out


def fred(series_id):
    txt = get(FRED + series_id)
    rows = []
    for r in csv.reader(io.StringIO(txt)):
        if len(r) < 2 or r[0].lower() in ("date", "observation_date"):
            continue
        try:
            rows.append((dt.date.fromisoformat(r[0]), float(r[1])))
        except ValueError:
            continue  # "." = brak odczytu w FRED
    if not rows:
        raise ValueError("brak danych " + series_id)
    return rows


def onchain(out, errors):
    try:
        mc = cm_series("CapMrktCurUSD")
        mv = cm_series("CapMVRVCur")
        sp = cm_series("SplyCur")
    except Exception as e:  # noqa: BLE001 – każdy błąd źródła = zostaje poprzedni odczyt
        errors["coinmetrics"] = str(e)[:200]
        return
    dm, ds = dict(mc), dict(sp)
    HSER["mvrv"] = [(d, round(v, 4) if v else None) for d, v in mv if d >= HIST_FROM]
    common = [d for d, v in mv if v and dm.get(d)]
    if not common:
        errors["coinmetrics"] = "brak wspólnych dat"
        return
    d = common[-1]
    src = "Coin Metrics Community API (obliczenia własne)"
    mvrv = dict(mv)[d]
    out["mvrv"] = {"value": round(mvrv, 3), "date": d, "source": "https://coinmetrics.io/community-network-data/", "note": src}
    rp = realized_price(dm[d], mvrv, ds.get(d))
    if rp:
        out["realizedPrice"] = {"value": round(rp), "date": d, "source": "https://coinmetrics.io/community-network-data/", "note": src}
    n = nupl(mvrv)
    if n is not None:
        out["nupl"] = {"value": round(n, 3), "date": d, "source": "https://coinmetrics.io/community-network-data/", "note": src}
    dmv = dict(mv)
    dates = [x for x, _ in mc if x <= d]
    z = mvrv_z([dm[x] for x in dates], [dmv.get(x) for x in dates])
    if z is not None:
        out["mvrvz"] = {"value": round(z, 2), "date": d, "source": "https://coinmetrics.io/community-network-data/", "note": src}
    try:
        iss = cm_series("IssTotUSD")
        p = puell([v for _, v in iss])
        HSER["puell"] = puell_series(iss, HIST_FROM)
        if p is not None:
            out["puell"] = {"value": round(p, 2), "date": iss[-1][0], "source": "https://coinmetrics.io/community-network-data/", "note": src}
    except Exception as e:  # noqa: BLE001
        errors["coinmetrics_puell"] = str(e)[:200]


def macro(out, errors):
    try:
        hy = fred("BAMLH0A0HYM2")
        d, v = hy[-1]
        out["hySpread"] = {"value": round(v * 100), "date": d.isoformat(), "source": "https://fred.stlouisfed.org/series/BAMLH0A0HYM2"}
    except Exception as e:  # noqa: BLE001
        errors["fred_hy"] = str(e)[:200]
    try:
        cpi = fred("CPIAUCSL")
        y = yoy(cpi)
        if y is not None:
            out["cpi"] = {"value": round(y, 1), "date": cpi[-1][0].isoformat(), "source": "https://fred.stlouisfed.org/series/CPIAUCSL"}
    except Exception as e:  # noqa: BLE001
        errors["fred_cpi"] = str(e)[:200]
    try:
        ff = fred("DFEDTARU")
        tr = trend(ff)
        if tr is not None:
            out["fedTrend"] = {"value": tr, "date": ff[-1][0].isoformat(), "source": "https://fred.stlouisfed.org/series/DFEDTARU"}
    except Exception as e:  # noqa: BLE001
        errors["fred_fed"] = str(e)[:200]


def merge(state, cache):
    """Odczyt automatyczny zastępuje ręczny tylko, gdy jest nowszy albo ręcznego brak."""
    auto = cache.get("metrics", {})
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
    if "--offline" not in sys.argv:
        onchain(fresh, errors)
        macro(fresh, errors)
    cache.setdefault("metrics", {}).update(fresh)  # błąd źródła = zostaje poprzedni poprawny odczyt
    cache["errors"] = errors
    if fresh:
        cache["updated"] = dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()
    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False, indent=1)
    if HSER.get("mvrv") and HSER.get("puell"):
        h = hist_columns(HSER)
        h.update({"source": "Coin Metrics Community API (CC BY-NC 4.0), obliczenia własne", "updated": cache.get("updated")})
        old = load(HIST, {})
        if old.get("fng") and old.get("d0") == h["d0"]:  # kolumnę F&G dopisuje build_daily.py – zachowaj ją
            n = len(h["mvrv"])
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
