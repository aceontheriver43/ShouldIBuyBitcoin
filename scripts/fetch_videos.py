#!/usr/bin/env python3
"""Pobiera najnowsze filmy obserwowanych twórców z oficjalnych kanałów RSS YouTube.

Nie wymaga klucza API. Zapisuje wyłącznie metadane (tytuł, data, link, opis autora),
bez treści filmu i bez zgadywania prognoz.

Użycie:
    python3 scripts/fetch_videos.py                 # pobiera z YouTube, zapisuje data/videos_auto.json
    python3 scripts/fetch_videos.py --from-dir DIR  # czyta pliki DIR/<channel_id>.xml (testy, offline)
"""
import argparse
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHANNELS = os.path.join(ROOT, "data", "channels.json")
OUT = os.path.join(ROOT, "data", "videos_auto.json")
FEED = "https://www.youtube.com/feeds/videos.xml?channel_id={}"
NS = {
    "a": "http://www.w3.org/2005/Atom",
    "yt": "http://www.youtube.com/xml/schemas/2015",
    "media": "http://search.yahoo.com/mrss/",
}
PER_CHANNEL = 10          # ile filmów na kanał trzymamy
MAX_AGE_DAYS = 120        # starsze wpisy wypadają z listy
UA = "btc-dashboard-feed/1.0 (+RSS reader)"

URL_RE = re.compile(r"https?://\S+")
# poziomy cen w tytule, np. 38K, 40 000$, $70,000, 41 250 USD
LEVEL_RE = re.compile(
    r"(?<![\w.,])\$?\s?(\d{1,3}(?:[  .,]\d{3})+|\d{2,3}(?:[.,]\d)?\s?[kK])\s?(?:\$|USD|usd)?(?![\w%])"
)


def now_iso():
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()


def clean_desc(text, limit=260):
    """Pierwsze sensowne zdania opisu autora: bez linków, hashtagów i linii reklamowych."""
    out = []
    for line in (text or "").splitlines():
        s = line.strip()
        if not s or s.startswith("#") or s in "-–—":
            continue
        if URL_RE.search(s) or re.match(r"^[-=_*·•]{5,}$", s):
            continue
        low = s.lower()
        if any(k in low for k in ("reklama", "afiliac", "discord", "zarejestruj", "kod rabat", "subskryb", "dołącz do")):
            continue
        out.append(s)
        if sum(len(x) for x in out) > limit:
            break
    joined = " ".join(out)
    return (joined[: limit - 1] + "…") if len(joined) > limit else joined


def levels_in(title):
    found = []
    for m in LEVEL_RE.finditer(title or ""):
        raw = m.group(1)
        if re.search(r"[kK]$", raw):
            val = float(raw[:-1].strip().replace(",", ".")) * 1000
        else:
            val = float(re.sub(r"[  .,]", "", raw))
        if 1000 <= val <= 10_000_000:
            found.append(int(val))
    return found


def parse_feed(xml_text, ch):
    root = ET.fromstring(xml_text)
    items = []
    for e in root.findall("a:entry", NS):
        vid = e.findtext("yt:videoId", default="", namespaces=NS)
        title = e.findtext("a:title", default="", namespaces=NS)
        link_el = e.find("a:link[@rel='alternate']", NS)
        url = link_el.get("href") if link_el is not None else f"https://www.youtube.com/watch?v={vid}"
        group = e.find("media:group", NS)
        desc = group.findtext("media:description", default="", namespaces=NS) if group is not None else ""
        stats = group.find("media:community/media:statistics", NS) if group is not None else None
        thumb = group.find("media:thumbnail", NS) if group is not None else None
        items.append({
            "id": vid,
            "channel": ch["key"],
            "author": ch["name"],
            "lang": ch["lang"],
            "priority": ch["priority"],
            "title": title,
            "published": e.findtext("a:published", default="", namespaces=NS),
            "updated": e.findtext("a:updated", default="", namespaces=NS),
            "url": url,
            "short": "/shorts/" in url,
            "views": int(stats.get("views")) if stats is not None and stats.get("views", "").isdigit() else None,
            "thumb": thumb.get("url") if thumb is not None else None,
            "desc": clean_desc(desc),
            "levels": levels_in(title),
            "status": "metadane",  # treść filmu nie jest analizowana automatycznie
        })
    return items


def fetch(url, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=20) as r:
                return r.read().decode("utf-8")
        except (urllib.error.URLError, TimeoutError) as ex:  # ponów z wydłużającą się przerwą
            last = ex
            time.sleep(2 ** i)
    raise last


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--from-dir")
    ap.add_argument("--out", default=OUT)
    ap.add_argument("--now")
    args = ap.parse_args(argv)

    channels = json.load(open(CHANNELS, encoding="utf-8"))["channels"]
    try:
        prev = json.load(open(args.out, encoding="utf-8"))
    except (OSError, ValueError):
        prev = {"videos": []}
    prev_by_id = {v["id"]: v for v in prev.get("videos", [])}
    stamp = args.now or now_iso()

    videos, status = [], []
    for ch in channels:
        try:
            if args.from_dir:
                xml_text = open(os.path.join(args.from_dir, ch["id"] + ".xml"), encoding="utf-8").read()
            else:
                xml_text = fetch(FEED.format(ch["id"]))
            items = parse_feed(xml_text, ch)[:PER_CHANNEL]
            for it in items:
                it["first_seen"] = prev_by_id.get(it["id"], {}).get("first_seen", stamp)
            videos += items
            status.append({"key": ch["key"], "ok": True, "count": len(items), "checked": stamp})
        except Exception as ex:  # kanał chwilowo niedostępny: zachowaj poprzednie wpisy
            kept = [v for v in prev.get("videos", []) if v.get("channel") == ch["key"]]
            videos += kept
            status.append({"key": ch["key"], "ok": False, "error": str(ex)[:200], "count": len(kept), "checked": stamp})
            print(f"[warn] {ch['name']}: {ex}", file=sys.stderr)

    cutoff = dt.datetime.fromisoformat(stamp) - dt.timedelta(days=MAX_AGE_DAYS)
    seen, uniq = set(), []
    for v in sorted(videos, key=lambda v: v["published"], reverse=True):
        if v["id"] in seen:
            continue
        try:
            if dt.datetime.fromisoformat(v["published"]) < cutoff:
                continue
        except ValueError:
            pass
        seen.add(v["id"])
        uniq.append(v)

    new_ids = [v["id"] for v in uniq if v["id"] not in prev_by_id]
    out = {"updated": stamp, "source": "YouTube RSS (oficjalne kanały)", "channels": status, "videos": uniq}
    # zapisuj tylko przy realnej zmianie listy/statusów (bez szumu w historii git)
    def core(d):
        return json.dumps([[v["id"], v["title"]] for v in d.get("videos", [])] +
                          [[c["key"], c["ok"]] for c in d.get("channels", [])], ensure_ascii=False)
    if core(prev) == core(out) and prev.get("updated"):
        print("bez zmian")
        return 0
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(f"zapisano {len(uniq)} filmów, nowe: {len(new_ids)}")
    if not any(c["ok"] for c in status):
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
