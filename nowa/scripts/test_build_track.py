import unittest

import build_track as B


def hist(vals, d0="2024-01-01"):
    return {"d0": d0, "c": vals}


def f(kind, made="2024-01-01", **k):
    return {"id": "x", "kind": kind, "date": made, **{("from" if a == "start" else a): b for a, b in k.items()}}


class Track(unittest.TestCase):
    def j(self, fc, vals):
        return B.judge(fc, B.Prices(hist(vals)))[0]

    def test_reach(self):
        up = [100, 120, 95, 90]
        self.assertEqual(self.j(f("above", value=120, until="2024-01-04"), up), "hit")
        self.assertEqual(self.j(f("above", value=130, until="2024-01-04"), up), "part")
        self.assertEqual(self.j(f("above", value=140, until="2024-01-04"), up), "miss")
        self.assertEqual(self.j(f("above", value=140, until="2024-02-04"), up), "open")
        self.assertEqual(self.j(f("above", value=120, until="2024-02-04"), up), "hit")
        self.assertEqual(self.j(f("below", value=85, until="2024-01-04"), up), "part")
        self.assertEqual(self.j(f("above", made="2024-01-03", value=120, until="2024-01-04"), up), "miss")  # wzrost sprzed wypowiedzi się nie liczy

    def test_not_reach(self):
        v = [100, 120, 95, 90]
        self.assertEqual(self.j(f("notabove", value=125, until="2024-01-04"), v), "hit")
        self.assertEqual(self.j(f("notabove", value=125, until="2024-01-05"), v), "open")
        self.assertEqual(self.j(f("notabove", value=110, until="2025-01-05"), v), "miss")
        self.assertEqual(self.j(f("notbelow", value=80, until="2024-01-04"), v), "hit")

    def test_on_date_and_direction(self):
        v = [100, 120, 95, 100]
        for val, st in ((110, "hit"), (120, "part"), (130, "miss")):
            self.assertEqual(self.j(f("on", value=val, until="2024-01-04"), v), st)
        self.assertEqual(self.j(f("up", base="2024-01-03", until="2024-01-04"), v), "hit")
        self.assertEqual(self.j(f("up", base="2024-01-03", until="2024-01-05"), v), "open")
        self.assertEqual(self.j(f("end_above", value=105, until="2024-01-04"), v), "part")

    def test_cycle(self):
        top = [100] * 50 + [200] + [150] * 200           # szczyt 20 lutego 2024, ustalony
        w = lambda a, b: self.j(f("top_when", since="2024-01-01", start=a, until=b), top)
        self.assertEqual(w("2024-02-01", "2024-02-28"), "hit")
        self.assertEqual(w("2024-03-01", "2024-03-31"), "part")
        self.assertEqual(w("2024-05-01", "2024-05-31"), "miss")
        self.assertEqual(self.j(f("top_after", since="2024-01-01", start="2024-04-01"), top), "miss")
        self.assertEqual(self.j(f("top_min", since="2024-01-01", value=210), top), "part")
        self.assertEqual(self.j(f("top_when", since="2024-01-01", start="2024-02-01", until="2024-02-28"), top[:100]), "open")
        low = [100] * 50 + [40] + [60] * 30
        self.assertEqual(self.j(f("low_behind", made="2024-02-10", since="2024-01-01"), low), "miss")
        self.assertEqual(self.j(f("low_ahead", made="2024-02-10", since="2024-01-01"), low), "hit")
        self.assertEqual(self.j(f("low_behind", made="2024-02-25", since="2024-01-01"), low), "open")
        self.assertEqual(self.j(f("low_level", since="2024-01-01", range=[38, 42]), low), "open")
        self.assertEqual(self.j(f("low_level", since="2024-01-01", range=[50, 60]), low), "miss")

    def test_old_cycle(self):
        v = [100] * 50 + [200] + [150] * 100 + [300]     # po dawnym cyklu przyszedł wyższy szczyt: cycle_end odcina nowy cykl
        old = dict(since="2024-01-01", cycle_end="2024-05-29")
        self.assertEqual(self.j(f("top_after", start="2024-03-15", **old), v + [250] * 200), "miss")
        self.assertEqual(self.j(f("top_min", value=250, **old), v + [250] * 200), "miss")

    def test_report(self):
        fc = lambda i, **k: {"id": f"a{i}", "date": "2024-01-01", "claim": {"pl": "a", "en": "a"}, "src": {"name": "n", "url": "https://x.pl"}, **k}
        ok = [fc(i, kind="above", value=100, until="2024-01-02") for i in range(5)]
        src = lambda rows: {"next": "2024-07-05", "experts": [{"key": "k", "name": "K", "region": "pl", "forecasts": rows}]}
        r = B.build(src(ok + [fc(9, skip="undated")]), hist([100, 120]))["experts"][0]
        self.assertEqual((r["n"]["hit"], r["n"]["none"], r["done"], r["enough"]), (5, 1, 5, True))
        self.assertFalse(B.build(src(ok[:4]), hist([100, 120]))["experts"][0]["enough"])
        r = B.build(src([fc(1, skip="vague", flag="outlet")]), hist([100, 120]))
        self.assertEqual((r["from_year"], r["experts"][0]["rows"][0]["why"], r["experts"][0]["rows"][0]["flag"]), (2021, "vague", "outlet"))
        with self.assertRaises(AssertionError):
            B.build(src([fc(1, skip="vague", flag="inne")]), hist([100, 120]))
        bad = fc(1, kind="above", value=1, until="2024-01-02"); bad["src"] = {"name": "n", "url": ""}
        for rows in ([bad], [ok[0], ok[0]]):
            with self.assertRaises(AssertionError):
                B.build(src(rows), hist([100, 120]))


if __name__ == "__main__":
    unittest.main()
