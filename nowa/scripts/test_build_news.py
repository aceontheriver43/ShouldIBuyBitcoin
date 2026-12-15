"""Testy offline modułu aktualności (bez internetu)."""
import json
import os
import shutil
import tempfile
import unittest
import urllib.error
from datetime import datetime, timezone, timedelta

import build_news as b

NOW = datetime.now(timezone.utc)


def rfc(dt):
    return dt.strftime("%a, %d %b %Y %H:%M:%S +0000")


def rss(items):
    x = "".join("<item><title>%s</title><link>%s</link><pubDate>%s</pubDate><description><![CDATA[%s]]></description>%s</item>" % (
        t, l, rfc(d), desc, "".join("<category>%s</category>" % c for c in cats)) for t, l, d, desc, cats in items)
    return ('<?xml version="1.0"?><rss version="2.0"><channel><title>X</title>%s</channel></rss>' % x).encode()


ATOM = ('<?xml version="1.0" encoding="utf-8"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Core</title>'
        '<entry><title>Disclosure of remote crash vulnerability CVE-2026-0001</title><link href="https://bitcoincore.org/en/2026/12/01/disclose/"/>'
        '<updated>%s</updated><summary>Fixed in 29.1</summary></entry>'
        '<entry><title>Bitcoin Core 30.0 released</title><link href="https://bitcoincore.org/en/releases/30.0/"/>'
        '<updated>%s</updated></entry></feed>') % ((NOW - timedelta(days=20)).isoformat(), (NOW - timedelta(days=2)).isoformat())

SOURCES = {"sources": [
    {"id": "coindesk", "name": "CoinDesk", "site": "https://www.coindesk.com", "lang": "en", "group": "main", "kind": "media", "default": True, "topic": "btc", "feeds": ["https://cd.example/rss"]},
    {"id": "decrypt", "name": "Decrypt", "site": "https://decrypt.co", "lang": "en", "group": "main", "kind": "media", "default": True, "topic": "btc", "feeds": ["https://dc.example/feed"]},
    {"id": "bitcoinpl", "name": "Bitcoin.pl", "site": "https://bitcoin.pl", "lang": "pl", "group": "pl", "kind": "media", "default": True, "topic": "btc", "feeds": ["https://bpl.example/feed"]},
    {"id": "bitcoincore", "name": "Bitcoin Core", "site": "https://bitcoincore.org", "lang": "en", "group": "sec", "kind": "official", "default": True, "topic": "all", "feeds": ["https://core.example/rss.xml"]},
    {"id": "bleeping", "name": "BleepingComputer", "site": "https://www.bleepingcomputer.com", "lang": "en", "group": "sec", "kind": "security", "topic": "crypto", "feeds": ["https://bc.example/feed"]},
    {"id": "knf", "name": "KNF", "site": "https://www.knf.gov.pl", "lang": "pl", "group": "sec", "kind": "official", "topic": "all", "feeds": []},
    {"id": "robo", "name": "Robo", "site": "https://robo.example", "lang": "en", "group": "extra", "kind": "media", "topic": "btc", "feeds": ["https://robo.example/feed"]},
]}

FEEDS = {
    "https://cd.example/rss": rss([
        ("Bitcoin ETF inflows hit record as BlackRock IBIT grows", "https://www.coindesk.com/a1?utm_source=rss", NOW - timedelta(hours=3), "<p>Inflows <script>alert(1)</script>rose.</p>", []),
        ("New memecoin PEPE2 soars 500%", "https://www.coindesk.com/a2", NOW - timedelta(hours=2), "meme", []),
        ("Hackers drain $40M from exchange hot wallet, bitcoin moved", "https://www.coindesk.com/a3", NOW - timedelta(hours=5), "Bitcoin stolen", []),
        ("Sponsored: Best bitcoin casino 2026", "https://www.coindesk.com/sponsored/x", NOW - timedelta(hours=1), "", []),
        ("Fed holds interest rates, Powell signals cuts", "https://www.coindesk.com/a4", NOW - timedelta(hours=8), "Macro", []),
        ("Old bitcoin story", "https://www.coindesk.com/old", NOW - timedelta(days=30), "", []),
    ]),
    "https://dc.example/feed": rss([
        ("BlackRock IBIT bitcoin ETF inflows record grows", "https://decrypt.co/b1", NOW - timedelta(hours=4), "The post X appeared first on Decrypt.", ["Opinion"]),
    ]),
    "https://bpl.example/feed": rss([
        ("Jak bezpiecznie przechowywać bitcoina? Poradnik", "https://bitcoin.pl/p1", NOW - timedelta(hours=6), "Krótki opis " * 40, []),
    ]),
    "https://core.example/rss.xml": ATOM.encode(),
    "https://bc.example/feed": rss([
        ("Microsoft patches Windows zero-day", "https://www.bleepingcomputer.com/w1", NOW - timedelta(hours=2), "Windows", []),
        ("New crypto wallet drainer targets Ledger users", "https://www.bleepingcomputer.com/w2", NOW - timedelta(hours=3), "crypto", []),
    ]),
    "https://robo.example/feed": rss([("Bitcoin up", "https://robo.example/1", NOW, "", [])]),
}


def fake_get(fail=()):
    def get(url, headers=None):
        if url.endswith("/robots.txt"):
            if "robo.example" in url:
                return 200, b"User-agent: *\nDisallow: /feed\n", {}
            raise urllib.error.HTTPError(url, 404, "nf", {}, None)
        if url in fail:
            raise urllib.error.HTTPError(url, 503, "down", {}, None)
        return 200, FEEDS[url], {"ETag": '"e1"'}
    return get


class NewsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.old = b.DATA
        b.DATA = self.tmp
        b.HOST_GAP = 0
        with open(os.path.join(self.tmp, "news_sources.json"), "w") as f:
            json.dump(SOURCES, f)

    def tearDown(self):
        b.DATA = self.old
        shutil.rmtree(self.tmp)

    def test_ssrf_guard(self):
        for bad in ["http://127.0.0.1/x", "http://10.0.0.5/", "http://169.254.169.254/latest/meta-data", "http://[::1]/", "http://localhost/",
                    "https://router.local/", "ftp://example.com/x", "file:///etc/passwd", "http://user:pw@example.com/", "https://example.com:8080/",
                    "http://192.168.1.1/", "http://100.64.0.1/", "http://0.0.0.0/"]:
            with self.assertRaises(b.Blocked, msg=bad):
                b.check_url(bad, resolve=False)
        self.assertTrue(b.check_url("https://cointelegraph.com/rss", resolve=False).startswith("https://"))

    def test_sanitize_and_excerpt(self):
        self.assertEqual(b.clean_text("<p>A <script>alert(1)</script><b>B</b> &amp; C</p>"), "A B & C")
        self.assertEqual(b.excerpt("Text. The post Foo appeared first on Bar."), "Text.")
        self.assertLessEqual(len(b.excerpt("słowo " * 200)), b.EXCERPT + 1)

    def test_entity_feed_rejected(self):
        with self.assertRaises(ValueError):
            b.parse_feed(b'<?xml version="1.0"?><!DOCTYPE r [<!ENTITY a "aaaa">]><rss><channel></channel></rss>', "https://x/")

    def test_full_run(self):
        out = b.build(fake_get())
        items = {i["u"]: i for i in out["items"]}
        self.assertIn("https://www.coindesk.com/a1", items, "parametry utm usunięte")
        self.assertNotIn("<script>", items["https://www.coindesk.com/a1"].get("d", ""))
        self.assertNotIn("https://www.coindesk.com/a2", items, "memecoin odfiltrowany")
        self.assertNotIn("https://www.coindesk.com/old", items, "stare wpisy odrzucone")
        self.assertEqual(items["https://www.coindesk.com/a3"]["c"], "sec")
        self.assertEqual(items["https://www.coindesk.com/a4"]["c"], "macro")
        self.assertEqual(items["https://www.coindesk.com/a1"]["c"], "inst")
        self.assertEqual(items["https://www.coindesk.com/sponsored/x"]["y"], "spons")
        self.assertEqual(items["https://decrypt.co/b1"]["y"], "opinion")
        self.assertNotIn("d", items["https://decrypt.co/b1"], "sam szablon „appeared first” nie jest opisem")
        self.assertEqual(items["https://bitcoin.pl/p1"]["c"], "edu")
        self.assertEqual(items["https://bitcoin.pl/p1"]["l"], "pl")
        # duplikat tego samego zdarzenia u dwóch wydawców
        self.assertEqual(items["https://www.coindesk.com/a1"]["k"], items["https://decrypt.co/b1"]["k"])
        self.assertEqual(items["https://www.coindesk.com/a1"]["n"], 2)
        # serwis ogólny o bezpieczeństwie: tylko wpisy o kryptowalutach
        self.assertNotIn("https://www.bleepingcomputer.com/w1", items)
        self.assertIn("https://www.bleepingcomputer.com/w2", items)
        # alerty tylko z oficjalnych komunikatów, nie z nagłówka „Hackers drain…”
        self.assertEqual([a["src"] for a in out["alerts"]], ["bitcoincore"])
        self.assertEqual(out["alerts"][0]["status"], "resolved")
        st = {s["id"]: s for s in out["sources"]}
        self.assertEqual(st["knf"]["status"], "link")
        self.assertEqual(st["robo"]["status"], "robots")
        self.assertEqual(st["coindesk"]["status"], "ok")
        self.assertTrue(out["ok"])

    def test_failure_keeps_last_good(self):
        first = b.build(fake_get())
        n = sum(1 for i in first["items"] if i["s"] == "coindesk")
        second = b.build(fake_get(fail={"https://cd.example/rss"}))
        kept = [i for i in second["items"] if i["s"] == "coindesk"]
        self.assertEqual(len(kept), n)
        self.assertTrue(all(i.get("old") for i in kept))
        st = {s["id"]: s for s in second["sources"]}
        self.assertEqual(st["coindesk"]["status"], "error")
        self.assertEqual(st["coindesk"]["last_ok"], first["generated"])

    def test_total_failure_keeps_updated(self):
        first = b.build(fake_get())
        allf = set(FEEDS)
        second = b.build(fake_get(fail=allf))
        self.assertFalse(second["ok"])
        self.assertEqual(second["updated"], first["updated"])
        self.assertTrue(len(second["items"]) > 0)

    def test_manual_alert_needs_official(self):
        with open(os.path.join(self.tmp, "alerts.json"), "w") as f:
            json.dump({"alerts": [{"title": "Fałszywa giełda X", "url": "https://example.org/a", "status": "active", "official": False},
                                  {"title": "Ostrzeżenie KNF", "url": "https://www.knf.gov.pl/x", "status": "active", "official": True},
                                  {"title": "Zły status", "url": "https://x.org", "status": "krytyczny"}]}, f)
        al = b.manual_alerts()
        self.assertEqual([a["status"] for a in al], ["unconfirmed", "active"])


if __name__ == "__main__":
    unittest.main()
