#!/usr/bin/env python3
"""Dane do symulatora „co by było gdyby” (podstrona Aplikacja Premium) → nowa/data/compare.json.

Miesięczne ceny (pierwszy dzień notowań w miesiącu) od 2014-01:
  * BTC/USD    – z data/history.json (Bitstamp, budowany przez build_state.py)
  * USD/PLN    – NBP, tabela A (api.nbp.pl, oficjalne i bezpłatne)
  * złoto PLN/g – NBP, ceny złota (api.nbp.pl)
  * S&P 500    – WYŁĄCZONY (SPX_ENABLED = False): brak licencji na dane indeksu; kod Stooq zostaje do ewentualnej licencji
Lokata nie potrzebuje danych – oprocentowanie ustawia użytkownik w symulatorze.
Pobieranie przyrostowe; przy błędzie zostają ostatnie poprawne dane. Tylko biblioteka standardowa.
"""
import csv
import io
import json
import os
import sys
import time
import urllib.request
from datetime import date, datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")
UA = "ShouldIBuyBitcoin/1.0 (+https://aceontheriver43.github.io/ShouldIBuyBitcoin/nowa/)"
START = date(2014, 1, 1)
SPX_ENABLED = False  # patrz docs/LICENSE_AUDIT.md


def p(n):
    return os.path.join(DATA, n)


def get(url, limit=3_000_000):
    last = None
    for i in range(3):
        if i:
            time.sleep(2 * i)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json, text/csv, */*"}), timeout=20) as r:
                return r.read(limit)
        except urllib.error.HTTPError as e:
            last = e
            if e.code == 404:
                return None   # NBP: brak notowań w danym zakresie
            if e.code < 500 and e.code != 429:
                break
        except Exception as e:
            last = e
    raise last


def months(today):
    out, d = [], START
    while d <= today:
        out.append(d.strftime("%Y-%m"))
        d = date(d.year + (d.month == 12), d.month % 12 + 1, 1)
    return out


def first_per_month(pairs):
    """[(YYYY-MM-DD, value)] → {YYYY-MM: pierwsza wartość w miesiącu}"""
    out = {}
    for d, v in sorted(pairs):
        out.setdefault(d[:7], v)
    return out


def nbp_series(kind, need, today, sleep=0.25):
    """Pobiera brakujące miesiące z NBP w zakresach ≤ 90 dni."""
    res = {}
    for m in need:
        y, mo = map(int, m.split("-"))
        a = date(y, mo, 1)
        b = min(a + timedelta(days=12), today)
        if b < a:
            continue
        if kind == "usd":
            url = "https://api.nbp.pl/api/exchangerates/rates/A/USD/%s/%s/?format=json" % (a, b)
        else:
            url = "https://api.nbp.pl/api/cenyzlota/%s/%s/?format=json" % (a, b)
        body = get(url)
        time.sleep(sleep)
        if not body:
            continue
        j = json.loads(body)
        if kind == "usd":
            pairs = [(r["effectiveDate"], r["mid"]) for r in j["rates"]]
        else:
            pairs = [(r["data"], r["cena"]) for r in j]
        res.update(first_per_month(pairs))
    return res


def spx_series():
    for url in ("https://stooq.com/q/d/l/?s=%5Espx&i=m", "https://stooq.pl/q/d/l/?s=%5Espx&i=m"):
        try:
            body = get(url)
            rows = list(csv.DictReader(io.StringIO(body.decode("utf-8", "replace"))))
            vals = {r["Date"][:7]: float(r["Open"]) for r in rows if r.get("Date") and r.get("Open") not in (None, "", "N/D")}
            if len(vals) > 100:
                return vals, url
            print("S&P 500 – nieoczekiwana odpowiedź", url, body[:120], file=sys.stderr)
        except Exception as e:
            print("S&P 500 – błąd", url, type(e).__name__, e, file=sys.stderr)
    return None, None


def build(today=None):
    today = today or datetime.now(timezone.utc).date()
    old = {}
    try:
        old = json.load(open(p("compare.json"), encoding="utf-8"))
    except Exception:
        pass
    ms = months(today)
    cur = today.strftime("%Y-%m")
    prev = {k: dict(zip(old.get("months", []), old.get(k, []))) for k in ("btc_usd", "usdpln", "gold_pln", "spx_usd")}
    status = {}

    # BTC z historii dziennej
    h = json.load(open(p("history.json"), encoding="utf-8"))
    d0 = date.fromisoformat(h["d0"])
    pairs = [((d0 + timedelta(days=i)).isoformat(), c) for i, c in enumerate(h["c"]) if c]
    btc = first_per_month(pairs)
    status["btc"] = {"ok": True, "src": h.get("src", "Bitstamp"), "url": h.get("url")}

    for key, kind, label in (("usdpln", "usd", "NBP tabela A – kurs średni USD"), ("gold_pln", "gold", "NBP – cena złota (1 g, PLN)")):
        have = {m: v for m, v in prev[key].items() if v is not None and m != cur}
        need = [m for m in ms if m not in have]
        try:
            have.update(nbp_series(kind, need, today))
            status[key] = {"ok": True, "src": label, "url": "https://api.nbp.pl/"}
        except Exception as e:
            status[key] = {"ok": False, "src": label, "url": "https://api.nbp.pl/", "error": type(e).__name__}
        prev[key] = have

    # Metodologia 1.1: S&P 500 wyłączony – dane indeksu S&P DJI wymagają licencji, regulamin Stooq nie daje prawa do publikacji.
    spx, url = (spx_series() if SPX_ENABLED else ({}, None))
    if not SPX_ENABLED:
        prev["spx_usd"] = {}
        status["spx"] = {"ok": False, "src": "S&P 500 – wyłączony do czasu uzyskania licencji", "licence": "brak"}
    elif spx:
        prev["spx_usd"] = spx
        status["spx"] = {"ok": True, "src": "Stooq – indeks S&P 500 (^SPX), otwarcie miesiąca", "url": "https://stooq.com/q/?s=%5Espx", "licence": "do potwierdzenia"}
    else:
        status["spx"] = {"ok": False, "src": "Stooq – indeks S&P 500", "url": "https://stooq.com/q/?s=%5Espx", "licence": "do potwierdzenia"}

    out = {"updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "months": ms,
           "btc_usd": [btc.get(m) for m in ms],
           "usdpln": [prev["usdpln"].get(m) for m in ms],
           "gold_pln": [prev["gold_pln"].get(m) for m in ms],
           "spx_usd": [prev["spx_usd"].get(m) for m in ms],
           "status": status,
           "note": "Ceny z pierwszego dnia notowań w miesiącu. Złoto: cena NBP za 1 g w PLN. Bez prowizji, spreadów i podatków."}
    tmp = p("compare.json.tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, p("compare.json"))
    return out


if __name__ == "__main__":
    try:
        o = build()
        for k in ("btc_usd", "usdpln", "gold_pln", "spx_usd"):
            print(k, sum(1 for v in o[k] if v is not None), "/", len(o["months"]))
        print(json.dumps(o["status"], ensure_ascii=False))
    except Exception as e:
        print("BŁĄD compare:", type(e).__name__, e, file=sys.stderr)
    sys.exit(0)
