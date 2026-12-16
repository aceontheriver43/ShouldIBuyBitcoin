import datetime as dt
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_daily as bd  # noqa: E402

AT = dt.datetime(2026, 12, 16, 11, 0, tzinfo=dt.timezone.utc)
STATE = {"market": {"price": {"usd": 43684, "chg24": -3.5, "at": "2026-12-16T10:58:55+00:00"}, "fng": {"value": 6, "at": "2026-12-16", "hist": [1, 2]},
                    "ath": {"value": 126198, "date": "2025-10-06", "source": "x"}, "ma200w": {"value": 68631, "date": "2026-12-15"}},
         "metrics": [{"id": "mvrv", "value": 0.87, "date": "2026-12-15", "source": "cm", "label": "MVRV", "auto": True},
                     {"id": "oiChange", "value": None, "date": None}]}


class T(unittest.TestCase):
    def test_snapshot_raw_only(self):
        s = bd.snapshot(STATE, AT)
        self.assertEqual(s["d"], "2026-12-16")
        self.assertEqual(s["market"]["price"]["usd"], 43684)
        self.assertNotIn("hist", s["market"]["fng"])  # bez zbędnych danych
        self.assertEqual([m["id"] for m in s["metrics"]], ["mvrv"])  # brak wartości = brak pola, nie zero

    def test_upsert_one_per_day(self):
        a = bd.snapshot(STATE, AT)
        b = dict(a, at="later")
        days = bd.upsert(bd.upsert([], a), b)
        self.assertEqual(len(days), 1)
        self.assertEqual(days[0]["at"], "later")
        nxt = dict(a, d="2026-12-17")
        self.assertEqual(len(bd.upsert(days, nxt)), 2)
        self.assertEqual(len(bd.upsert(days, nxt, keep=1)), 1)

    def test_upsert_skips_empty(self):
        self.assertEqual(bd.upsert([], {"d": "2026-12-16", "market": {}, "metrics": []}), [])

    def test_fng_series(self):
        raw = {"data": [{"value": "6", "timestamp": "1797379200"}, {"value": "7", "timestamp": "1797292800"}, {"value": "x", "timestamp": "1"}]}
        s = bd.fng_series(raw)
        self.assertEqual([v for _, v in s], [7, 6])
        self.assertLess(s[0][0], s[1][0])

    def test_put_column_extends(self):
        h = {"d0": "2020-01-01", "d1": "2020-01-02", "mvrv": [1, 2]}
        h = bd.put_column(h, "fng", [("2020-01-02", 50), ("2020-01-03", 40)])
        self.assertEqual(h["d1"], "2020-01-03")
        self.assertEqual(h["mvrv"], [1, 2, None])
        self.assertEqual(h["fng"], [None, 50, 40])

    def test_news_brief_window_and_links_only(self):
        news = {"items": [{"t": "Nowe", "u": "https://a/1", "p": "2026-12-16T09:00:00Z", "c": "sec", "w": {"btc": 20}, "d": "pełna treść"},
                          {"t": "Stare", "u": "https://a/2", "p": "2026-12-10T09:00:00Z", "c": "mkt", "w": {}}],
                "alerts": [{"title": "CVE", "url": "https://b", "published": "2026-12-15T00:00:00Z", "status": "resolved"}]}
        b = bd.news_brief(news, AT)
        self.assertEqual(b["total"], 1)
        self.assertEqual(b["top"][0]["t"], "Nowe")
        self.assertNotIn("d", b["top"][0])  # bez treści artykułu
        self.assertEqual(len(b["alerts"]), 1)

    def test_status_marks_stale(self):
        st = dict(STATE, metrics=[{"id": "etfFlow13d", "value": 1, "date": "2026-11-01"}])
        r = bd.status(st, {"updated": "2026-12-16T10:30:00Z", "ok": True}, AT)
        self.assertIn("etfFlow13d", r["stale"])
        self.assertNotIn("news", r["stale"])


if __name__ == "__main__":
    unittest.main()
