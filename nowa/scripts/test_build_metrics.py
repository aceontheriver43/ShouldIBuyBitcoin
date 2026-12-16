import datetime as dt
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_metrics as bm  # noqa: E402


class T(unittest.TestCase):
    def test_realized_price(self):
        # kapitalizacja 1000, MVRV 2 -> kapitalizacja zrealizowana 500, podaż 10 -> 50
        self.assertAlmostEqual(bm.realized_price(1000, 2, 10), 50)
        self.assertIsNone(bm.realized_price(1000, 0, 10))

    def test_nupl(self):
        self.assertAlmostEqual(bm.nupl(2), 0.5)
        self.assertAlmostEqual(bm.nupl(0.8), -0.25)

    def test_puell_needs_year(self):
        self.assertIsNone(bm.puell([1] * 100))
        self.assertAlmostEqual(bm.puell([1] * 364 + [2]), 2 / (365 + 1) * 365, places=6)

    def test_puell_series_no_lookahead(self):
        iss = [("2020-01-%02d" % (i % 28 + 1) if False else (dt.date(2019, 1, 1) + dt.timedelta(days=i)).isoformat(), 1.0) for i in range(400)]
        iss[-1] = (iss[-1][0], 2.0)
        ser = bm.puell_series(iss, "2019-12-01")
        self.assertIsNone(ser[0][1] if ser[0][0] < "2019-12-31" else None)
        self.assertAlmostEqual(ser[-1][1], round(2 / (366 / 365), 3))
        # przed upływem 365 dni brak odczytu
        self.assertIsNone(bm.puell_series(iss[:100], "2019-01-01")[-1][1])

    def test_hist_columns(self):
        h = bm.hist_columns({"a": [("2020-01-01", 1), ("2020-01-03", 3)], "b": [("2020-01-02", 2)]})
        self.assertEqual(h["d0"], "2020-01-01")
        self.assertEqual(h["a"], [1, None, 3])
        self.assertEqual(h["b"], [None, 2, None])

    def test_mvrv_z(self):
        mc = [100.0] * 400 + [200.0]
        mv = [1.0] * 400 + [2.0]
        z = bm.mvrv_z(mc, mv)
        self.assertGreater(z, 0)
        self.assertIsNone(bm.mvrv_z([1] * 10, [1] * 10))

    def test_yoy_and_trend(self):
        s = [(dt.date(2025, m, 1), 100.0) for m in range(1, 13)] + [(dt.date(2026, 1, 1), 103.0)]
        self.assertAlmostEqual(bm.yoy(s), 3.0)
        r = [(dt.date(2026, 1, 1), 4.0), (dt.date(2026, 6, 1), 4.25)]
        self.assertEqual(bm.trend(r), 1)
        self.assertEqual(bm.trend([(dt.date(2026, 1, 1), 4.0), (dt.date(2026, 6, 1), 3.75)]), -1)

    def test_merge_prefers_newer(self):
        st = {"metrics": [{"id": "mvrv", "value": 0.9, "date": "2026-12-11", "source": "x"},
                          {"id": "nupl", "value": None, "date": "", "source": "y"},
                          {"id": "cpi", "value": 3.7, "date": "2026-12-20", "source": "z"}]}
        cache = {"metrics": {"mvrv": {"value": 0.88, "date": "2026-12-15", "source": "cm"},
                             "nupl": {"value": -0.1, "date": "2026-12-15", "source": "cm"},
                             "cpi": {"value": 3.5, "date": "2026-11-01", "source": "fred"}}}
        out = {m["id"]: m for m in bm.merge(st, cache)["metrics"]}
        self.assertEqual(out["mvrv"]["value"], 0.88)
        self.assertTrue(out["mvrv"]["auto"])
        self.assertEqual(out["nupl"]["value"], -0.1)
        self.assertEqual(out["cpi"]["value"], 3.7)  # ręczny nowszy zostaje


if __name__ == "__main__":
    unittest.main()
