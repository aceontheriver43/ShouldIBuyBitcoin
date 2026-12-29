"""Testy raportu tygodniowego (bez internetu)."""
import datetime as dt
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_report as r  # noqa: E402

U = dt.timezone.utc


class T(unittest.TestCase):
    def test_polish_time_and_schedule(self):
        self.assertEqual(r.pl_time(dt.datetime(2026, 12, 20, 7, 0, tzinfo=U)).hour, 8)   # zima: UTC+1
        self.assertEqual(r.pl_time(dt.datetime(2026, 7, 19, 6, 0, tzinfo=U)).hour, 8)    # lato: UTC+2
        self.assertFalse(r.due(dt.datetime(2026, 12, 20, 6, 30, tzinfo=U), []))           # niedziela 7:30 PL
        self.assertTrue(r.due(dt.datetime(2026, 12, 20, 7, 17, tzinfo=U), []))            # niedziela 8:17 PL
        self.assertFalse(r.due(dt.datetime(2026, 12, 19, 9, 0, tzinfo=U), []))            # sobota
        wid = r.week_id(dt.datetime(2026, 12, 20, 7, 17, tzinfo=U))
        self.assertFalse(r.due(dt.datetime(2026, 12, 20, 9, 17, tzinfo=U), [{"id": wid}]))  # raz w tygodniu

    def test_phase(self):
        self.assertEqual(r.phase(64, 430, 5, 0.9), "accum")
        self.assertEqual(r.phase(64, 100, 5, 0.9), "bear")
        self.assertEqual(r.phase(30, 100, 50, 1.5), "mixed")
        # metodologia 1.2: jak na stronie, dystrybucja wymaga 3 z 5 warunków przegrzania (wcześniej raport brał sam Puell)
        self.assertEqual(r.phase(5, 10, 80, 3.5), "bull")
        self.assertEqual(r.phase(5, 10, 85, 3.5), "dist")
        self.assertEqual(r.phase(None, None, None, None), "mixed")

    def test_build_and_crossing(self):
        t = dt.datetime(2026, 12, 20, 7, 17, tzinfo=U)
        st = {"market": {"price": {"usd": 50000}, "ath": {"value": 126000, "date": "2025-10-06"}, "fng": {"value": 30, "hist": [["d", 10]] * 8},
                         "ma200w": {"value": 60000}},
              "metrics": [{"id": "puell", "value": 1.2}],
              "experts": [{"key": "tk", "name": "TK", "recommended": True, "stance_label": "Kupuje", "stance_bottom": "41k"}],
              "feeds": {"videos": [{"title": "BTC $45K?", "url": "u", "published": "2026-12-19T10:00:00+00:00", "channel": "tk", "levels": [45000]}]}}
        prev = {"id": "2026-W50", "phase": "bear", "signals": {"fng": {"z": "low"}, "puell": {"z": "low"}}, "stances": {"tk": {"l": "Czeka", "b": "38k"}}}
        rep = r.build(t, st, {"c": [40000] * 10}, {"items": []}, prev)
        self.assertEqual(rep["phase"], "bear")
        self.assertEqual({c["id"] for c in rep["crossed"]}, {"fng", "puell"})
        self.assertEqual(rep["expert_changes"][0]["to"], "Kupuje")
        self.assertEqual(rep["video_levels"][0]["l"], [45000])
        self.assertAlmostEqual(rep["price"]["chg"], 25.0)
        text = " ".join(rep["summary"]["pl"]).lower()
        self.assertNotIn("kup ", text)
        self.assertNotIn("sprzedaj", text)


if __name__ == "__main__":
    unittest.main()
