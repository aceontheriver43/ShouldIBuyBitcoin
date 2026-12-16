"""Model przychodów Premium (miesięcznie, stan ustalony). Wszystkie założenia jawne, wynik to symulacja, nie prognoza.
Uruchom: python3 business_model.py > wynik.md"""
MONTHLY, YEARLY, VAT = 29.90, 299.00, 0.23          # ceny brutto z sib-pricing.js
ZUS_SOC = 1788.29                                     # duży ZUS 2026 bez chorobowego (ifirma.pl, 2026)
HEALTH_MIN = 432.54                                   # minimalna zdrowotna 2026 (luty–grudzień)
FEE_PCT, FEE_FIX, BILLING_PCT = 0.015, 1.00, 0.007    # Stripe PL: karty EOG 1,5% + 1 zł; Billing ok. 0,7% (do potwierdzenia)
SCEN = {  # udział planu miesięcznego, zwroty, koszty stałe zł/mies., koszt zmienny zł/klienta/mies.
    "optymistyczny": dict(m=0.50, refund=0.01, fixed=600, var=0.30),
    "bazowy":        dict(m=0.60, refund=0.03, fixed=900, var=0.50),
    "ostrożny":      dict(m=0.75, refund=0.05, fixed=1400, var=0.80),
}
NS = [100, 250, 500, 750, 1000, 1500, 2000, 5000, 10000]


def month(n, s, tax="liniowy"):
    nm, ny = n * s["m"], n * (1 - s["m"])
    gross = nm * MONTHLY + ny * YEARLY / 12
    net_sales = gross / (1 + VAT)
    tx = nm + ny / 12                                   # liczba płatności w miesiącu
    fees = gross * (FEE_PCT + BILLING_PCT) + tx * FEE_FIX
    refunds = net_sales * s["refund"]
    costs = s["fixed"] + n * s["var"]
    profit = net_sales - refunds - fees - costs - ZUS_SOC
    if tax == "liniowy":
        health = max(HEALTH_MIN, profit * 0.049)
        pit = max(0, profit * 0.19)                     # uproszczenie: składki społeczne odliczone w zysku, zdrowotna częściowo – pominięte
    else:                                               # ryczałt 12% od przychodu (stawka zależy od PKD – do weryfikacji)
        rev = net_sales - refunds
        health = 498.35 if rev * 12 <= 60000 else 830.58 if rev * 12 <= 300000 else 1495.04
        pit = max(0, (rev - ZUS_SOC) * 0.12)
    net = profit - health - pit
    return dict(gross=gross, vat=gross - net_sales, fees=fees, refunds=refunds, costs=costs, zus=ZUS_SOC, health=health, pit=pit, net=net)


def fmt(x):
    return f"{x:,.0f}".replace(",", " ")


for tax in ("liniowy", "ryczałt 12%"):
    for name, s in SCEN.items():
        print(f"\n### Scenariusz {name}, podatek {tax}\n")
        print("| Klienci | Wpływy brutto | VAT | Opłaty płatności | Zwroty | Koszty | ZUS społ. | Zdrowotna | PIT | Na rękę (100% udziału) |")
        print("|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
        for n in NS:
            r = month(n, s, "liniowy" if tax == "liniowy" else "ryczałt")
            print("| " + " | ".join([fmt(n)] + [fmt(r[k]) for k in ("gross", "vat", "fees", "refunds", "costs", "zus", "health", "pit", "net")]) + " |")
        for share in (1.0, 0.5):
            need = next((n for n in range(10, 20001, 10) if month(n, s, "liniowy" if tax == "liniowy" else "ryczałt")["net"] * share >= 10000), None)
            print(f"\nCel 10 000 zł na rękę przy udziale właściciela {int(share * 100)}%: ok. {fmt(need) if need else '>20 000'} aktywnych płacących klientów.")
