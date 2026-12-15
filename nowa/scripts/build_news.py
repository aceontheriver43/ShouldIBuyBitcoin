#!/usr/bin/env python3
"""Moduł „Aktualności i bezpieczeństwo” – pobiera kanały RSS/Atom z katalogu źródeł
(nowa/data/news_sources.json) i zapisuje nowa/data/news.json, który czyta strona.

Zasady (bez płatnego AI, bez płatnych API, bez bazy danych):
  pobierz → sprawdź → odfiltruj temat → sklasyfikuj → oznacz duplikaty → zapisz news.json
* Publikujemy tylko metadane: wydawca, tytuł, data, link do oryginału i krótki opis (max ~200 znaków)
  – nigdy całych artykułów ani obrazków (licencji miniatur nie da się sprawdzić automatycznie).
* Szanujemy robots.txt, wysyłamy zapytania warunkowe (ETag / Last-Modified), robimy przerwy
  między zapytaniami do tego samego serwera i ponawiamy tylko przy błędach tymczasowych.
* Ochrona przed SSRF: tylko http/https, port 80/443, adresy publiczne (także po przekierowaniu),
  limit rozmiaru odpowiedzi, HTML z kanałów zamieniany na czysty tekst.
* Błąd źródła = zostają jego ostatnie poprawne wpisy, a źródło dostaje status „error”.
* Alerty bezpieczeństwa powstają wyłącznie z komunikatów źródeł oficjalnych (Bitcoin Core, CERT Polska)
  albo z pliku alerts.json prowadzonego ręcznie – nigdy z samych słów „hack” czy „atak” w nagłówku.
Tylko biblioteka standardowa Pythona.
"""
import email.utils
import hashlib
import html
import html.parser
import ipaddress
import json
import math
import os
import re
import socket
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")
UA = "ShouldIBuyBitcoinNews/1.0 (+https://aceontheriver43.github.io/ShouldIBuyBitcoin/nowa/; RSS reader, headlines and links only)"
MAX_BYTES = 3 * 1024 * 1024
TIMEOUT = 15
HOST_GAP = 1.5            # s między zapytaniami do tego samego serwera
RETRIES = 2               # dodatkowe próby przy błędach tymczasowych
WINDOW_DAYS = 14          # artykuły
ALERT_DAYS = 90           # komunikaty oficjalne do alertów
PER_SOURCE = 25
MAX_ITEMS = 320
EXCERPT = 200


def p(name):
    return os.path.join(DATA, name)


def now():
    return datetime.now(timezone.utc)


def iso(d):
    return d.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load(name, default):
    try:
        with open(p(name), encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def save(name, obj, pretty=False):
    tmp = p(name) + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        if pretty:
            json.dump(obj, f, ensure_ascii=False, indent=1)
        else:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    os.replace(tmp, p(name))


# ---------------------------------------------------------------- bezpieczne pobieranie (SSRF)
class Blocked(Exception):
    pass


def ip_public(ip):
    a = ipaddress.ip_address(ip)
    if getattr(a, "ipv4_mapped", None):
        a = a.ipv4_mapped
    return not (a.is_private or a.is_loopback or a.is_link_local or a.is_multicast
                or a.is_reserved or a.is_unspecified or not a.is_global)


def check_url(url, resolve=True):
    """Zwraca znormalizowany adres albo rzuca Blocked. Blokuje adresy lokalne i prywatne."""
    u = urllib.parse.urlsplit(url.strip())
    if u.scheme not in ("http", "https"):
        raise Blocked("dozwolone tylko http/https")
    if u.username or u.password:
        raise Blocked("adres z loginem/hasłem")
    host = (u.hostname or "").rstrip(".").lower()
    if not host or host == "localhost" or host.endswith((".localhost", ".local", ".internal", ".lan", ".home", ".arpa")):
        raise Blocked("adres lokalny")
    port = u.port or (443 if u.scheme == "https" else 80)
    if port not in (80, 443):
        raise Blocked("niedozwolony port")
    try:
        ipaddress.ip_address(host)
        literal = True
    except ValueError:
        literal = False
    if literal and not ip_public(host):
        raise Blocked("adres prywatny")
    if resolve and not literal:
        try:
            infos = socket.getaddrinfo(host, port, proto=socket.IPPROTO_TCP)
        except socket.gaierror:
            raise Blocked("nie można rozwiązać nazwy")
        for info in infos:
            if not ip_public(info[4][0]):
                raise Blocked("nazwa wskazuje na adres prywatny")
    return urllib.parse.urlunsplit((u.scheme, u.netloc.lower(), u.path or "/", u.query, ""))


class SafeRedirect(urllib.request.HTTPRedirectHandler):
    max_redirections = 5

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        check_url(urllib.parse.urljoin(req.full_url, newurl))
        return super().redirect_request(req, fp, code, msg, headers, newurl)


_opener = urllib.request.build_opener(SafeRedirect())
_last_hit = {}


def polite(host):
    gap = time.time() - _last_hit.get(host, 0)
    if gap < HOST_GAP:
        time.sleep(HOST_GAP - gap)
    _last_hit[host] = time.time()


def http_get(url, headers=None, resolve=True):
    """(status, body bytes, response headers). 304 → body None. Limit rozmiaru, ponowienia z przerwą."""
    url = check_url(url, resolve)
    host = urllib.parse.urlsplit(url).hostname
    h = {"User-Agent": UA, "Accept": "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.5"}
    h.update(headers or {})
    err = None
    for attempt in range(RETRIES + 1):
        if attempt:
            time.sleep(3 * attempt)
        polite(host)
        try:
            with _opener.open(urllib.request.Request(url, headers=h), timeout=TIMEOUT) as r:
                body = r.read(MAX_BYTES + 1)
                if len(body) > MAX_BYTES:
                    raise Blocked("odpowiedź większa niż 3 MB")
                return r.status, body, dict(r.headers)
        except urllib.error.HTTPError as e:
            if e.code == 304:
                return 304, None, dict(e.headers)
            err = e
            if e.code < 500 and e.code != 429:
                break
        except Blocked:
            raise
        except Exception as e:  # sieć, timeout
            err = e
    raise err


# ---------------------------------------------------------------- robots.txt
def robots_ok(url, cache, get=None):
    get = get or http_get
    u = urllib.parse.urlsplit(url)
    base = u.scheme + "://" + u.netloc
    ent = cache.get(base)
    if not ent or time.time() - ent.get("t", 0) > 7 * 86400:
        try:
            st, body, _ = get(base + "/robots.txt")
            lines = (body or b"").decode("utf-8", "replace")[:500000].splitlines()
            keep = [l.split("#", 1)[0].strip() for l in lines]
            keep = [l for l in keep if l.lower().startswith(("user-agent", "allow", "disallow"))]
            ent = {"t": time.time(), "txt": "\n".join(keep)[:50000]}
        except urllib.error.HTTPError as e:
            # RFC 9309: 4xx = brak ograniczeń, 5xx = traktuj jak zakaz (spróbujemy przy następnym uruchomieniu)
            if e.code >= 500:
                return True if ent is None else _robots_eval(ent["txt"], url)
            ent = {"t": time.time(), "txt": ""}
        except Exception:
            return True if ent is None else _robots_eval(ent["txt"], url)
        cache[base] = ent
    return _robots_eval(ent["txt"], url)


def _robots_eval(txt, url):
    rp = urllib.robotparser.RobotFileParser()
    rp.parse(txt.splitlines())
    return rp.can_fetch("ShouldIBuyBitcoinNews", url)


# ---------------------------------------------------------------- parsowanie RSS / Atom
class _Text(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.skip = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "iframe", "noscript"):
            self.skip += 1
        elif tag in ("p", "br", "div", "li"):
            self.out.append(" ")

    def handle_endtag(self, tag):
        if tag in ("script", "style", "iframe", "noscript") and self.skip:
            self.skip -= 1

    def handle_data(self, d):
        if not self.skip:
            self.out.append(d)


def clean_text(s):
    """HTML → czysty tekst (bez znaczników, skryptów i encji)."""
    if not s:
        return ""
    t = _Text()
    try:
        t.feed(s)
        t.close()
        s = "".join(t.out)
    except Exception:
        s = re.sub(r"<[^>]+>", " ", s)
    s = html.unescape(s)
    s = re.sub(r"[\u0000-\u0008\u000b-\u001f​-‏  ]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


BOILER = re.compile(r"(The post .{1,250}? appeared first on .{2,80}\.?$|Artykuł .{1,250}? pochodzi z serwisu .{2,80}\.?$|Read more.*$|Czytaj (więcej|dalej).*$|Continue reading.*$|\[…\]|\[\.\.\.\]|…\s*$)", re.I)


def excerpt(s, n=EXCERPT):
    s = BOILER.sub("", clean_text(s)).strip().lstrip("▶►•· ").strip()
    if len(s) <= n:
        return s
    cut = s[:n].rsplit(" ", 1)[0].rstrip(",;:-–")
    return cut + "…"


def parse_date(s):
    if not s:
        return None
    s = s.strip()
    try:
        d = email.utils.parsedate_to_datetime(s)
        if d:
            return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
    except Exception:
        pass
    try:
        d = datetime.fromisoformat(s.replace("Z", "+00:00"))
        return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
    except Exception:
        return None


TRACK = re.compile(r"^(utm_|fbclid|gclid|mc_|ref$|ref_src$|source$)")


def clean_link(link, base):
    if not link:
        return None
    link = urllib.parse.urljoin(base, link.strip())
    u = urllib.parse.urlsplit(link)
    if u.scheme not in ("http", "https") or not u.hostname:
        return None
    q = urllib.parse.urlencode([(k, v) for k, v in urllib.parse.parse_qsl(u.query) if not TRACK.match(k)])
    scheme = "https" if u.scheme == "http" and u.port in (None, 443, 80) else u.scheme
    return urllib.parse.urlunsplit((scheme, u.netloc, u.path, q, ""))


def _local(tag):
    return tag.rsplit("}", 1)[-1].lower() if isinstance(tag, str) else ""


def _child(el, *names):
    for c in el:
        if _local(c.tag) in names:
            return c
    return None


def _children(el, name):
    return [c for c in el if _local(c.tag) == name]


def parse_feed(body, base):
    """Zwraca listę {title, link, date, desc, cats}. Rzuca ValueError, gdy to nie jest RSS/Atom."""
    if not body or len(body) > MAX_BYTES:
        raise ValueError("pusta lub za duża odpowiedź")
    head = body[:2048].lower()
    if b"<!entity" in body[:20000].lower():
        raise ValueError("kanał z deklaracjami ENTITY – odrzucony")
    if b"<html" in head and b"<rss" not in head and b"<feed" not in head:
        raise ValueError("to strona HTML, nie kanał RSS")
    root = ET.fromstring(body)
    kind = _local(root.tag)
    entries = []
    if kind == "rss" or kind == "rdf":
        ch = _child(root, "channel")
        items = (_children(ch, "item") if ch is not None else []) + _children(root, "item")
        for it in items:
            t = _child(it, "title")
            l = _child(it, "link")
            g = _child(it, "guid")
            link = (l.text if l is not None and l.text else None)
            if not link and g is not None and (g.get("isPermaLink", "true") != "false") and g.text and g.text.startswith("http"):
                link = g.text
            d = _child(it, "pubdate", "date", "published", "updated")
            ds = _child(it, "description", "summary")
            entries.append({"title": t.text if t is not None else "", "link": link,
                            "date": d.text if d is not None else None,
                            "desc": ds.text if ds is not None else "",
                            "cats": [c.text or "" for c in _children(it, "category")]})
    elif kind == "feed":
        for it in _children(root, "entry"):
            t = _child(it, "title")
            link = None
            for l in _children(it, "link"):
                if l.get("rel", "alternate") == "alternate" and l.get("href"):
                    link = l.get("href")
                    break
            d = _child(it, "published")
            if d is None:
                d = _child(it, "updated")
            ds = _child(it, "summary")
            entries.append({"title": "".join(t.itertext()) if t is not None else "", "link": link,
                            "date": d.text if d is not None else None,
                            "desc": "".join(ds.itertext()) if ds is not None else "",
                            "cats": [c.get("term", "") for c in _children(it, "category")]})
    else:
        raise ValueError("nieznany format: " + kind)
    out = []
    for e in entries:
        title = clean_text(e["title"])[:300]
        link = clean_link(e["link"], base)
        if not title or not link:
            continue
        out.append({"title": title, "link": link, "date": parse_date(e["date"]),
                    "desc": e["desc"] or "", "cats": [clean_text(c)[:60] for c in e["cats"] if c][:12]})
    return out


# ---------------------------------------------------------------- temat, kategorie, typ treści
def rx(words):
    return re.compile(r"(?<![\w])(" + "|".join(words) + r")", re.I)


BTC = rx([r"bitcoin", r"btc\b", r"satoshi", r"lightning network", r"halving", r"sats\b", r"bitcoina", r"\$btc", r"spot etf"])
ALT = rx([r"meme ?coin", r"nft", r"dogecoin", r"doge\b", r"shiba", r"pepe\b", r"bonk\b", r"solana", r"\bsol\b", r"xrp\b", r"ripple", r"cardano",
          r"\bada\b", r"airdrop", r"altcoin", r"presale", r"pre-sale", r"tron\b", r"\btrx\b", r"avalanche", r"polkadot", r"chainlink", r"litecoin",
          r"toncoin", r"\bton\b", r"\bsui\b", r"aptos", r"hyperliquid", r"pump\.fun", r"memecoin", r"altcoin", r"ethereum", r"\beth\b", r"stablecoin yield"])
CRYPTO = rx([r"bitcoin", r"btc\b", r"crypto", r"krypto", r"kryptowalut", r"blockchain", r"blockchain", r"wallet drainer", r"drainer", r"seed phrase",
             r"fraza seed", r"private key", r"klucz(e|y)? prywatn", r"portfel(a|e|i)? (kryptowalut|sprzętow|bitcoin)", r"hardware wallet", r"ledger\b", r"trezor",
             r"exchange hack", r"giełd(a|y|zie)? kryptowalut", r"quantum", r"kwantow", r"post-quantum", r"cryptograph", r"kryptograf", r"stablecoin", r"web3", r"defi\b"])
MACRO_REG_SEC = rx([r"\bfed\b", r"fomc", r"inflation", r"inflacj", r"interest rate", r"stop(y|ach) procentow", r"recession", r"recesj", r"powell",
                    r"\bcpi\b", r"treasury", r"mica\b", r"\bsec\b", r"knf\b", r"regulat", r"regulac", r"crypto (bill|law|tax)", r"kryptowalut",
                    r"crypto", r"hack", r"phishing", r"scam", r"oszust", r"quantum", r"kwantow"])

CATS = [
    ("sec", rx([r"hack", r"exploit", r"phishing", r"scam", r"oszust", r"wyłudz", r"drainer", r"vulnerab", r"cve-", r"podatnoś", r"\bluk[aię]", r"malware",
                r"stolen", r"kradzie", r"skradzion", r"theft", r"breach", r"wyciek", r"fake (exchange|app|wallet)", r"fałszyw", r"ransomware", r"quantum",
                r"kwantow", r"seed phrase", r"private key", r"klucz(e|y)? prywatn", r"security", r"bezpiecze", r"deepfake", r"advisory", r"disclosure",
                r"rug ?pull", r"ponzi", r"zabezpiecz", r"złama", r"break(s|ing)? (bitcoin|encryption|cryptography)", r"crack", r"post-quantum", r"pig butchering", r"social engineering", r"socjotechni", r"cryptograph", r"kryptograf"])),
    ("reg", rx([r"\bsec\b", r"regulat", r"regulac", r"mica\b", r"knf\b", r"cftc", r"legislat", r"ustaw", r"\blaw\b", r"prawo", r"\btax", r"podat(ek|k|ow)",
                r"\bban\b", r"zakaz", r"court", r"\bsąd", r"esma", r"compliance", r"licen[cs]", r"sanction", r"sankcj", r"\bbill\b", r"senate", r"senat",
                r"congress", r"kongres", r"lawmaker", r"parlament", r"sejm", r"prezydent", r"president trump", r"white house", r"biał(y|ego) dom"])),
    ("macro", rx([r"\bfed\b", r"fomc", r"inflation", r"inflacj", r"\bcpi\b", r"interest rate", r"rate cut", r"stop(y|ach) procentow", r"obniżk", r"recession",
                  r"recesj", r"powell", r"dollar", r"dolar", r"treasur", r"obligac", r"bond yield", r"\bgdp\b", r"\bpkb\b", r"liquidity", r"płynnoś", r"\bnbp\b",
                  r"\becb\b", r"\bebc\b", r"jobs report", r"payrolls", r"unemployment", r"bezroboc", r"tariff", r"\bcła?\b", r"\bgold\b", r"złot[oa] ", r"macro",
                  r"makro", r"economy", r"gospodar", r"m2\b", r"money supply", r"podaż pieniądza", r"debt", r"dług"])),
    ("inst", rx([r"\betfs?\b", r"blackrock", r"fidelity", r"ishares", r"\bibit\b", r"saylor", r"microstrategy", r"treasury compan", r"corporate treasur",
                 r"institutional", r"instytucj", r"\bfund\b", r"fundusz", r"\bbanks?\b", r"\bbank", r"reserve", r"rezerw", r"inflows", r"outflows",
                 r"napływ", r"odpływ", r"adoption", r"adopcj", r"public compan", r"spółk", r"pension", r"emerytaln", r"wall street", r"jpmorgan",
                 r"goldman", r"vanguard", r"morgan stanley"])),
    ("tech", rx([r"bitcoin core", r"\bbip-?\d", r"\bbip\b", r"taproot", r"lightning", r"soft ?fork", r"hard ?fork", r"upgrade", r"aktualizacj", r"\bmining",
                 r"\bminer", r"górnik", r"wydobyc", r"kopal", r"hash ?rate", r"difficulty", r"trudnoś", r"\bnodes?\b", r"węz(eł|ły|łów)", r"op_return",
                 r"covenant", r"mempool", r"release", r"\bwersj", r"opcode", r"script", r"layer[- ]2", r"warstw", r"protocol", r"protokół", r"optech",
                 r"developer", r"deweloper", r"programi"])),
    ("edu", rx([r"what is", r"how to", r"\bguide\b", r"explained", r"beginner", r"co to (jest|są)", r"\bjak (kupić|działa|przechowywać|zacząć|bezpiecznie)",
                r"poradnik", r"przewodnik", r"początkując", r"\blearn", r"tutorial", r"podstawy", r"basics", r"faq", r"glossary", r"słownik"])),
]

SPONSORED = rx([r"sponsored", r"press release", r"partner content", r"paid (post|content)", r"promoted", r"advertorial", r"sponsorowan",
                r"materiał (partnera|promocyjny|reklamowy)", r"artykuł partnerski", r"\[pr\]", r"\bpr:", r"reklama", r"\bad\b:"])
OPINION = rx([r"opinion", r"op-ed", r"column", r"opini[ae]", r"felieton", r"komentarz", r"commentary", r"\bview:", r"editorial"])
ANALYSIS = rx([r"analysis", r"analiz", r"price prediction", r"prognoz", r"forecast", r"outlook", r"technical", r"on-chain", r"onchain", r"chart",
               r"wykres", r"research", r"report", r"raport", r"data shows", r"dane pokazują"])
URL_SPONS = re.compile(r"/(press-releases?|sponsored|partner-content|pr|promoted|advertorial)/", re.I)
URL_OPIN = re.compile(r"/(opinion|op-ed|columns?|opinie|felietony)/", re.I)
URL_ANAL = re.compile(r"/(analysis|price-analysis|markets?-analysis|research|analizy)/", re.I)


def topic_ok(src, title, desc, cats):
    t = title + " " + " ".join(cats)
    full = t + " " + desc
    mode = src.get("topic", "btc")
    if mode == "all":
        return True
    if mode == "crypto":
        return bool(CRYPTO.search(full))
    if ALT.search(title) and not BTC.search(title):
        return False             # altcoiny, memecoiny, NFT – poza tematem strony
    if BTC.search(t) or BTC.search(desc):
        return True
    return bool(MACRO_REG_SEC.search(title)) and not ALT.search(desc[:200])


def categorize(src, title, desc, cats):
    t = (title + " " + " ".join(cats)).lower()
    full = t + " " + desc.lower()
    if src.get("kind") in ("security",) or src["id"] in ("certpl", "knf"):
        return "sec"
    for key, r in CATS:
        if r.search(t):
            return key
    for key, r in CATS:
        if key != "edu" and r.search(full):
            return key
    if src.get("kind") == "education":
        return "edu"
    return "mkt"


def content_type(src, title, link, cats):
    t = title + " " + " ".join(cats)
    if SPONSORED.search(t) or URL_SPONS.search(link):
        return "spons"
    if src.get("kind") == "opinion" or OPINION.search(" ".join(cats)) or URL_OPIN.search(link) or re.match(r"^(opinion|opinia)\s*[:|]", title, re.I):
        return "opinion"
    if URL_ANAL.search(link) or ANALYSIS.search(" ".join(cats)) or re.search(r"(price analysis|analiza|prediction|prognoza)", title, re.I):
        return "analysis"
    return "news"


# ---------------------------------------------------------------- ważność (przejrzysty algorytm)
SRC_W = {"official": 15, "technical": 12, "media_main": 10, "media": 7, "security": 8, "vendor": 6, "education": 5, "opinion": 4}
TYPE_W = {"news": 0, "analysis": 0, "opinion": -5, "spons": -40}


def src_weight(src):
    k = src.get("kind", "media")
    if k == "media" and src.get("group") == "main":
        k = "media_main"
    return SRC_W.get(k, 6)


def base_score(src, it):
    """Składniki bez świeżości (świeżość liczy przeglądarka w chwili wyświetlenia) i bez preferencji."""
    btc = 20 if BTC.search(it["t"]) else (10 if BTC.search(it.get("d", "")) else 0)
    sec = 0
    if it["c"] == "sec":
        sec = 15 if src.get("kind") in ("official", "technical") else 8
    return {"btc": btc, "src": src_weight(src), "sec": sec, "typ": TYPE_W.get(it["y"], 0)}


STOP = set("""the a an and or of to in on for with at by from as is are was were be been it its this that after over into new says say will can
amid could may might up down out than more most just now report reports news price prices market markets week day today
i w z na do o od po za się jest są to że jak co dla ze nie jego jej ich ten ta te który która które przez już oraz czy tak
roku lat dni bitcoin btc crypto kryptowaluty kryptowalut""".split())


def tokens(title):
    w = re.findall(r"[\w$%.]+", title.lower())
    return {x.strip(".") for x in w if (len(x) >= 3 or x.isdigit()) and x.strip(".") not in STOP}


def cluster(items):
    """Grupuje wpisy o tym samym zdarzeniu (podobny tytuł, ±36 h). Liczba niezależnych wydawców
    to ‘zasięg tematu’, NIE potwierdzenie prawdziwości."""
    items.sort(key=lambda x: x["ts"])
    toks = [tokens(x["t"]) for x in items]
    parent = list(range(len(items)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i in range(len(items)):
        for j in range(i + 1, len(items)):
            if items[j]["ts"] - items[i]["ts"] > 36 * 3600:
                break
            a, b = toks[i], toks[j]
            if len(a) < 3 or len(b) < 3 or items[i]["l"] != items[j]["l"]:
                continue
            inter = len(a & b)
            if inter >= 3 and (inter / len(a | b) >= 0.4 or inter / min(len(a), len(b)) >= 0.6):
                parent[find(j)] = find(i)
    groups = {}
    for i in range(len(items)):
        groups.setdefault(find(i), []).append(i)
    for g in groups.values():
        cid = items[g[0]]["id"]
        pubs = {items[i]["s"] for i in g}
        for i in g:
            items[i]["k"] = cid
            items[i]["n"] = len(pubs)


# ---------------------------------------------------------------- alerty
ALERT_TXT = {
    "bitcoincore": {
        "who_pl": "Osoby, które uruchamiają własny węzeł Bitcoin Core (pełny węzeł).",
        "who_en": "People who run their own Bitcoin Core node (full node).",
        "do_pl": "Zgodnie z praktyką Bitcoin Core: zaktualizuj program do wersji wskazanej w komunikacie i pobieraj go tylko z bitcoincore.org. Nikomu nie podawaj seed phrase ani kluczy prywatnych.",
        "do_en": "As Bitcoin Core advises: upgrade to the version named in the advisory and download it only from bitcoincore.org. Never share your seed phrase or private keys.",
    },
    "certpl": {
        "who_pl": "Użytkownicy w Polsce – szczegóły w komunikacie CERT Polska.",
        "who_en": "Users in Poland – details in the CERT Polska notice.",
        "do_pl": "Postępuj według zaleceń w komunikacie CERT Polska. Podejrzane wiadomości i strony zgłaszaj na incydent.cert.pl. Nikomu nie podawaj seed phrase, kluczy prywatnych ani danych logowania do giełdy.",
        "do_en": "Follow the recommendations in the CERT Polska notice. Report suspicious messages and sites at incydent.cert.pl. Never share your seed phrase, private keys or exchange login.",
    },
}
CORE_ALERT = re.compile(r"(disclosure|cve-|vulnerab|security advisory|security fix|denial.of.service|\bdos\b|remote crash|consensus failure)", re.I)


def auto_alerts(items, srcmap, t_now):
    out = []
    for it in items:
        s = it["s"]
        age = (t_now - it["ts"]) / 86400
        if s == "bitcoincore" and CORE_ALERT.search(it["t"]) and age <= ALERT_DAYS:
            # Bitcoin Core ujawnia podatności dopiero po wydaniu poprawionej wersji → „rozwiązany (poprawka dostępna)”
            st = "resolved"
        elif s == "certpl" and it["c"] == "sec" and CRYPTO.search(it["t"] + " " + it.get("d", "")) and age <= 30:
            st = "active"
        else:
            continue
        txt = ALERT_TXT[s]
        out.append({"id": "a-" + it["id"], "title": it["t"], "src": s, "src_name": srcmap[s]["name"], "url": it["u"],
                    "published": it["p"], "updated": it["p"], "status": st, "auto": True,
                    "who_pl": txt["who_pl"], "who_en": txt["who_en"], "do_pl": txt["do_pl"], "do_en": txt["do_en"]})
    return out


ALERT_STATUSES = ("active", "resolved", "unconfirmed")


def manual_alerts():
    """alerts.json prowadzi właściciel strony. Status „active” wymaga linku do oficjalnego źródła."""
    out = []
    for a in load("alerts.json", {}).get("alerts", []):
        try:
            url = clean_link(a.get("url"), "https://example.invalid/")
            st = a.get("status")
            if not url or st not in ALERT_STATUSES or not a.get("title"):
                continue
            if st == "active" and not a.get("official"):
                st = "unconfirmed"
            out.append({"id": "m-" + hashlib.sha1(url.encode()).hexdigest()[:10], "title": clean_text(a["title"])[:200], "src": "manual",
                        "src_name": clean_text(a.get("source", ""))[:80], "url": url, "published": a.get("published"),
                        "updated": a.get("updated") or a.get("published"), "status": st, "auto": False,
                        "who_pl": clean_text(a.get("who_pl", ""))[:300], "who_en": clean_text(a.get("who_en", a.get("who_pl", "")))[:300],
                        "do_pl": clean_text(a.get("do_pl", ""))[:500], "do_en": clean_text(a.get("do_en", a.get("do_pl", "")))[:500]})
        except Exception:
            continue
    return out


# ---------------------------------------------------------------- główny przebieg
def fetch_source(src, cache, get, rcache):
    """Zwraca (status, feed_url, entries | None). status: ok, notmod, error, robots, link."""
    if not src.get("feeds"):
        return "link", None, None
    last_err = "brak odpowiedzi"
    for url in src["feeds"]:
        try:
            if not robots_ok(url, rcache, get):
                last_err = "robots.txt nie pozwala"
                continue
            c = cache.get(url, {})
            hdr = {}
            if c.get("etag"):
                hdr["If-None-Match"] = c["etag"]
            if c.get("lm"):
                hdr["If-Modified-Since"] = c["lm"]
            st, body, rh = get(url, hdr)
            if st == 304:
                return "notmod", url, None
            entries = parse_feed(body, url)
            if not entries:
                last_err = "kanał bez wpisów"
                continue
            rh = {k.lower(): v for k, v in (rh or {}).items()}
            cache[url] = {"etag": rh.get("etag"), "lm": rh.get("last-modified")}
            return "ok", url, entries
        except Blocked as e:
            last_err = "zablokowano: " + str(e)
        except urllib.error.HTTPError as e:
            last_err = "HTTP %s" % e.code
        except ET.ParseError:
            last_err = "błędny XML"
        except Exception as e:
            last_err = type(e).__name__ + ": " + str(e)[:120]
    return ("robots" if last_err.startswith("robots") else "error"), None, last_err


def build(get=None):
    get = get or http_get
    t_now = now()
    ts_now = t_now.timestamp()
    cfg = load("news_sources.json", {"sources": []})
    sources = cfg["sources"]
    srcmap = {s["id"]: s for s in sources}
    prev = load("news.json", {})
    prev_items = {}
    for it in prev.get("items", []) + prev.get("_official", []):
        prev_items.setdefault(it["s"], []).append(it)
    prev_src = {s["id"]: s for s in prev.get("sources", [])}
    cache = load("news_cache.json", {})
    fcache, rcache = cache.setdefault("feeds", {}), cache.setdefault("robots", {})

    items, src_out, any_ok = [], [], False
    for src in sources:
        sid = src["id"]
        old = prev_src.get(sid, {})
        status, feed, res = fetch_source(src, fcache, get, rcache)
        info = {"id": sid, "name": src["name"], "site": src["site"], "lang": src["lang"], "group": src["group"], "kind": src.get("kind", "media"),
                "default": bool(src.get("default")), "auto": status in ("ok", "notmod"), "feed": feed or old.get("feed"),
                "status": status if status != "notmod" else "ok", "last_ok": old.get("last_ok"), "count": 0}
        if status in ("error", "robots"):
            info["error"] = res
            info["auto"] = bool(old.get("last_ok"))
        if status in ("ok", "notmod"):
            info["last_ok"] = iso(t_now)
            any_ok = True
        fresh = []
        if status == "ok":
            for e in res:
                d = e["date"] or t_now
                if d.timestamp() > ts_now + 3600:
                    d = t_now
                keep_days = ALERT_DAYS if src.get("kind") == "official" else WINDOW_DAYS
                if ts_now - d.timestamp() > keep_days * 86400:
                    continue
                desc = clean_text(e["desc"])
                if not topic_ok(src, e["title"], desc, e["cats"]):
                    continue
                it = {"id": hashlib.sha1(e["link"].encode()).hexdigest()[:12], "s": sid, "t": e["title"], "u": e["link"],
                      "p": iso(d), "ts": int(d.timestamp()), "l": src["lang"]}
                # Prawo pokrewne wydawców prasy (art. 99[5]+ pr. aut., dyrektywa DSM art. 15): od wydawców tylko tytuł i link.
                # Fragment opisu pokazujemy wyłącznie dla źródeł urzędowych albo po jawnym "excerpt": true (np. za zgodą wydawcy).
                if src.get("excerpt", src.get("type") == "official"):
                    ex = excerpt(e["desc"])
                    if ex and ex.lower() != e["title"].lower():
                        it["d"] = ex
                it["c"] = categorize(src, e["title"], desc, e["cats"])
                it["y"] = content_type(src, e["title"], e["link"], e["cats"])
                fresh.append(it)
            fresh.sort(key=lambda x: -x["ts"])
            off = [x for x in fresh if ts_now - x["ts"] > WINDOW_DAYS * 86400]
            fresh = [x for x in fresh if ts_now - x["ts"] <= WINDOW_DAYS * 86400][:PER_SOURCE] + off[:10]
        else:
            # brak zmian albo błąd – zostają ostatnie poprawne wpisy tego źródła
            fresh = [x for x in prev_items.get(sid, []) if ts_now - x["ts"] <= (ALERT_DAYS if src.get("kind") == "official" else WINDOW_DAYS) * 86400]
            if status != "notmod":
                for x in fresh:
                    x["old"] = 1
        info["count"] = sum(1 for x in fresh if ts_now - x["ts"] <= WINDOW_DAYS * 86400)
        src_out.append(info)
        items.extend(fresh)

    # usuń powtórzone adresy
    seen, uniq = set(), []
    for it in sorted(items, key=lambda x: -x["ts"]):
        if it["u"] in seen:
            continue
        seen.add(it["u"])
        it.pop("w", None)
        uniq.append(it)
    alerts = manual_alerts() + auto_alerts(uniq, srcmap, ts_now)
    recent = [x for x in uniq if ts_now - x["ts"] <= WINDOW_DAYS * 86400]
    official_old = [x for x in uniq if ts_now - x["ts"] > WINDOW_DAYS * 86400]
    for it in recent:
        it["w"] = base_score(srcmap[it["s"]], it)
    cluster(recent)
    recent.sort(key=lambda x: -x["ts"])
    recent = recent[:MAX_ITEMS]

    out = {
        "generated": iso(t_now),
        "updated": iso(t_now) if any_ok else prev.get("updated"),
        "ok": any_ok,
        "window_days": WINDOW_DAYS,
        "algo": "fresh(0-30, half-life 12h, browser) + btc(0/10/20) + source(4-15) + security(0/8/15) + coverage(0-10) + type(spons -40, opinion -5) + preferences(browser)",
        "sources": src_out,
        "alerts": alerts,
        "items": recent,
        "_official": official_old[:30],
    }
    save("news.json", out)
    save("news_cache.json", cache, pretty=True)
    return out


def main():
    try:
        out = build()
    except Exception as e:  # nie psujemy publikacji strony – zostaje poprzedni news.json
        print("BŁĄD modułu aktualności:", type(e).__name__, e, file=sys.stderr)
        return 0
    ok = sum(1 for s in out["sources"] if s["status"] == "ok")
    print("Źródła: %d działa, %d tylko odnośnik, %d błąd; artykułów: %d; alertów: %d" % (
        ok, sum(1 for s in out["sources"] if s["status"] == "link"),
        sum(1 for s in out["sources"] if s["status"] in ("error", "robots")), len(out["items"]), len(out["alerts"])))
    for s in out["sources"]:
        print("  %-14s %-7s %3d  %s %s" % (s["id"], s["status"], s["count"], s.get("feed") or "", s.get("error", "")))
    return 0


if __name__ == "__main__":
    sys.exit(main())
