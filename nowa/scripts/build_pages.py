"""Składa podstrony z nowa/src (wspólny nagłówek, menu, stopka + treść + tłumaczenia) w gotowe pliki HTML.

Użycie:  python3 nowa/scripts/build_pages.py          zapisuje strony i sitemap.xml
         python3 nowa/scripts/build_pages.py --check   sprawdza, czy zapisane strony zgadzają się ze źródłami (CI)
Wynik jest zapisywany w repozytorium, więc publikacja strony nie wymaga żadnego kroku budowania.

Składnia w szablonach:
  <p>{{klucz}}</p>              tekst PL z i18n.json; angielski trafia do data-ux-en (podmienia go assets/sib-ux.js)
  <nav aria-label="{{a:klucz}}">  tekst w atrybucie; angielski trafia do data-ux-en-label
  %ROOT%                        droga do katalogu /nowa/ ("", "../" albo "../../")
  <!--konta-->…<!--/konta-->    tylko gdy konta są włączone (adres i klucz w "accounts" w site.json); klucz z dopiskiem @konta zastępuje wtedy zwykły tekst
  %V:plik.js%                   adres pliku z assets/ ze skrótem treści (?v=…), żeby przeglądarka nie trzymała starej wersji
"""
import base64
import hashlib
import html
import json
import os
import re
import sys

NOWA = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SRC = os.path.join(NOWA, "src")
SITE = "https://aceontheriver43.github.io/ShouldIBuyBitcoin/nowa/"   # po starcie na własnej domenie zmień tylko tę linię
NOINDEX = True                                                        # wersja testowa: celowo poza wyszukiwarkami


def read(*p):
    with open(os.path.join(SRC, *p), encoding="utf-8") as f:
        return f.read()


def version(name):
    with open(os.path.join(NOWA, "assets", name), "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()[:10]


def rel_root(path):
    return "../" * len([x for x in path.split("/") if x])


def translate(src, tr, page, accounts=False):
    def get(k):
        if accounts and k + "@konta" in tr:
            return tr[k + "@konta"]
        if k not in tr:
            raise SystemExit(f"[strony] {page}: brak klucza {k} w src/i18n.json")
        return tr[k]

    def attr(m):
        pl, en = get(m[1])
        return f'aria-label="{html.escape(pl)}" data-ux-en-label="{html.escape(en)}"'

    def text(m):
        pl, en = get(m[4])
        return f'{m[1]} data-ux-en="{html.escape(en)}">{pl}{m[5]}'
    src = re.sub(r'aria-label="\{\{a:([\w.-]+)\}\}"', attr, src)
    src = re.sub(r"((<(\w+)[^<>]*))>\{\{([\w.-]+)\}\}(</\3>)", text, src)
    left = re.search(r"\{\{[^}]*\}\}", src)
    if left:
        raise SystemExit(f"[strony] {page}: tekst {left[0]} musi być jedyną zawartością znacznika")
    return src


FIRST = {"sib-pricing.js", "sib-engine.js", "sib.js", "sib-view.js", "sib-app.js"}  # rysują pierwszy ekran


def preload(page):
    """Pliki danych pobierane od razu z nagłówka strony (nazwy w nowa/data/)."""
    if page.get("bundle", "data") not in ("data", "experts"):
        return ""
    return "state.json static.json daily.json" + (" press.json" if page["id"] in ("home", "news", "press") else "") + (" home.json" if 'id="v-' in read("pages", page["src"]) else "")


def accounts_on(cfg):
    """Konta działają dopiero po wpisaniu adresu i klucza publicznego Supabase w site.json."""
    a = cfg.get("accounts") or {}
    key = a.get("key", "")
    role = key.split(".")[1] if key.count(".") == 2 else ""
    if "secret" in key or b"service_role" in base64.urlsafe_b64decode(role + "=" * (-len(role) % 4)):
        raise SystemExit("[strony] accounts.key: to jest klucz tajny, strona potrzebuje publicznego (publishable albo anon)")
    return a if a.get("url") and a.get("key") else None


def modebar(m):
    """Pasek „Widok podstawowy / zaawansowany”. Strona bez niego nie ma dwóch widoków, więc nie pokazuje też przełącznika."""
    k = m[1]
    return ('<div class="v-mb"><div aria-live="polite"><p class="bas"><b>{{mb.b}}</b> <span>{{mb.%s.b}}</span></p><p class="adv"><b>{{mb.a}}</b> <span>{{mb.%s.a}}</span></p></div>'
            '<span class="bas"><button type="button" class="sib-btn sib-ghost sib-btn-sm" data-set-mode="adv">{{mb.toa}}</button></span>'
            '<span class="adv"><button type="button" class="sib-btn sib-ghost sib-btn-sm" data-set-mode="basic">{{mb.tob}}</button></span></div>') % (k, k)


def render(page, cfg, tr):
    path = page["path"]
    root = rel_root(path)
    accounts = accounts_on(cfg)
    title, desc = page["title"], page["desc"]
    nav = page["nav"]
    out = read("shell.html")
    scripts = "\n".join(f'<script src="%V:{s}%" defer fetchpriority="{"high" if s in FIRST else "low"}"></script>' for s in cfg["bundles"][page.get("bundle", "data")])
    crumbs = ""
    if page.get("crumb"):
        crumbs = f'<nav class="v-crumbs" aria-label="{{{{a:crumbs}}}}"><a href="%ROOT%">{{{{nav.home}}}}</a><i aria-hidden="true">/</i>' + (
            '<a href="%ROOT%analizy/">{{nav.analysis}}</a><i aria-hidden="true">/</i>' if nav.startswith("analysis.") and nav != "analysis.overview" else
            '<a href="%ROOT%aktualnosci/">{{nav.news}}</a><i aria-hidden="true">/</i>' if nav.startswith("news.") else
            '<a href="%ROOT%akademia/">{{nav.academy}}</a><i aria-hidden="true">/</i>' if nav.startswith("academy.") else
            '<a href="%ROOT%panel/">{{nav.panel}}</a><i aria-hidden="true">/</i>' if nav.startswith("panel.") else "") + \
            f'<span aria-current="page">{{{{{page["crumb"]}}}}}</span></nav>'
    sub = read("subnav.html") if nav.startswith("analysis") else ""
    js = dict(cfg["js"])
    js.update({"root": root or "./", "assets": root + "assets/", "privacy": root + "prawne/prywatnosc.html", "page": page["id"]})
    for k in ("state", "static", "history", "news", "home"):
        js[k] = root + cfg["js"][k]
    if accounts:
        js["accounts"] = accounts
    body = re.sub(r"<!--widok:([a-z]+)-->", modebar, read("pages", page["src"]))
    rep = {
        "TITLE": html.escape(title), "DESC": html.escape(desc), "URL": SITE + path, "SITE": SITE,
        "OGTITLE": html.escape(page.get("og", title)), "ROBOTS": '<meta name="robots" content="noindex">' if NOINDEX else "",
        "LD": json.dumps(ld(page), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"),
        "CRUMBS": crumbs, "SUBNAV": sub, "BODY": body, "SCRIPTS": scripts, "BODYCLASS": (page.get("cls", "") + ("" if "v-mb" in body else " v-nomode")).strip(), "PRE": preload(page),
        "MAINCLASS": page.get("main", ""), "CFG": json.dumps(js, ensure_ascii=False).replace("</", "<\\/"), "PAGE": page["id"],
        "CSS": "\n".join(f'<link rel="stylesheet" href="%V:{c}%">' for c in cfg["css"] + (["sib-konto.css"] if accounts else []) + page.get("css", [])),
    }
    for _ in range(2):
        out = re.sub(r"%([A-Z]+)%", lambda m: rep.get(m[1], m[0]), out)
    out = re.sub(r"<!--/?konta-->" if accounts else r"\s*<!--konta-->.*?<!--/konta-->", "", out, flags=re.S)
    out = translate(out, tr, page["id"], bool(accounts))
    # aktywna pozycja menu
    keys = {nav, nav.split(".")[0]}

    def mark(m):
        return (m[0].replace(f'data-nav="{m[1]}"', 'aria-current="page"' if m[1] == nav else 'class="on"') if m[1] in keys
                else m[0].replace(f' data-nav="{m[1]}"', ""))
    out = re.sub(r'<(?:a|button)[^>]*data-nav="([\w.]+)"[^>]*>', mark, out)
    out = re.sub(r"%V:([\w./-]+)%", lambda m: f"%ROOT%assets/{m[1]}?v={version(m[1])}", out)
    out = out.replace("%ROOT%", root).replace('href=""', 'href="./"')
    note = "<!-- Plik generowany: zmieniaj nowa/src i uruchom python3 nowa/scripts/build_pages.py -->\n"
    return out.replace("<head>\n", "<head>\n" + note, 1)


def ld(page):
    url = SITE + page["path"]
    if page["id"] == "home":
        return {"@context": "https://schema.org", "@type": "WebSite", "name": "Should I Buy Bitcoin?", "inLanguage": ["pl", "en"], "url": SITE, "description": page["desc"]}
    return {"@context": "https://schema.org", "@type": "WebPage", "name": page["title"], "inLanguage": "pl", "url": url, "description": page["desc"],
            "isPartOf": {"@type": "WebSite", "name": "Should I Buy Bitcoin?", "url": SITE}}


def sitemap(pages, extra):
    urls = [SITE + p["path"] for p in pages] + [SITE + x for x in extra]
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + \
        "".join(f"  <url><loc>{html.escape(u)}</loc></url>\n" for u in urls) + "</urlset>\n"


def outputs():
    cfg, tr = json.loads(read("site.json")), json.loads(read("i18n.json"))
    # None = strona wyłączona, pliku ma nie być
    out = {os.path.join(p["path"], "index.html"): render(p, cfg, tr) if accounts_on(cfg) or not p.get("accounts") else None for p in cfg["pages"]}
    out["sitemap.xml"] = sitemap([p for p in cfg["pages"] if not p.get("accounts")], cfg["sitemap_extra"])
    return out


def main(argv):
    bad = []
    for name, text in outputs().items():
        path = os.path.join(NOWA, name)
        old = None
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                old = f.read()
        if old == text:
            continue
        bad.append(name)
        if "--check" not in argv and text is None:
            os.remove(path)
        elif "--check" not in argv:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8") as f:
                f.write(text)
    if "--check" in argv and bad:
        print("[strony] niezgodne ze źródłami:", ", ".join(bad), "– uruchom python3 nowa/scripts/build_pages.py i zapisz wynik")
        return 1
    print("[strony]", "zgodne ze źródłami" if not bad else "zapisano: " + ", ".join(bad))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
