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
    """Dla ekspertów z @nazwą bez ID kanału zwraca ID z pamięci data/resolved.json.
    Od metodologii 1.1 NIE pobieramy stron youtube.com (regulamin YouTube zabrania automatycznego dostępu
    poza API i RSS). Nowy kanał = wpisz channel_id w site.json ręcznie albo użyj YouTube Data API (klucz)."""
    RESOLVED = os.path.join(DATA, "resolved.json")
    res = load(RESOLVED, {})
    for ex in experts:
        if ex.get("channel_id") or not candidates(ex):  # bez @nazwy = celowo tylko link do strony (np. Lyn Alden)
            continue
        if not any(res.get(h, {}).get("id") for h in candidates(ex)):
            print(f"[kanał] {ex.get('name')}: brak channel_id – uzupełnij ręcznie w site.json")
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


# ---------------- tygodniówka ekspertów: rozdziały i krótki cytat z opisu ----------------
# Nie oglądamy filmów i nie pobieramy napisów (regulamin YouTube). Jedyna treść to słowa autora z oficjalnego RSS:
# rozdziały z minutami (spis treści filmu) i jedno zdanie opisu jako cytat z linkiem. Reklamy i formułki odpadają.
WEEK_DAYS, MAX_CH, QUOTE = 15, 12, 220
CH_RE = re.compile(r"^\W*((?:\d{1,2}:)?\d{1,2}:\d{2})\W+(.{2,})$")
CH_SKIP = re.compile(r"^(wst[ęe]p|intro\w*|outro|start|pocz[ąa]tek|zako[ńn]czenie|koniec|powitanie|podsumowanie|conclusion|summary|вступление|введение|итоги?)\W*$", re.I)
AD_RE = re.compile(r"https?:|www\.|@|\bkod\b|rabat|bonus|promo|reklam|partner|sponsor|afiliac|affiliate|referral|discord|telegram|instagram|patreon|newsletter|kurs\b|szkoleni|rejestr|sign up|join |giveaway|konkurs|zni[żz]k|"
                   r"skorzystaj|kup(isz|uj)?\b|darmow|dost[ęe]p do|subskryb|subscribe|подпи|скидк|disclaimer|financial advice|porad|rekomendacj|ryzyk|scam|fake|kontakt|charytatyw|apartament|zapraszam|do[łl][ąa]cz|zagra[ńn]|pifagor\.|discount|my link|trading fees|special offers|fill out|(?<!\w)uid(?!\w)|prize", re.I)
TOPICS = (("bottom", r"do[łl]e?k|(?<!\w)dno|(?<!\w)dna(?!\w)|bottom|(?<!\w)дно"), ("top", r"szczyt|(?<!\w)ath(?!\w)|all.time high|market top|cycle top"),
          ("bear", r"bess[ayęą]|bear market|медвеж"), ("bull", r"hoss[ayęą]|bull ?(market|run)|бычь"),
          ("fed", r"(?<!\w)fed(?!\w)|fomc|powell|st[óo]p(y|ach|ami)? proc|rate (cut|hike)|interest rate"), ("etf", r"(?<!\w)etf"),
          ("alts", r"altcoin|(?<!\w)alt[yóa]?w?(?!\w)|альт"), ("eth", r"ethereum|(?<!\w)eth(?!\w)"), ("stocks", r"s&p|nasdaq|gie[łl]d[aęzy]|akcj[ei]|stock market"),
          ("gold", r"z[łl]ot(o|a|em)(?!\w)|(?<!\w)gold(?!\w)"), ("quantum", r"kwantow|quantum"), ("law", r"(?<!\w)mica(?!\w)|ustaw[aęy]|regulacj|regulation|(?<!\w)sec(?!\w)"))
TOPIC_RE = [(k, re.compile(r, re.I)) for k, r in TOPICS]


def chapters(desc):
    out = []
    for line in re.split(r"\r\n|\r|\n", desc or ""):
        m = CH_RE.match(line.strip())
        if not m:
            continue
        sec = 0
        for part in m[1].split(":"):
            sec = sec * 60 + int(part)
        out.append([sec, m[2].strip()[:90]])
    if len(out) < 3 or [c[0] for c in out] != sorted({c[0] for c in out}):  # YouTube uznaje rozdziały od trzech, rosnąco
        return []
    out = [c for c in out if c[0] or not re.match(r"wst[ęe]p|intro", c[1], re.I)]
    return [c for c in out if not CH_SKIP.match(c[1]) and not AD_RE.search(c[1])][:MAX_CH]


def quote(desc):
    """Pierwsze zdanie opisu, które wygląda na treść filmu. Lepiej nic niż reklama."""
    for line in re.split(r"\r\n|\r|\n", desc or "")[:8]:
        s = line.strip(" -–—*\t")
        if len(s) < 60 or s[0] == "#" or s[-1] == ":" or AD_RE.search(s) or CH_RE.match(s) or not re.match(r"\w", s):
            continue
        if len(s) <= QUOTE:
            return s
        cut = max([m.end() for m in re.finditer(r"(?<!\b[A-Z])[.?!](?=\s)", s[:QUOTE])] or [0])  # kropka w „U.S.” nie kończy zdania
        return s[:cut] if cut > 50 else s[: s.rfind(" ", 0, QUOTE)] + "…"
    return ""


def topics(video):
    text = " \n ".join([video["t"]] + [c[1] for c in video.get("c", [])])
    return [k for k, r in TOPIC_RE if r.search(text)]


def build_week(old, fetched, experts, channels, px):
    """fetched: {klucz: [filmy z RSS]}. Kanał, którego nie udało się pobrać, zachowuje poprzednie wpisy."""
    keep = {e["key"] for e in experts if e.get("key")}
    vids = {v["id"]: v for v in old.get("videos", []) if v.get("k") in keep}
    for key, items in fetched.items():
        for it in items:
            v = {"id": it["id"], "k": key, "t": it["title"], "p": it["published"], "u": it["url"]}
            if it["short"]:
                v["s"] = 1
            else:
                v["c"], v["q"] = chapters(it.get("raw")), quote(it.get("raw"))
                v["l"] = sorted({x for s in [it["title"]] + [c[1] for c in v["c"]] for x in levels_in(s)})
                v["o"] = topics(v)
            vids[v["id"]] = v
    cut, fresh = now() - dt.timedelta(days=WEEK_DAYS), []
    for v in vids.values():
        try:
            if dt.datetime.fromisoformat(v["p"]) >= cut:
                fresh.append(v)
        except ValueError:
            pass
    seen = {}
    for v in fresh:  # to samo zdanie pod wieloma filmami to formułka, nie treść
        if v.get("q"):
            seen[(v["k"], v["q"])] = seen.get((v["k"], v["q"]), 0) + 1
    for v in fresh:
        if seen.get((v["k"], v.get("q")), 0) > 1:
            v["q"] = ""
    fresh = [{a: b for a, b in v.items() if b or a in ("id", "k", "t", "p", "u")} for v in fresh]
    ex = [{"k": e["key"], "n": e["name"], "r": 1 if e.get("recommended") else 0, "st": (channels.get(e["key"]) or {}).get("status", "link"),
           "sl": e.get("stance_label") or "", "sd": e.get("stance_date") or "", "sb": e.get("stance_bottom") or "", "ss": e.get("stance_src") or ""}
          for e in experts if e.get("key")]
    return {"updated": iso(now()), "px": px, "experts": ex, "videos": sorted(fresh, key=lambda v: v["p"], reverse=True)}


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
                      "levels": levels_in(title),
                      "raw": e.findtext("m:group/m:description", "", NS) or ""})  # tylko do build_week, nie trafia do state.json
    return (root.findtext("a:title", "", NS) or "").strip(), items


def refresh_feeds(prev, experts, fetched=None):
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
            title, items = parse(get("https://www.youtube.com/feeds/videos.xml?channel_id=" + cid))
            if title and not name_match(ex.get("name"), title):
                print(f"[youtube:{key}] nazwa kanału w RSS: {title} (w katalogu: {ex.get('name')})")
        except Exception as e:  # noqa: BLE001
            chs[key] = {"status": "error", "error": str(e)[:200],
                        "last_ok": prev.get("channels", {}).get(key, {}).get("last_ok", "")}
            print(f"[youtube:{key}] błąd: {e}", file=sys.stderr)
            continue
        if fetched is not None:
            fetched[key] = [dict(it) for it in items]
        new = 0
        for it in items[:PER_CHANNEL]:
            it.pop("raw", None)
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


def main():
    site = load(os.path.join(DATA, "site.json"), {})
    static = load(os.path.join(DATA, "static.json"), {})
    old = load(STATE, {})
    cache_path = os.path.join(DATA, "market_cache.json")
    market = refresh_market(load(cache_path, {}) or old.get("_market", {}), static)
    market = refresh_chain(market)
    hist = refresh_history(market.setdefault("status", {}))
    res = resolve_handles(site.get("experts", []))
    all_ex = with_resolved(site.get("experts", []), res)
    fetched = {}
    feeds = refresh_feeds(old.get("feeds", {}), all_ex, fetched)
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
    week_path = os.path.join(DATA, "week.json")
    week = build_week(load(week_path, {}), fetched, experts, feeds["channels"], (market.get("price") or {}).get("usd"))
    with open(week_path, "w", encoding="utf-8") as f:
        json.dump(week, f, ensure_ascii=False, separators=(",", ":"))
    tmp = STATE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, STATE)
    print("OK", state["generated"], "cena:", (market.get("price") or {}).get("usd"), "filmy:", len(feeds["videos"]))


if __name__ == "__main__":
    main()
