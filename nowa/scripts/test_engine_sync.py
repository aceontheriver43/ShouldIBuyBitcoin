"""Pilnuje, że skrypty Pythona i strona liczą według tych samych reguł (assets/sib-engine.js). Bez internetu; wymaga Node."""
import datetime as dt
import json
import os
import shutil
import subprocess
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_daily as bd  # noqa: E402
import build_report as br  # noqa: E402

JS = """
const E = require(process.argv[1]).create({}), rows = JSON.parse(process.argv[2]), day = 864e5;
const age = {}; E.OPP.concat(E.RISK).forEach(d => { age[d.m] = d.age; });
const T = Date.parse('2026-12-29T12:00:00Z'), iso = t => new Date(t).toISOString().slice(0, 10);
const out = rows.map(([dd, days, fg, pu, w]) => {
  const ath = 100000, p = ath * (1 - dd / 100), d = iso(T), mk = { price: { usd: p, at: d }, ath: { value: ath, date: iso(T - days * day) } };
  if (fg != null) mk.fng = { value: fg, at: d };
  if (w != null) mk.ma200w = { value: p / (1 + w / 100), date: d };
  return E.evalAt({ market: mk, metrics: pu == null ? [] : [{ id: 'puell', value: pu, date: d }] }, T).phase;
});
console.log(JSON.stringify({ v: E.METHODOLOGY, age, out, halving: E.HALVINGS[E.HALVINGS.length - 1] }));
"""


@unittest.skipUnless(shutil.which("node"), "brak Node")
class Sync(unittest.TestCase):
    def test_rules_match_engine(self):
        rows = [[dd, days, fg, pu, w] for dd in (1, 4.9, 5.1, 9, 10.5, 25, 39.9, 40.1, 65) for days in (10, 364, 365, 500)
                for fg in (None, 10, 25, 26, 85, 90) for pu in (None, 0.5, 0.61, 3.4, 3.6) for w in (None, 100, 260)]
        r = subprocess.run(["node", "-e", JS, os.path.join(HERE, "..", "assets", "sib-engine.js"), json.dumps(rows)],
                           capture_output=True, text=True, check=True)
        j = json.loads(r.stdout)
        self.assertEqual(j["v"], bd.METHODOLOGY)
        self.assertEqual(j["age"]["cpi"], bd.MAX_AGE["cpi"])
        self.assertEqual(j["age"]["fedTrend"], bd.MAX_AGE["fedTrend"])
        self.assertEqual(j["halving"], br.LAST_HALVING.isoformat())
        since = (dt.date(2026, 12, 29) - br.LAST_HALVING).days
        for row, js in zip(rows, j["out"]):
            self.assertEqual(br.phase(*row, since), js, row)

    def test_confirmed_phase_from_home(self):
        t = dt.datetime(2026, 12, 29, 9, tzinfo=dt.timezone.utc)
        home = {"as_of": "2026-12-28", "phase": {"runs": [{"d": "2026-11-13", "ph": "accum"}]}}
        self.assertEqual(br.confirmed_phase(home, t), "accum")
        self.assertIsNone(br.confirmed_phase({**home, "as_of": "2026-12-01"}, t))
        self.assertIsNone(br.confirmed_phase({}, t))


if __name__ == "__main__":
    unittest.main()
