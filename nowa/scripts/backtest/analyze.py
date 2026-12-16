"""Analiza wyniku testu historycznego (wejście: plik z run.js). Ceny przyszłe służą tylko do oceny, nie do liczenia wyniku."""
import json
import statistics as st
import sys

o = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "backtest_out.json"))
B = o["base"]
idx = {x["d"]: i for i, x in enumerate(B)}


def fwd(i, h):
    j = i + h
    return B[j]["p"] / B[i]["p"] - 1 if j < len(B) else None


def table(lo, hi, label):
    rows = [x for x in B if lo <= x["d"] < hi and x["o"] is not None]
    print(f"\n{label} {lo}..{hi} n={len(rows)}")
    for a, b in [(0, 40), (40, 60), (60, 75), (75, 101)]:
        sel = [idx[x["d"]] for x in rows if a <= x["o"] < b]
        cells = []
        for h in (90, 365):
            r = [v for v in (fwd(i, h) for i in sel) if v is not None]
            cells.append(f"{h}d n={len(r)} med={st.median(r) * 100:+.1f}% pos={sum(v > 0 for v in r) / len(r) * 100:.0f}%" if r else f"{h}d n=0")
        print(f"  {a}-{b - 1}: dni={len(sel)}  " + "  ".join(cells))


table("2015-01-01", "2020-01-01", "ROZWOJOWY")
table("2020-01-01", "2027-01-01", "WALIDACYJNY")
table("2015-01-01", "2027-01-01", "CAŁOŚĆ")
for lo, hi in [("2015", "2020"), ("2020", "2027")]:
    pr = [(x["o"], fwd(idx[x["d"]], 365)) for x in B if lo <= x["d"] < hi and x["o"] is not None and fwd(idx[x["d"]], 365) is not None]
    print(lo, hi, "korelacja wynik ~ zmiana ceny 365 dni:", round(st.correlation([a for a, _ in pr], [b for _, b in pr]), 3), "n =", len(pr))
raw = sum(1 for a, b in zip(B, B[1:]) if a["ph"] != b["ph"])
print("zmiany fazy dzień po dniu:", raw)
print("wrażliwość wag ±20%:", o["sens"])
print("brak jednego wskaźnika:", o["drop"])
print("kontrola Puell (przeglądarka vs metrics_hist):", o["puellCheck"])
