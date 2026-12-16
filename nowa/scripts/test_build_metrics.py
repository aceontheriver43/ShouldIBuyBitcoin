import datetime as dt
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_metrics as bm  # noqa: E402


class T(unittest.TestCase):
    def test_subsidy_schedule(self):
        self.assertEqual(bm.subsidy("2012-11-27"), 50.0)
        self.assertEqual(bm.subsidy("2012-11-28"), 25.0)
        self.assertEqual(bm.subsidy("2020-05-11"), 6.25)
        self.assertEqual(bm.subsidy("2026-12-16"), 3.125)

    def test_issuance_from_prices(self):
        iss = bm.issuance_from_prices("2024-04-19", [100.0, None, 100.0])
        self.assertEqual(iss[0], ("2024-04-19", 100.0 * 6.25 * 144))
        self.assertIsNone(iss[1][1])
        self.assertEqual(iss[2], ("2024-04-21", 100.0 * 3.125 * 144))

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

    def test_bls_cpi(self):
        j = {"status": "REQUEST_SUCCEEDED", "Results": {"series": [{"data": [
            {"year": "2026", "period": "M02", "value": "103.0"}, {"year": "2026", "period": "M13", "value": "1"},
            {"year": "2026", "period": "M01", "value": "102.0"}]}]}}
        s = bm.bls_cpi(__import__("json").dumps(j))
        self.assertEqual([d for d, _ in s], [dt.date(2026, 1, 1), dt.date(2026, 2, 1)])
        self.assertEqual(s[-1][1], 103.0)

    def test_nyfed_effr(self):
        j = {"refRates": [{"effectiveDate": "2026-12-15", "percentRate": 3.64}, {"effectiveDate": "2026-12-12", "percentRate": 3.65}]}
        s = bm.nyfed_effr(__import__("json").dumps(j))
        self.assertEqual(s[0][0], dt.date(2026, 12, 12))
        self.assertEqual(s[-1][1], 3.64)

    def test_rate_trend(self):
        up = [(dt.date(2026, 1, 1) + dt.timedelta(days=i), 3.0 + (0.5 if i > 60 else 0)) for i in range(120)]
        self.assertEqual(bm.rate_trend(up), 1)
        flat = [(dt.date(2026, 1, 1) + dt.timedelta(days=i), 3.0) for i in range(120)]
        self.assertEqual(bm.rate_trend(flat), 0)

    def test_yoy_and_trend(self):
        s = [(dt.date(2025, m, 1), 100.0) for m in range(1, 13)] + [(dt.date(2026, 1, 1), 103.0)]
        self.assertAlmostEqual(bm.yoy(s), 3.0)
        r = [(dt.date(2026, 1, 1), 4.0), (dt.date(2026, 6, 1), 4.25)]
        self.assertEqual(bm.trend(r), 1)
        self.assertEqual(bm.trend([(dt.date(2026, 1, 1), 4.0), (dt.date(2026, 6, 1), 3.75)]), -1)

    def test_merge_prefers_newer(self):
        st = {"metrics": [{"id": "puell", "value": 0.9, "date": "2026-12-11", "source": "x"},
                          {"id": "fedTrend", "value": None, "date": "", "source": "y"},
                          {"id": "cpi", "value": 3.7, "date": "2026-12-20", "source": "z"}]}
        cache = {"metrics": {"puell": {"value": 0.6, "date": "2026-12-15", "source": "own"},
                             "fedTrend": {"value": -1, "date": "2026-12-15", "source": "nyfed"},
                             "cpi": {"value": 3.5, "date": "2026-11-01", "source": "bls"}}}
        out = {m["id"]: m for m in bm.merge(st, cache)["metrics"]}
        self.assertEqual(out["puell"]["value"], 0.6)
        self.assertTrue(out["puell"]["auto"])
        self.assertEqual(out["fedTrend"]["value"], -1)
        self.assertEqual(out["cpi"]["value"], 3.7)  # ręczny nowszy zostaje

    def test_macro_throttle(self):
        now = dt.datetime.now(dt.timezone.utc)
        self.assertTrue(bm.due({}, "macro", 6))
        self.assertFalse(bm.due({"checked": {"macro": now.isoformat()}}, "macro", 6))
        self.assertTrue(bm.due({"checked": {"macro": (now - dt.timedelta(hours=7)).isoformat()}}, "macro", 6))

    def test_merge_drops_unlicensed(self):
        st = {"metrics": [{"id": i, "value": 1, "date": "2026-12-01", "source": "x"} for i in ("mvrv", "nupl", "hySpread", "etfFlow13d", "cpi")]}
        ids = [m["id"] for m in bm.merge(st, {"metrics": {}})["metrics"]]
        self.assertEqual(ids, ["cpi"])


if __name__ == "__main__":
    unittest.main()
