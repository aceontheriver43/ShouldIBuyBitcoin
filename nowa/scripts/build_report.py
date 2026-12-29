#!/usr/bin/env python3
"""Automatyczny raport tygodniowy – bez AI, na jawnych regułach.

Czyta nowa/data/state.json, history.json, news.json i poprzednie raporty (reports.json).
Nowy raport powstaje raz na tydzień ISO: w niedzielę od 8:00 czasu polskiego
(lub od razu z --force). Raport opisuje dane – nie mówi „kup” ani „sprzedaj”.
"""
import datetime as dt
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")
KEEP = 52  # archiwum: ostatni rok


def load(name, default):
    try:
        with open(os.path.join(DATA, name), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def now():
    return dt.datetime.now(dt.timezone.utc)


def pl_time(t):
    """Czas polski (CET/CEST) bez zewnętrznych bibliotek: ostatnia niedziela marca/października, 1:00 UTC."""
    def last_sun(y, m):
        d = dt.datetime(y, m + 1, 1, tzinfo=dt.timezone.utc) - dt.timedelta(days=1)
        return d - dt.timedelta(days=(d.weekday() + 1) % 7)
    y = t.year
    start, end = last_sun(y, 3).replace(hour=1), last_sun(y, 10).replace(hour=1)
    return t + dt.timedelta(hours=2 if start <= t < end else 1)


def week_id(t):
    y, w, _ = pl_time(t).isocalendar()
    return f"{y}-W{w:02d}"


def due(t, reports):
    local = pl_time(t)
    if local.weekday() != 6 or local.hour < 8:
        return False
    return not any(r.get("id") == week_id(t) for r in reports)


# ---------- reguły (te same co na stronie) ----------
LAST_HALVING = dt.date(2024, 4, 20)


def phase(dd, days, fg, pu, vs200w=None, since_halving=None):
    """Zapasowa kopia reguł fazy z assets/sib-engine.js (phase2), używana tylko, gdy brakuje data/home.json.
    Zgodność z silnikiem pilnuje test_engine_sync.py."""
    if dd is None:
        return "mixed"
    if dd < 20:
        hot = [dd <= 5, fg is not None and fg >= 85, pu is not None and pu >= 3.5, vs200w is not None and vs200w >= 250,
               since_halving is not None and 365 <= since_halving <= 550]
        return "dist" if dd <= 10 and sum(hot) >= 3 else "bull"
    if dd < 40:
        return "mixed"
    if days is not None and days >= 365 and ((fg is not None and fg <= 25) or (pu is not None and pu <= 0.6)):
        return "accum"
    return "bear"


def confirmed_phase(home, t):
    """Faza potwierdzona (14 dni z rzędu) policzona silnikiem strony: scripts/build_home.mjs -> data/home.json."""
    try:
        if (t.date() - dt.date.fromisoformat(home["as_of"])).days > 3:
            return None
        k = home["phase"]["runs"][-1]["ph"]
        return k if k in PHASE_PL else None
    except (KeyError, IndexError, TypeError, ValueError):
        return None


PHASE_PL = {"bear": "Bessa", "accum": "Akumulacja", "bull": "Hossa", "dist": "Dystrybucja", "mixed": "Niejednoznaczna"}
PHASE_EN = {"bear": "Bear market", "accum": "Accumulation", "bull": "Bull market", "dist": "Distribution", "mixed": "Unclear"}


def zone(value, low, high):
    if value is None:
        return None
    return "low" if value <= low else "high" if value >= high else "mid"


def signals(price, m, metrics):
    """Stan prostych progów. Zmiana stanu względem poprzedniego raportu = „przekroczony próg”."""
    out = {}
    pu = metrics.get("puell", {}).get("value")
    out["puell"] = {"v": pu, "z": zone(pu, 0.6, 3.5), "pl": "Puell Multiple, szacunek (≤ 0,6 nisko, ≥ 3,5 wysoko)", "en": "Puell Multiple, estimate (≤ 0.6 low, ≥ 3.5 high)"}
    fg = (m.get("fng") or {}).get("value")
    out["fng"] = {"v": fg, "z": zone(fg, 25, 75), "pl": "Fear & Greed (≤ 25 strach, ≥ 75 chciwość)", "en": "Fear & Greed (≤ 25 fear, ≥ 75 greed)"}
    for key, src, pl, en in (("ma200w", (m.get("ma200w") or {}).get("value"), "Cena vs średnia 200-tygodniowa", "Price vs 200-week average"),
                             ("ma200d", (m.get("ma200d") or {}).get("value"), "Cena vs średnia 200-dniowa", "Price vs 200-day average")):
        out[key] = {"v": src, "z": None if not (src and price) else ("below" if price < src else "above"), "pl": pl, "en": en}
    return out


def build(t, state, hist, news, prev, home=None):
    m = state.get("market") or {}
    metrics = {x.get("id"): x for x in state.get("metrics") or []}
    price = (m.get("price") or {}).get("usd")
    closes = hist.get("c") or []
    week_ago = closes[-7] if len(closes) >= 7 else None
    ath = (m.get("ath") or {}).get("value")
    ath_date = (m.get("ath") or {}).get("date")
    dd = (1 - price / ath) * 100 if price and ath else None
    days = (t.date() - dt.date.fromisoformat(ath_date)).days if ath_date else None
    fng = m.get("fng") or {}
    fh = fng.get("hist") or []
    fg_wk = fh[-8][1] if len(fh) >= 8 else None
    pu = metrics.get("puell", {}).get("value")
    w = (m.get("ma200w") or {}).get("value")
    ph = confirmed_phase(home, t) or phase(dd, days, fng.get("value"), pu, (price / w - 1) * 100 if price and w else None, (t.date() - LAST_HALVING).days)
    sig = signals(price, m, metrics)

    crossed = []
    if prev:
        for k, s in sig.items():
            old = (prev.get("signals") or {}).get(k, {}).get("z")
            if s["z"] and old and s["z"] != old:
                crossed.append({"id": k, "from": old, "to": s["z"], "pl": s["pl"], "en": s["en"]})

    since = t - dt.timedelta(days=7)

    def recent(iso):
        try:
            return dt.datetime.fromisoformat(str(iso).replace("Z", "+00:00")) > since
        except ValueError:
            return False

    experts = state.get("experts") or []
    names = {e["key"]: e["name"] for e in experts if e.get("key")}
    stances = {e["key"]: {"a": e.get("stance_action") or "", "l": e.get("stance_label") or "", "d": e.get("stance_date") or "",
                          "s": e.get("stance_src") or "", "b": e.get("stance_bottom") or ""} for e in experts if e.get("key")}
    changes = []
    if prev:
        for k, s in stances.items():
            o = (prev.get("stances") or {}).get(k)
            if o and s["l"] and (o.get("l") != s["l"] or o.get("b") != s["b"]):
                changes.append({"key": k, "name": names.get(k, k), "from": o.get("l") or "—", "to": s["l"], "bottom": s["b"], "date": s["d"], "src": s["s"]})
    rec = {e["key"] for e in experts if e.get("recommended")}
    vids = [v for v in (state.get("feeds") or {}).get("videos") or [] if recent(v.get("published")) and not v.get("short")]
    vids.sort(key=lambda v: v.get("published", ""), reverse=True)
    top_v = [{"t": v["title"], "u": v["url"], "a": names.get(v.get("channel"), ""), "d": v["published"][:10]} for v in vids if v.get("channel") in rec][:5]
    lv_v = [{"t": v["title"], "u": v["url"], "a": names.get(v.get("channel"), ""), "d": v["published"][:10], "l": v["levels"]}
            for v in vids if v.get("levels") and price and any(price * 0.3 <= x <= price * 4 for x in v["levels"])][:5]

    items = [x for x in news.get("items") or [] if recent(x.get("p")) and x.get("y") != "spons"]
    seen, top_n = set(), []
    for x in sorted(items, key=lambda x: ((x.get("n") or 1), x.get("p", "")), reverse=True):
        if (x.get("n") or 1) >= 2 and x.get("k") not in seen and len(top_n) < 5:
            seen.add(x.get("k"))
            top_n.append({"t": x["t"], "u": x["u"], "s": x.get("s"), "n": x.get("n") or 1})
    src = {s["id"]: s["name"] for s in news.get("sources") or []}
    for x in top_n:
        x["s"] = src.get(x["s"], x["s"])
    alerts = [{"t": a.get("t") or a.get("title"), "u": a.get("u") or a.get("url"), "st": a.get("status")}
              for a in news.get("alerts") or [] if a.get("status") == "active"]
    sec = sum(1 for x in items if x.get("c") == "sec")
    seen2, sec_top = set(), []
    for x in sorted((x for x in items if x.get("c") == "sec"), key=lambda x: ((x.get("n") or 1), x.get("p", "")), reverse=True):
        if x.get("k") not in seen2 and len(sec_top) < 3:
            seen2.add(x.get("k"))
            sec_top.append({"t": x["t"], "u": x["u"], "s": src.get(x.get("s"), x.get("s")), "n": x.get("n") or 1})

    chg = (price / week_ago - 1) * 100 if price and week_ago else None
    prev_ph = prev.get("phase") if prev else None
    # Podsumowanie z szablonu (bez AI): tylko liczby i fakty.
    s_pl = [f"Cena BTC: {price:,.0f} USD".replace(",", " ") + (f" ({chg:+.1f}% w tydzień)" if chg is not None else "") + "." if price else "Brak aktualnej ceny.",
            f"Faza rynku: {PHASE_PL[ph]}" + (f" (bez zmian)." if prev_ph == ph else f" (poprzednio: {PHASE_PL.get(prev_ph, '—')})." if prev_ph else "."),
            f"Przekroczone progi: {len(crossed)}." if prev else "Pierwszy raport – progi porównamy za tydzień.",
            f"Aktywne alerty bezpieczeństwa z oficjalnych źródeł: {len(alerts)}."]
    s_en = [f"BTC price: {price:,.0f} USD" + (f" ({chg:+.1f}% this week)" if chg is not None else "") + "." if price else "No current price.",
            f"Market phase: {PHASE_EN[ph]}" + (" (unchanged)." if prev_ph == ph else f" (previously: {PHASE_EN.get(prev_ph, '—')})." if prev_ph else "."),
            f"Thresholds crossed: {len(crossed)}." if prev else "First report – thresholds will be compared next week.",
            f"Active security alerts from official sources: {len(alerts)}."]
    return {
        "id": week_id(t), "generated": t.isoformat(timespec="seconds"),
        "from": (t - dt.timedelta(days=7)).date().isoformat(), "to": t.date().isoformat(),
        "summary": {"pl": s_pl, "en": s_en},
        "price": {"usd": price, "week_ago": week_ago, "chg": chg, "ath": ath, "dd": dd},
        "fng": {"now": fng.get("value"), "week_ago": fg_wk},
        "phase": ph, "phase_prev": prev_ph,
        "signals": sig, "crossed": crossed,
        "stances": stances, "expert_changes": changes, "videos": top_v, "video_levels": lv_v,
        "news": top_n, "alerts": alerts, "sec_news": sec, "sec_top": sec_top,
        "rules": "Raport tworzy skrypt z jawnych reguł (bez AI). Opisuje dane, nie jest poradą inwestycyjną.",
    }


def main(argv):
    force = "--force" in argv
    store = load("reports.json", {"reports": []})
    reports = store.get("reports") or []
    t = now()
    if not force and not due(t, reports):
        print("[raport] nie teraz (niedziela od 8:00 czasu PL, raz w tygodniu)")
        return 0
    state = load("state.json", {})
    if not (state.get("market") or {}).get("price"):
        print("[raport] brak danych rynkowych – pomijam")
        return 0
    prev = next((r for r in reports if r.get("id") != week_id(t)), None)
    rep = build(t, state, load("history.json", {}), load("news.json", {}), prev, load("home.json", {}))
    reports = [rep] + [r for r in reports if r.get("id") != rep["id"]]
    store = {"updated": rep["generated"], "schedule": "niedziela 8:00 (czas polski)", "reports": reports[:KEEP]}
    with open(os.path.join(DATA, "reports.json"), "w", encoding="utf-8") as f:
        json.dump(store, f, ensure_ascii=False, separators=(",", ":"))
    print("[raport] zapisano", rep["id"], " | ".join(rep["summary"]["pl"]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
