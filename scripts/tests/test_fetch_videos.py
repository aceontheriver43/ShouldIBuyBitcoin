"""Testy: python3 -m unittest discover -s scripts/tests"""
import json, os, shutil, sys, tempfile, unittest
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import fetch_videos as fv

FIX = os.path.join(HERE, "fixtures")

class T(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.out = os.path.join(self.tmp, "v.json")
    def tearDown(self):
        shutil.rmtree(self.tmp)
    def run_once(self, now="2026-12-14T08:00:00+00:00", d=FIX):
        return fv.main(["--from-dir", d, "--out", self.out, "--now", now])

    def test_levels(self):
        self.assertEqual(fv.levels_in("CZY SPADNIEMY PONIŻEJ 38K CZY TO JUŻ ODBICIE?"), [38000])
        self.assertEqual(fv.levels_in("Bitcoin do $70,000 i 41 250 USD"), [70000, 41250])
        self.assertEqual(fv.levels_in("WIADOMOŚCI 03.12.2026, 2026 rok, 21 mln"), [])

    def test_clean_desc(self):
        d = "#reklama\n🔥 Giełda: https://x.y/z\nRynek spadł mocno.\n----------\nDołącz do Discorda"
        self.assertEqual(fv.clean_desc(d), "Rynek spadł mocno.")

    def test_detects_and_dedupes(self):
        self.assertEqual(self.run_once(), 0)
        a = json.load(open(self.out))
        ids = [v["id"] for v in a["videos"]]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertTrue(all(v["status"] == "metadane" for v in a["videos"]))
        # druga identyczna runda: bez zmian, first_seen zachowane
        self.run_once(now="2026-12-14T11:00:00+00:00")
        b = json.load(open(self.out))
        self.assertEqual(a, b)

    def test_new_video_and_channel_failure_keeps_old(self):
        self.run_once()
        d2 = os.path.join(self.tmp, "x"); shutil.copytree(FIX, d2)
        tk = os.path.join(d2, "UCjF8qr5XHHWJF-L7BIUx0xA.xml")
        s = open(tk).read().replace("<entry>", "<entry><yt:videoId>NEW123</yt:videoId><title>Nowy film 45K</title>"
            "<link rel=\"alternate\" href=\"https://www.youtube.com/watch?v=NEW123\"/><published>2026-12-14T10:00:00+00:00</published></entry><entry>", 1)
        open(tk, "w").write(s)
        os.remove(os.path.join(d2, "UCQpBmjL9kJ768fty4tbqa6Q.xml"))  # Phil chwilowo niedostępny
        self.run_once(now="2026-12-14T11:00:00+00:00", d=d2)
        c = json.load(open(self.out))
        new = [v for v in c["videos"] if v["id"] == "NEW123"][0]
        self.assertEqual(new["first_seen"], "2026-12-14T11:00:00+00:00")
        self.assertEqual(new["levels"], [45000])
        phil = [x for x in c["channels"] if x["key"] == "phil"][0]
        self.assertFalse(phil["ok"])
        self.assertTrue(any(v["channel"] == "phil" for v in c["videos"]))

if __name__ == "__main__":
    unittest.main()
