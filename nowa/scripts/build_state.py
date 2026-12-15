#!/usr/bin/env python3
"""Buduje nowa/data/state.json dla wersji GitHub Pages.

Odpowiednik WP-Cron z wtyczki WordPress: pobiera darmowe dane (alternative.me,
NBP, kanały RSS YouTube), łączy je z treściami z data/site.json i zapisuje jeden
plik, który czyta strona. Bez kluczy API, bez płatnych usług.
Przy błędzie źródła zostają ostatnie poprawne dane (z datą), a status = błąd.
"""
import datetime as dt
import html as htmlmod
import json
import os
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
DATA = os.path.join(ROOT, "data")
STATE = os.path.join(DATA, "state.json")
PER_CHANNEL = 8
MAX_AGE_DAYS = 120
UA = "ShouldIBuyBitcoin-static/1.0 (+GitHub Actions)"
NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015",
      "m": "http://search.yahoo.com/mrss/"}


def now():
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0)


def iso(t):
    return t.isoformat()


def get(url, limit=3_000_000):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=15) as r:
        return r.read(limit)


def load(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def ok(status, src):
    status[src] = {"ok": True, "last_ok": iso(now())}


def fail(status, src, err):
    prev = status.get(src, {})
    status[src] = {"ok": False, "last_ok": prev.get("last_ok", ""), "error": str(err)[:200]}
    print(f"[{src}] błąd: {err}", file=sys.stderr)


# ---------------- rynek ----------------
def refresh_market(m, static):
    st = m.setdefault("status", {})
    try:
        j = json.loads(get("https://api.alternative.me/v2/ticker/?limit=100&convert=USD&structure=array"))
        coins, btc = {}, None
        for c in j.get("data", []):
            q = (c.get("quotes") or {}).get("USD") or {}
            if not c.get("symbol") or q.get("price") is None:
                continue
            sym = re.sub(r"[^A-Za-z0-9]", "", c["symbol"]).upper()
            coins[sym] = [float(q["price"]), str(c.get("name", ""))[:60]]
            if sym == "BTC":
                btc = (c, q)
        if not btc or coins["BTC"][0] <= 0:
            raise ValueError("Brak BTC w odpowiedzi")
        c, q = btc
        price = coins["BTC"][0]
        m["price"] = {"usd": price, "chg24": q.get("percentage_change_24h"),
                      "at": iso(dt.datetime.fromtimestamp(int(c.get("last_updated") or now().timestamp()), dt.timezone.utc)),
                      "src": "alternative.me"}
        m["coins"] = coins
        day = now().date().isoformat()
        hist = dict(m.get("hist") or [])
        hist[day] = round(price, 2)
        m["hist"] = sorted(hist.items())[-1500:]
        ath = m.get("ath") or static.get("ath")
        if not ath or price > float(ath["value"]):
            ath = {"value": round(price, 2), "date": day,
                   "source": "alternative.me (odczyt co 3 h; szczyt śróddzienny może być wyższy)"}
        m["ath"] = ath
        ok(st, "price")
    except Exception as e:  # noqa: BLE001 – każde źródło może zawieść, strona ma działać dalej
        fail(st, "price", e)

    try:
        j = json.loads(get("https://api.alternative.me/fng/?limit=30"))
        d = j["data"]
        m["fng"] = {"value": int(d[0]["value"]),
                    "at": dt.datetime.fromtimestamp(int(d[0]["timestamp"]), dt.timezone.utc).date().isoformat(),
                    "hist": [[dt.datetime.fromtimestamp(int(x["timestamp"]), dt.timezone.utc).date().isoformat(), int(x["value"])]
                             for x in reversed(d)]}
        ok(st, "fng")
    except Exception as e:  # noqa: BLE001
        fail(st, "fng", e)

    try:
        j = json.loads(get("https://api.nbp.pl/api/exchangerates/tables/A/?format=json"))
        fx = {"date": j[0]["effectiveDate"]}
        for r in j[0]["rates"]:
            if r["code"] in ("USD", "EUR"):
                fx[r["code"]] = float(r["mid"])
        if not fx.get("USD") or not fx.get("EUR"):
            raise ValueError("Brak USD/EUR w tabeli NBP")
        m["fx"] = fx
        ok(st, "fx")
    except Exception as e:  # noqa: BLE001
        fail(st, "fx", e)
    return m


def public_market(m):
    out = {k: m.get(k) for k in ("price", "fng", "fx", "ath")}
    out["coins"] = m.get("coins", {})
    out["hist"] = m.get("hist", [])
    out["status"] = {s: {"ok": bool(m.get("status", {}).get(s, {}).get("ok")),
                         "last_ok": m.get("status", {}).get(s, {}).get("last_ok", "")} for s in ("price", "fng", "fx")}
    if len(out["hist"]) >= 200:
        last = [v for _, v in out["hist"][-200:]]
        out["ma200d_own"] = {"value": round(sum(last) / 200, 2), "date": now().date().isoformat()}
    return out


# ---------------- historia dzienna (Bitstamp) ----------------
HIST_START = dt.date(2011, 8, 18)


def bitstamp(start_ts, limit=1000):
    url = f"https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=86400&limit={limit}&start={int(start_ts)}"
    j = json.loads(get(url, 5_000_000))
    out = {}
    for r in j["data"]["ohlc"]:
        d = dt.datetime.fromtimestamp(int(r["timestamp"]), dt.timezone.utc).date()
        out[d] = float(r["close"])
    return out


def refresh_history(status):
    """Dzienne ceny zamknięcia BTC/USD (00:00 UTC) z publicznego API Bitstamp, od 18.08.2011."""
    HIST = os.path.join(DATA, "history.json")
    h = load(HIST, {})
    closes = {}
    if h.get("d0") and h.get("c"):
        d0 = dt.date.fromisoformat(h["d0"])
        for i, v in enumerate(h["c"]):
            if v is not None:
                closes[d0 + dt.timedelta(days=i)] = v
    try:
        start = max(closes) - dt.timedelta(days=5) if closes else HIST_START
        today = now().date()
        while start <= today:
            ts = dt.datetime(start.year, start.month, start.day, tzinfo=dt.timezone.utc).timestamp()
            got = bitstamp(ts)
            if not got:
                break
            closes.update(got)
            nxt = max(got) + dt.timedelta(days=1)
            if nxt <= start:
                break
            start = nxt
        # dzisiejsza świeca jest niepełna – nie zapisujemy jej jako zamknięcia
        closes.pop(today, None)
        d0, d1 = min(closes), max(closes)
        arr = []
        for i in range((d1 - d0).days + 1):
            v = closes.get(d0 + dt.timedelta(days=i))
            arr.append(round(v, 2) if v is not None else None)
        out = {"src": "Bitstamp BTC/USD, dzienne zamknięcie 00:00 UTC", "url": "https://www.bitstamp.net/api/",
               "d0": d0.isoformat(), "d1": d1.isoformat(), "updated": iso(now()), "c": arr}
        tmp = HIST + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(out, f, separators=(",", ":"))
        os.replace(tmp, HIST)
        ok(status, "history")
        return out
    except Exception as e:  # noqa: BLE001
        fail(status, "history", e)
        return h


def averages(h):
    """Średnia 200-dniowa i 200-tygodniowa (1400 dni) z dziennych zamknięć."""
    vals = [v for v in (h.get("c") or []) if v is not None]
    out = {}
    if len(vals) >= 200:
        out["ma200d"] = {"value": round(sum(vals[-200:]) / 200, 2), "date": h["d1"], "source": h.get("src", "")}
    if len(vals) >= 1400:
        out["ma200w"] = {"value": round(sum(vals[-1400:]) / 1400, 2), "date": h["d1"], "source": h.get("src", "")}
    return out


# ---------------- blockchain: wysokość bloku (halving) ----------------
def refresh_chain(m):
    st = m.setdefault("status", {})
    try:
        height = int(get("https://mempool.space/api/blocks/tip/height", 100).decode().strip())
        adj = json.loads(get("https://mempool.space/api/v1/difficulty-adjustment", 100_000))
        avg = float(adj.get("timeAvg", 600000)) / 1000
        if not (800000 < height < 5_000_000) or not (300 < avg < 1200):
            raise ValueError("Nieprawidłowe dane bloku")
        m["chain"] = {"height": height, "avg_block_sec": round(avg, 1), "at": iso(now()), "src": "mempool.space"}
        ok(st, "chain")
    except Exception as e:  # noqa: BLE001
        fail(st, "chain", e)
    return m


# ---------------- weryfikacja kanałów YouTube (@nazwa → ID) ----------------


def _words(t):
    return {w for w in re.findall(r"[a-z0-9ąćęłńóśźż]+", (t or "").lower()) if len(w) >= 3}


def name_match(expected, title):
    """Czy tytuł kanału z RSS pasuje do nazwy z katalogu (chroni przed cudzym kanałem o podobnym @)."""
    a, b = _words(expected), _words(title)
    if a & b:
        return True
    ja, jb = "".join(sorted(a)), re.sub(r"[^a-z0-9]", "", (title or "").lower())
    return bool(jb) and any(w in jb for w in a if len(w) >= 5) or bool(ja) and jb in ja


def candidates(ex):
    out = []
    for h in [ex.get("handle")] + list(ex.get("handle_alt") or []):
        if h and re.match(r"^@[\w.\-]{3,60}$", h) and h not in out:
            out.append(h)
    return out


def resolve_handles(experts):
    """Dla ekspertów z @nazwą bez ID kanału: odczytuje ID ze strony kanału, sprawdza RSS i zgodność nazwy.
    Wynik w data/resolved.json (udane sprawdzenie ważne 30 dni, nieudane 3 dni)."""
    RESOLVED = os.path.join(DATA, "resolved.json")
    res = load(RESOLVED, {})
    for ex in experts:
        if ex.get("channel_id"):
            continue
        for h in candidates(ex):
            prev = res.get(h, {})
            fresh = prev.get("checked") and (now() - dt.datetime.fromisoformat(prev["checked"])).days < (30 if prev.get("id") else 3)
            if not fresh:
                rec = {"checked": iso(now()), "id": "", "title": "", "error": ""}
                try:
                    html = get("https://www.youtube.com/" + h, 3_000_000).decode("utf-8", "replace")
                    m = (re.search(r'<link rel="canonical" href="https://www\.youtube\.com/channel/(UC[\w-]{22})"', html)
                         or re.search(r'"externalId":"(UC[\w-]{22})"', html)
                         or re.search(r'"channelId":"(UC[\w-]{22})"', html))
                    if not m:
                        raise ValueError("Nie znaleziono ID kanału")
                    title, items = parse(get("https://www.youtube.com/feeds/videos.xml?channel_id=" + m.group(1)))
                    rec.update({"id": m.group(1), "title": title, "videos": len(items)})
                except Exception as e:  # noqa: BLE001
                    rec["error"] = str(e)[:200]
                res[h] = prev = rec
                print(f"[kanał] {ex.get('name')} {h} → {rec.get('id') or 'BRAK'} „{rec.get('title', '')}” {rec.get('error', '')}")
            if prev.get("id") and name_match(ex.get("name"), prev.get("title")):
                break
    with open(RESOLVED, "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=1)
    return res


def with_resolved(experts, res):
    out = []
    for e in experts:
        e = dict(e)
        if not e.get("channel_id"):
            for h in candidates(e):
                r = res.get(h, {})
                if r.get("id") and name_match(e.get("name"), r.get("title")):
                    e.update({"channel_id": r["id"], "handle": h, "yt_title": r.get("title", ""), "verified": True})
                    break
        e.pop("handle_alt", None)
        out.append(e)
    return out


# ---------------- YouTube RSS ----------------
SKIP = ("reklama", "afiliac", "discord", "zarejestruj", "kod rabat", "subskryb", "dołącz do", "sponsor", "referral")


def clean_desc(text, limit=260):
    out, n = [], 0
    for line in re.split(r"\r\n|\r|\n", text or ""):
        s = line.strip()
        if not s or s[0] == "#" or re.search(r"https?://", s, re.I) or re.match(r"^[-=_*·•]{5,}$", s):
            continue
        if any(k in s.lower() for k in SKIP):
            continue
        out.append(s)
        n += len(s)
        if n > limit:
            break
    j = " ".join(out)
    return j[: limit - 1] + "…" if len(j) > limit else j


LEVEL_RE = re.compile(r"(?<![\w.,])\$?\s?(\d{1,3}(?:[  .,]\d{3})+|\d{2,3}(?:[.,]\d)?\s?[kK])\s?(?:\$|USD|usd)?(?![\w%])(?!\s?(?:coins?|monet|osób|subs|views|wyświetl))", re.I)


def levels_in(title):
    found = []
    for raw in LEVEL_RE.findall(title or ""):
        if raw[-1] in "kK":
            val = float(raw[:-1].strip().replace(",", ".")) * 1000
        else:
            val = float(re.sub(r"[  .,]", "", raw))
        if 1000 <= val <= 10_000_000:
            found.append(int(val))
    return found


def parse(xml):
    root = ET.fromstring(xml)  # ElementTree nie pobiera zewnętrznych encji
    items = []
    for e in root.findall("a:entry", NS):
        vid = (e.findtext("yt:videoId", "", NS) or "").strip()
        if not re.match(r"^[A-Za-z0-9_-]{6,20}$", vid):
            continue
        url = ""
        for link in e.findall("a:link", NS):
            if link.get("rel") == "alternate":
                url = link.get("href", "")
        if not re.match(r"^https://(www\.)?youtube\.com/", url):
            url = "https://www.youtube.com/watch?v=" + vid
        title = (e.findtext("a:title", "", NS) or "").strip()
        items.append({"id": vid, "title": title, "published": e.findtext("a:published", "", NS),
                      "url": url, "short": "/shorts/" in url,
                      "desc": "",  # opisów filmów nie publikujemy (cudze teksty, często z reklamami giełd)
                      "levels": levels_in(title)})
    return (root.findtext("a:title", "", NS) or "").strip(), items


def refresh_feeds(prev, experts):
    vids = {v["id"]: v for v in prev.get("videos", [])}
    chs, keys, t = {}, set(), iso(now())
    for ex in experts:
        if ex.get("enabled") is False or not ex.get("key"):
            continue
        key = ex["key"]
        keys.add(key)
        cid = ex.get("channel_id") or ""
        if not re.match(r"^UC[A-Za-z0-9_-]{22}$", cid):
            chs[key] = {"status": "link"}
            continue
        try:
            _, items = parse(get("https://www.youtube.com/feeds/videos.xml?channel_id=" + cid))
        except Exception as e:  # noqa: BLE001
            chs[key] = {"status": "error", "error": str(e)[:200],
                        "last_ok": prev.get("channels", {}).get(key, {}).get("last_ok", "")}
            print(f"[youtube:{key}] błąd: {e}", file=sys.stderr)
            continue
        new = 0
        for it in items[:PER_CHANNEL]:
            it["channel"] = key
            if it["id"] in vids:
                it["first_seen"] = vids[it["id"]].get("first_seen", t)
            else:
                it["first_seen"] = t
                new += 1
            vids[it["id"]] = it
        chs[key] = {"status": "auto", "last_ok": t, "new": new}
    cut = now() - dt.timedelta(days=MAX_AGE_DAYS)

    def fresh(v):
        try:
            return dt.datetime.fromisoformat(v["published"]) >= cut
        except ValueError:
            return False

    out, per = [], {}
    for v in sorted(vids.values(), key=lambda v: v["published"], reverse=True):
        if v["channel"] in keys and fresh(v):
            per[v["channel"]] = per.get(v["channel"], 0) + 1
            if per[v["channel"]] <= PER_CHANNEL:
                out.append(v)
    return {"updated": t, "channels": chs, "videos": out}



ABOUT_RE = (re.compile(r'<meta name="description" content="([^"]{20,2000})"'),
            re.compile(r'<meta property="og:description" content="([^"]{20,2000})"'))


def about_text(html_src):
    """Opis kanału – słowa autora z jego strony YouTube (bez linków i reklam)."""
    for rx in ABOUT_RE:
        m = rx.search(html_src)
        if m and "Share your videos with friends" not in m.group(1):
            txt = htmlmod.unescape(m.group(1))
            txt = "\n".join(x for x in re.split(r"(?<=[.!?])\s+|\n", txt) if not re.search(r"t\.me/|telegram|whatsapp|@\w|scam|wallets? &|\bad(s|vert)", x, re.I))
            return clean_desc(txt, 400)
    return ""


def fetch_about(experts, max_fetch=30):
    """Opis kanału każdego eksperta z ID kanału. Pamięć podręczna data/about.json (udane 14 dni, nieudane 3 dni)."""
    path = os.path.join(DATA, "about.json")
    res, n = load(path, {}), 0
    for ex in experts:
        cid = ex.get("channel_id")
        if not cid or not re.match(r"^UC[\w-]{22}$", cid):
            continue
        prev = res.get(cid, {})
        age = (now() - dt.datetime.fromisoformat(prev["checked"])).days if prev.get("checked") else 999
        if age < (14 if prev.get("desc") else 3) or n >= max_fetch:
            continue
        n += 1
        rec = {"checked": iso(now()), "desc": "", "error": ""}
        try:
            rec["desc"] = about_text(get("https://www.youtube.com/channel/" + cid + "/about", 3_000_000).decode("utf-8", "replace"))
            if not rec["desc"]:
                rec["error"] = "Brak opisu kanału"
        except Exception as e:  # noqa: BLE001
            rec["error"] = str(e)[:200]
            rec["desc"] = prev.get("desc", "")
        res[cid] = rec
    with open(path, "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=1)
    out = []
    for ex in experts:
        ex = dict(ex)
        r = res.get(ex.get("channel_id") or "", {})
        if r.get("desc"):
            ex["channel_desc"], ex["channel_desc_date"] = r["desc"], r["checked"][:10]
        out.append(ex)
    return out


def main():
    site = load(os.path.join(DATA, "site.json"), {})
    static = load(os.path.join(DATA, "static.json"), {})
    old = load(STATE, {})
    cache_path = os.path.join(DATA, "market_cache.json")
    market = refresh_market(load(cache_path, {}) or old.get("_market", {}), static)
    market = refresh_chain(market)
    hist = refresh_history(market.setdefault("status", {}))
    res = resolve_handles(site.get("experts", []))
    all_ex = fetch_about(with_resolved(site.get("experts", []), res))
    feeds = refresh_feeds(old.get("feeds", {}), all_ex)
    experts = [{k: v for k, v in e.items() if k != "enabled"} for e in all_ex if e.get("enabled") is not False]
    pub = public_market(market)
    pub.update(averages(hist))
    pub["chain"] = market.get("chain")
    pub["history"] = {"d0": hist.get("d0"), "d1": hist.get("d1"), "src": hist.get("src"), "updated": hist.get("updated")}
    for s_ in ("chain", "history"):
        pub["status"][s_] = {"ok": bool(market["status"].get(s_, {}).get("ok")), "last_ok": market["status"].get(s_, {}).get("last_ok", "")}
    state = {
        "generated": iso(now()),
        "market": pub,
        "feeds": feeds,
        "experts": experts,
        "notes": site.get("notes", []),
        "metrics": site.get("metrics", []),
        "academy": site.get("academy", []),
        "texts": site.get("texts", {}),
        "thumbs": bool(site.get("thumbs")),
    }
    with open(cache_path, "w", encoding="utf-8") as f:  # pełna historia do kolejnych uruchomień (nie dla przeglądarki)
        json.dump(market, f, ensure_ascii=False, separators=(",", ":"))
    tmp = STATE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, STATE)
    print("OK", state["generated"], "cena:", (market.get("price") or {}).get("usd"), "filmy:", len(feeds["videos"]))


if __name__ == "__main__":
    main()
