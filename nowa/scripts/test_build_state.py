"""Testy skryptu build_state.py bez internetu (odpowiedzi podstawione)."""
import json
import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_state as b  # noqa: E402

FEED = """<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/">
<title>Kanał</title>
<entry><yt:videoId>abcDEF12345</yt:videoId><title>BTC 40K czy $70,000?</title><link rel="alternate" href="https://www.youtube.com/watch?v=abcDEF12345"/>
<published>{pub}</published><media:group><media:description>Opis filmu
#hashtag
https://link.example
Kod rabatowy tutaj</media:description></media:group></entry>
<entry><yt:videoId>bad id!</yt:videoId><title>x</title><published>{pub}</published></entry>
</feed>"""


def fake_get(fail=()):
    def g(url, limit=0):
        if any(f in url for f in fail):
            raise OSError("timeout (test)")
        if "v2/ticker" in url:
            return json.dumps({"data": [{"symbol": "BTC", "name": "Bitcoin", "last_updated": 1797000000,
                                         "quotes": {"USD": {"price": 46740.0, "percentage_change_24h": -2.35}}},
                                        {"symbol": "ETH", "name": "Ethereum", "quotes": {"USD": {"price": 1443.6}}}]}).encode()
        if "fng" in url:
            return json.dumps({"data": [{"value": "6", "timestamp": "1797206400"}, {"value": "7", "timestamp": "1797120000"}]}).encode()
        if "nbp.pl" in url:
            return json.dumps([{"effectiveDate": "2026-12-11", "rates": [{"code": "USD", "mid": 4.13}, {"code": "EUR", "mid": 4.48}]}]).encode()
        if "bitstamp.net" in url:
            import re as _re
            st = int(_re.search(r"start=(\d+)", url).group(1))
            last = int(b.now().timestamp()) // 86400 * 86400
            rows = [{"timestamp": str(t), "close": str(100 + (t // 86400) % 50)} for t in range(st - st % 86400, min(last, st + 1000 * 86400), 86400)]
            return json.dumps({"data": {"pair": "BTC/USD", "ohlc": rows}}).encode()
        if "blocks/tip/height" in url:
            return b"928000"
        if "difficulty-adjustment" in url:
            return json.dumps({"timeAvg": 598000}).encode()
        if "/about" in url:
            return '<meta name="description" content="Analizy rynku Bitcoina &amp; edukacja. Subskrybuj kanał! Zobacz https://x.y">'.encode()
        if "youtube.com/@" in url:
            return b'<link rel="canonical" href="https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv">'
        if "youtube.com" in url:
            return FEED.format(pub=b.iso(b.now())).encode()
        raise OSError("nieznany adres " + url)
    return g


class T(unittest.TestCase):
    def test_name_match(self):
        self.assertTrue(b.name_match("The Moon (Carl Runefelt)", "The Moon"))
        self.assertTrue(b.name_match("Coin Bureau", "Coin Bureau"))
        self.assertFalse(b.name_match("Brian Jung", "Cizzo"))
        self.assertFalse(b.name_match("EllioTrades", "Shamon"))

    def test_levels_and_desc(self):
        self.assertEqual(b.levels_in("BTC 40K czy $70,000? 38 000 USD"), [40000, 70000, 38000])
        self.assertEqual(b.clean_desc("Opis\n#tag\nhttps://x\nKod rabatowy"), "Opis")

    def test_chapters_and_quote(self):
        d = "Zarejestruj się na giełdzie i odbierz bonus, bo to najlepsza oferta w tym roku!\n0:00 Wstęp\n0:30 Realized Price\n4:02 34k\n05:10 - Midterm\n1:06:18 Mój partner BingX\n1:10:00 Fed i stopy procentowe"
        self.assertEqual(b.chapters(d), [[30, "Realized Price"], [242, "34k"], [310, "Midterm"], [4200, "Fed i stopy procentowe"]])
        self.assertEqual(b.quote(d), "")  # reklama to nie treść filmu
        self.assertEqual(b.chapters("0:00 a1\n9:00 b1\n3:00 c1"), [])  # nierosnące: to nie spis treści
        self.assertEqual(b.chapters("Live o 20:00 w środę"), [])
        q = "Kiedy na giełdzie panuje euforia, warto zachować ostrożność, a spadki dają okazje."
        self.assertEqual(b.quote(q + "\n#btc"), q)
        self.assertEqual(b.quote("*Disclaimer: The information presented within this video is NOT financial advice.*"), "")
        self.assertEqual(b.topics({"t": "CZY TO JUŻ DNO BITCOINA?", "c": [[1, "Co zrobi FED"]]}), ["bottom", "fed"])
        self.assertEqual(b.topics({"t": "Wiadomości: podnosimy federację, alternatywa", "c": []}), [])

    def test_week(self):
        t = b.iso(b.now())
        it = lambda i, raw="", short=False: {"id": i, "title": "Film " + i, "published": t, "url": "https://www.youtube.com/watch?v=" + i, "short": short, "raw": raw}
        ex = [{"key": "a", "name": "A", "recommended": True}, {"key": "z", "name": "Z"}]
        same = "To jest stała formułka powtarzana przez autora pod każdym kolejnym filmem na kanale."
        w = b.build_week({}, {"a": [it("1", same), it("2", same), it("3", "0:00 Wstęp i cykl\n1:00 Dołek 34k\n2:00 ETF"), it("4", short=True)]}, ex, {"a": {"status": "auto"}}, 47000)
        v = {x["id"]: x for x in w["videos"]}
        self.assertNotIn("q", v["1"])
        self.assertEqual((v["3"]["c"], v["3"]["l"], v["3"]["o"]), ([[60, "Dołek 34k"], [120, "ETF"]], [34000], ["bottom", "etf"]))
        self.assertEqual(v["4"]["s"], 1)
        self.assertNotIn("raw", json.dumps(w))
        w2 = b.build_week(w, {}, ex, {"a": {"status": "error"}}, 47000)  # awaria RSS: wpisy zostają
        self.assertEqual(len(w2["videos"]), 4)
        self.assertEqual(b.build_week(w, {}, ex[1:], {}, 47000)["videos"], [])  # usunięty ekspert znika

    def test_full_run_and_failure_keeps_data(self):
        with tempfile.TemporaryDirectory() as d:
            for name in ("site.json", "static.json"):
                src = os.path.join(os.path.dirname(__file__), "..", "data", name)
                with open(src, encoding="utf-8") as f, open(os.path.join(d, name), "w", encoding="utf-8") as o:
                    o.write(f.read())
            with mock.patch.object(b, "DATA", d), mock.patch.object(b, "STATE", os.path.join(d, "state.json")):
                seen = []
                fg = fake_get()
                with mock.patch.object(b, "get", lambda u, *a, **k: (seen.append(u), fg(u, *a, **k))[1]):
                    b.main()
                html = [u for u in seen if "youtube.com" in u and "/feeds/" not in u]
                self.assertEqual(html, [])  # regulamin YouTube: tylko RSS, bez stron HTML
                s = json.load(open(os.path.join(d, "state.json"), encoding="utf-8"))
                self.assertEqual(s["market"]["price"]["usd"], 46740.0)
                self.assertEqual(s["market"]["fx"]["USD"], 4.13)
                self.assertTrue(s["market"]["status"]["price"]["ok"])
                self.assertEqual(s["feeds"]["channels"]["alden"]["status"], "link")
                self.assertEqual(s["market"]["chain"]["height"], 928000)
                h = json.load(open(os.path.join(d, "history.json")))
                self.assertEqual(h["d0"], "2011-08-18")
                self.assertGreater(len(h["c"]), 5000)
                self.assertIn("ma200w", s["market"])
                cb = [e for e in s["experts"] if e["key"] == "coinbureau"][0]
                # kanał testowy nazywa się „Kanał”, a nie „Coin Bureau” – nie wolno go przypisać
                self.assertEqual(cb["channel_id"], "")
                self.assertNotIn("handle_alt", cb)
                self.assertEqual(s["feeds"]["channels"]["tk"]["status"], "auto")
                tk = [e for e in s["experts"] if e["key"] == "tk"][0]
                self.assertNotIn("channel_desc", tk)  # 1.1: bez pobierania stron /about z youtube.com
                self.assertTrue(all("raw" not in v and not v["desc"] for v in s["feeds"]["videos"]))
                self.assertTrue(os.path.exists(os.path.join(d, "week.json")))
                ids = [v["id"] for v in s["feeds"]["videos"]]
                self.assertEqual(ids.count("abcDEF12345"), 1)  # bez duplikatów
                self.assertNotIn("bad id!", ids)
                # Drugie uruchomienie: źródła padają – zostają stare dane, status = błąd.
                with mock.patch.object(b, "get", fake_get(fail=("alternative.me", "nbp.pl", "youtube.com", "bitstamp", "mempool"))):
                    b.main()
                s2 = json.load(open(os.path.join(d, "state.json"), encoding="utf-8"))
                self.assertEqual(s2["market"]["price"]["usd"], 46740.0)
                self.assertFalse(s2["market"]["status"]["price"]["ok"])
                self.assertEqual(s2["feeds"]["channels"]["tk"]["status"], "error")
                self.assertEqual(len(s2["feeds"]["videos"]), len(s["feeds"]["videos"]))
                self.assertEqual(s2["market"]["chain"]["height"], 928000)
                self.assertFalse(s2["market"]["status"]["chain"]["ok"])
                h2 = json.load(open(os.path.join(d, "history.json")))
                self.assertEqual(len(h2["c"]), len(h["c"]))


if __name__ == "__main__":
    unittest.main()
