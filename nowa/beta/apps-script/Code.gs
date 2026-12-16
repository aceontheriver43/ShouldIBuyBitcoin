/**
 * Should I Buy Bitcoin? – zapis ankiety BETA (i opcjonalnie listy oczekujących) w PRYWATNYM arkuszu Google.
 * Wersja skryptu: 1.1.0 (2026-12-16)
 *
 * Jak to działa:
 *   strona (GitHub Pages) --POST JSON--> ta aplikacja internetowa Apps Script --> prywatny Google Sheets
 * Publiczny adres przyjmuje WYŁĄCZNIE nowe odpowiedzi. Nie ma żadnej funkcji, która zwraca czyjekolwiek odpowiedzi.
 * Arkusz widzi tylko właściciel konta Google (nie udostępniaj go nikomu).
 *
 * Instrukcja krok po kroku: nowa/docs/BETA_SURVEY_SETUP.md w repozytorium.
 * Po każdej zmianie tego kodu: Wdróż → Zarządzaj wdrożeniami → ołówek → Wersja: Nowa wersja → Wdróż (adres się nie zmienia).
 */

var CONFIG = {
  // Puste = arkusz, z którego otwarto edytor skryptu (Rozszerzenia → Apps Script). Tak jest najprościej.
  SHEET_ID: '',
  // Osobny prywatny arkusz na adresy e-mail z listy oczekujących. Puste = lista oczekujących WYŁĄCZONA.
  // Odpowiedzi ankiety i adresy e-mail celowo nie są ze sobą łączone.
  WAITLIST_SHEET_ID: '',
  SURVEY_VERSIONS: ['beta-1'],      // wersje ankiety przyjmowane przez serwer
  MAX_BODY: 8000,                   // maks. rozmiar żądania w znakach
  MAX_COMMENT: 2000,                // maks. długość komentarza
  MIN_FILL_MS: 4000,                // szybciej niż 4 s = prawdopodobnie automat
  RATE_PER_MIN: 30,                 // maks. ankiet na minutę (łącznie, Apps Script nie zna adresu IP – to dobrze dla prywatności)
  RATE_PER_DAY: 1500,               // maks. ankiet na dobę
  EVENTS_PER_MIN: 300,              // maks. zdarzeń statystyk na minutę (nadmiar jest po cichu odrzucany)
  WTP_WINDOW_H: 48,                 // dodatkowe pytanie o cenę można dosłać do 48 h po ankiecie
  ANALYTICS: true,                  // false = serwer ignoruje anonimowe zdarzenia statystyk
  TIMEZONE: 'Europe/Warsaw'
};
var SCRIPT_VERSION = '1.1.0';

/* ---------------- słowniki odpowiedzi (kod wysyłany przez stronę → etykieta w arkuszu) ---------------- */
var Q = {
  rating: { vg: ['Bardzo dobrze', 5], g: ['Dobrze', 4], avg: ['Przeciętnie', 3], p: ['Słabo', 2], vp: ['Bardzo słabo', 1] },
  sections: {
    market: 'Aktualna sytuacja Bitcoina', cycles: 'Cykle Bitcoina', signals: 'Dołek czy szczyt?', macro: 'Gospodarka i cykl 18-letni',
    experts: 'Moi eksperci', news: 'Aktualności i bezpieczeństwo', learn: 'Zrozum Bitcoin', portfolio: 'Mój portfel',
    none: 'Żadna z powyższych', notyet: 'Nie zdążyłem jeszcze ocenić'
  },
  sectionsExclusive: ['none', 'notyet'],
  clarity: { clear: 'Tak, wszystko jest jasne', most: 'Większość informacji rozumiem', some_hard: 'Część informacji jest zbyt skomplikowana', most_hard: 'Większość informacji jest dla mnie niezrozumiała', no_opinion: 'Nie mam jeszcze zdania' },
  freq: { daily: 'Codziennie', few_week: 'Kilka razy w tygodniu', weekly: 'Raz w tygodniu', sometimes: 'Sporadycznie', no: 'Raczej nie korzystałbym', unknown: 'Jeszcze nie wiem' },
  features: {
    alerts: 'Automatyczne alerty cenowe (na telefon / e-mail)', phase_notif: 'Powiadomienia o zmianach fazy rynku',
    brief_email: 'Codzienne podsumowanie rynku e-mailem lub powiadomieniem', dca_plan: 'Osobisty plan zakupów z przypomnieniami',
    exit_plan: 'Osobisty plan stopniowej sprzedaży z monitorowaniem', risk_hist: 'Dłuższa historia wskaźników i wyników 0–100',
    cycle_cmp: 'Więcej porównań z poprzednimi cyklami', pf_adv: 'Zaawansowane monitorowanie portfela (synchronizacja, raporty)',
    pit38: 'Narzędzia do rozliczenia PIT-38', calendar: 'Kalendarz wydarzeń gospodarczych z przypomnieniami',
    experts_sum: 'Zestawienie opinii ekspertów (z datą i źródłem)', none: 'Żadna z powyższych'
  },
  featuresExclusive: ['none'],
  wtp: { lt20: 'Tak, do 19,99 zł miesięcznie', '20_30': 'Tak, od 20 do 29,99 zł miesięcznie', '30_50': 'Tak, od 30 do 49,99 zł miesięcznie', gt50: 'Tak, również powyżej 49,99 zł miesięcznie', depends: 'Zależy od funkcjonalności', free_only: 'Interesuje mnie wyłącznie darmowa wersja', unknown: 'Jeszcze nie wiem' },
  billing: { monthly: 'Miesięcznie', yearly: 'Rocznie', unsure: 'Nie wiem / nie dotyczy' },
  device: { mobile: 'Telefon', tablet: 'Tablet', desktop: 'Komputer' },
  lang: { pl: 'pl', en: 'en' },
  events: ['visit', 'survey_invite_shown', 'survey_open', 'survey_start', 'survey_submit_ok', 'survey_submit_err', 'survey_later', 'survey_close',
    'survey_wtp', 'waitlist_click', 'waitlist_ok', 'brief_open', 'status_open', 'section_rynek', 'section_cykle', 'section_sygnaly',
    'section_makro', 'section_eksperci', 'section_aktualnosci', 'section_akademia', 'section_portfel', 'section_zapis', 'scroll_50', 'scroll_90']
};

var COLS = ['ID zgłoszenia', 'Data i godzina', 'Wersja ankiety', 'Wersja portalu', 'Ogólna ocena', 'Ocena (5 = bardzo dobrze)',
  'Najbardziej wartościowe sekcje', 'Zrozumiałość informacji', 'Deklarowana częstotliwość', 'Oczekiwane funkcje',
  'Gotowość do zapłaty (opcjonalnie)', 'Komentarz', 'Typ urządzenia', 'Źródło (utm_source)', 'Medium (utm_medium)',
  'Kampania (utm_campaign)', 'Język', 'Czas wypełniania (s)', 'Preferowane rozliczenie (opcjonalnie)'];
var SH = { R: 'ODPOWIEDZI', S: 'STATYSTYKI', G: 'SUGESTIE', P: 'RAPORT', A: 'ANALITYKA', W: 'LISTA' };

/* ================= czyste funkcje (testowane w nowa/beta/tests – bez dostępu do Google) ================= */

/** Tekst bezpieczny dla arkusza: bez znaków sterujących, przycięty, bez wstrzykiwania formuł (=, +, -, @, tab, CR). */
function cleanText(v, max) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u0009\u000B-\u001F\u007F\u2028\u2029]/g, ' ').replace(/\r\n?/g, '\n').trim();
  if (s.length > max) s = s.slice(0, max);
  return s;
}
function cell(v) {
  var s = String(v == null ? '' : v);
  return /^[=+\-@\t\r＝＋－＠]/.test(s) ? "'" + s : s;
}
function isId(v) { return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v); }
function utm(v) { var s = String(v == null ? '' : v).toLowerCase().trim(); return /^[a-z0-9][a-z0-9_.-]{0,39}$/.test(s) ? s : ''; }
function pickOne(dict, v) { return typeof v === 'string' && Object.prototype.hasOwnProperty.call(dict, v) ? v : null; }
function pickMany(dict, arr, max, exclusive) {
  if (!Array.isArray(arr) || !arr.length || arr.length > max) return null;
  var seen = {}, out = [];
  for (var i = 0; i < arr.length; i++) {
    var k = pickOne(dict, arr[i]); if (!k || seen[k]) return null; seen[k] = 1; out.push(k);
  }
  if (out.length > 1 && out.some(function (k) { return exclusive.indexOf(k) >= 0; })) return null;
  return out;
}
/** Prosta klasyfikacja komentarza regułami (bez AI). Właściciel może ją zmienić ręcznie w arkuszu. */
function classify(text) {
  var t = String(text || '').toLowerCase();
  if (!t) return '';
  if (/(nie dzia|błąd|blad|bug|zepsu|nie ładuj|nie laduj|nie wczyt|crash|zawiesz|error|nie otwier|broken|doesn.?t work|not working)/.test(t)) return 'Błąd';
  if (/(nieczyteln|za mał|za maly|kontrast|nie rozumiem|niezrozumia|skomplikowan|trudn|zbyt duż|chaos|przeładowan|confus|hard to read)/.test(t)) return 'Czytelność';
  if (/(dodaj|brakuje|brak |chciał|chcial|przydał|przydal|fajnie by|propon|sugeru|mogliby|wish|please add|feature|funkcj)/.test(t)) return 'Propozycja funkcji';
  return 'Opinia';
}
/** Walidacja ankiety. Zwraca { ok, row?, error? }. Każda odpowiedź musi być z listy dozwolonych wartości. */
function validateSurvey(b, nowMs) {
  if (!b || typeof b !== 'object') return { ok: false, error: 'bad_request' };
  if (!isId(b.id)) return { ok: false, error: 'bad_id' };
  if (CONFIG.SURVEY_VERSIONS.indexOf(b.v) < 0) return { ok: false, error: 'bad_version' };
  var a = b.a || {};
  var rating = pickOne(Q.rating, a.rating), clarity = pickOne(Q.clarity, a.clarity), freq = pickOne(Q.freq, a.freq);
  var sections = pickMany(Q.sections, a.sections, 3, Q.sectionsExclusive), features = pickMany(Q.features, a.features, 3, Q.featuresExclusive);
  if (!rating || !clarity || !freq || !sections || !features) return { ok: false, error: 'bad_answer' };
  var comment = cleanText(a.comment, CONFIG.MAX_COMMENT + 1);
  if (comment.length > CONFIG.MAX_COMMENT) return { ok: false, error: 'comment_too_long' };
  var ms = Number(b.ms); if (!isFinite(ms) || ms < 0) ms = 0;
  if (ms < CONFIG.MIN_FILL_MS) return { ok: false, error: 'too_fast' };
  var device = pickOne(Q.device, b.device) || 'desktop', lang = pickOne(Q.lang, b.lang) || 'pl';
  var pv = /^[0-9A-Za-z._-]{1,30}$/.test(String(b.pv || '')) ? String(b.pv) : '';
  var row = [b.id, new Date(nowMs), b.v, pv, Q.rating[rating][0], Q.rating[rating][1],
    sections.map(function (k) { return Q.sections[k]; }).join('; '), Q.clarity[clarity], Q.freq[freq],
    features.map(function (k) { return Q.features[k]; }).join('; '), '', comment, Q.device[device],
    utm(b.utm && b.utm.source) || '(bezpośrednio)', utm(b.utm && b.utm.medium), utm(b.utm && b.utm.campaign), lang, Math.min(3600, Math.round(ms / 1000))];
  return { ok: true, row: row.map(function (x) { return x instanceof Date || typeof x === 'number' ? x : cell(x); }), comment: comment };
}
function validateEmail(e) {
  var s = String(e == null ? '' : e).trim().toLowerCase();
  return s.length <= 190 && /^[^@\s"'<>(),;:\\]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,24}$/.test(s) ? s : null;
}

/* ================= punkt wejścia aplikacji internetowej ================= */

function doGet() {
  // Celowo NIE zwraca żadnych danych z arkusza.
  return json_({ ok: true, service: 'sib-feedback', version: SCRIPT_VERSION });
}

function doPost(e) {
  var raw = e && e.postData && e.postData.contents || '';
  if (raw.length > CONFIG.MAX_BODY) return json_({ ok: false, error: 'too_large' });
  var b;
  try { b = JSON.parse(raw); } catch (err) { return json_({ ok: false, error: 'bad_json' }); }
  if (!b || typeof b !== 'object') return json_({ ok: false, error: 'bad_json' });
  // pole-pułapka: wypełnia je tylko automat – udajemy sukces, nic nie zapisujemy
  if (b.hp) return json_({ ok: true, status: 'saved', id: isId(b.id) ? b.id : '' });
  try {
    if (b.action === 'survey') return json_(saveSurvey_(b));
    if (b.action === 'wtp') return json_(saveWtp_(b));
    if (b.action === 'event') return json_(saveEvent_(b));
    if (b.action === 'waitlist') return json_(saveWaitlist_(b));
    return json_({ ok: false, error: 'bad_action' });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'server_error' });
  }
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function book_() {
  var id = CONFIG.SHEET_ID || PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}
function sheet_(name) { var s = book_().getSheetByName(name); if (!s) throw new Error('Brak zakładki ' + name + ' – uruchom funkcję setup()'); return s; }

/** Limit żądań w pamięci podręcznej skryptu (bez adresów IP i bez identyfikatorów osób). */
function rateOk_(kind, perMin, perDay) {
  var c = CacheService.getScriptCache(), now = new Date();
  var km = 'rl:' + kind + ':m:' + Math.floor(now.getTime() / 60000), kd = 'rl:' + kind + ':d:' + now.toISOString().slice(0, 10);
  var m = Number(c.get(km) || 0), d = Number(c.get(kd) || 0);
  if (m >= perMin || (perDay && d >= perDay)) return false;
  c.put(km, String(m + 1), 120); if (perDay) c.put(kd, String(d + 1), 21600);
  return true;
}
function findRow_(sh, id) {
  if (!isId(id) || sh.getLastRow() < 2) return 0;
  var f = sh.getRange(2, 1, sh.getLastRow() - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}

function saveSurvey_(b) {
  var v = validateSurvey(b, Date.now());
  if (!v.ok) return v;
  var cache = CacheService.getScriptCache();
  if (cache.get('id:' + b.id)) return { ok: true, status: 'duplicate', id: b.id };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, error: 'busy' };
  try {
    var sh = sheet_(SH.R);
    if (findRow_(sh, b.id)) { cache.put('id:' + b.id, '1', 21600); return { ok: true, status: 'duplicate', id: b.id }; }
    if (!rateOk_('survey', CONFIG.RATE_PER_MIN, CONFIG.RATE_PER_DAY)) return { ok: false, error: 'rate_limited' };
    sh.appendRow(v.row);
    if (v.comment) sheet_(SH.G).appendRow([new Date(), b.id, classify(v.comment), cell(v.comment), 'Nowe', '', '']);
    cache.put('id:' + b.id, '1', 21600);
    return { ok: true, status: 'saved', id: b.id };
  } finally { lock.releaseLock(); }
}

/** Dodatkowe, opcjonalne pytanie o cenę: tylko raz, tylko do istniejącej ankiety i tylko w ciągu WTP_WINDOW_H godzin. */
function saveWtp_(b) {
  if (!isId(b.id)) return { ok: false, error: 'bad_id' };
  var k = pickOne(Q.wtp, b.wtp); if (!k) return { ok: false, error: 'bad_answer' };
  var bl = b.billing ? pickOne(Q.billing, b.billing) : ''; if (b.billing && !bl) return { ok: false, error: 'bad_answer' };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, error: 'busy' };
  try {
    var sh = sheet_(SH.R), r = findRow_(sh, b.id);
    if (!r) return { ok: false, error: 'not_found' };
    var created = sh.getRange(r, 2).getValue(), cur = sh.getRange(r, 11).getValue();
    if (cur) return { ok: true, status: 'already', id: b.id };
    if (!(created instanceof Date) || Date.now() - created.getTime() > CONFIG.WTP_WINDOW_H * 3600e3) return { ok: false, error: 'expired' };
    sh.getRange(r, 11).setValue(cell(Q.wtp[k]));
    if (bl) sh.getRange(r, 19).setValue(cell(Q.billing[bl]));
    return { ok: true, status: 'saved', id: b.id };
  } finally { lock.releaseLock(); }
}

/** Anonimowe zdarzenie statystyk: tylko dzień (bez godziny), nazwa zdarzenia, źródło kampanii, typ urządzenia i język. */
function saveEvent_(b) {
  if (!CONFIG.ANALYTICS) return { ok: true, status: 'ignored' };
  if (Q.events.indexOf(b.ev) < 0) return { ok: false, error: 'bad_event' };
  if (!rateOk_('ev', CONFIG.EVENTS_PER_MIN, 0)) return { ok: true, status: 'dropped' };
  var day = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
  sheet_(SH.A).appendRow([day, b.ev, utm(b.utm && b.utm.source) || '(bezpośrednio)', Q.device[pickOne(Q.device, b.device) || 'desktop'], pickOne(Q.lang, b.lang) || 'pl']);
  return { ok: true, status: 'saved' };
}

/** Identyfikator arkusza listy oczekujących: CONFIG albo właściwość skryptu (ustawia ją setupWaitlist – bez ID w repozytorium). */
function wlId_() { return CONFIG.WAITLIST_SHEET_ID || PropertiesService.getScriptProperties().getProperty('WAITLIST_SHEET_ID') || ''; }

/** Lista oczekujących w OSOBNYM arkuszu. Nie zapisujemy identyfikatora ankiety ani niczego, co łączy e-mail z odpowiedziami. */
function saveWaitlist_(b) {
  var wl = wlId_(); if (!wl) return { ok: false, error: 'waitlist_disabled' };
  var email = validateEmail(b.email);
  if (!email) return { ok: false, error: 'bad_email' };
  if (b.consent !== true) return { ok: false, error: 'no_consent' };
  if (!rateOk_('wl', 20, 500)) return { ok: false, error: 'rate_limited' };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, error: 'busy' };
  try {
    var ss = SpreadsheetApp.openById(wl), sh = ss.getSheetByName(SH.W) || ss.insertSheet(SH.W);
    if (sh.getLastRow() === 0) { sh.appendRow(['Data zapisu', 'E-mail', 'Język', 'Treść zgody', 'Źródło (utm_source)', 'Status']); sh.setFrozenRows(1); }
    if (sh.getLastRow() > 1 && sh.getRange(2, 2, sh.getLastRow() - 1, 1).createTextFinder(email).matchEntireCell(true).findNext()) return { ok: true, status: 'already' };
    var consentText = cleanText(b.consentText, 400) || 'Zgoda na powiadomienie o starcie aplikacji mobilnej';
    sh.appendRow([new Date(), cell(email), pickOne(Q.lang, b.lang) || 'pl', cell(consentText), utm(b.utm && b.utm.source) || '(bezpośrednio)', 'Aktywny']);
    return { ok: true, status: 'saved' };
  } finally { lock.releaseLock(); }
}

/* ================= konfiguracja arkusza (uruchom RAZ: wybierz „setup” i kliknij Uruchom) ================= */

function setup() {
  var ss = book_();
  if (!ss) throw new Error('Nie znaleziono arkusza. Otwórz edytor z arkusza (Rozszerzenia → Apps Script) albo wpisz SHEET_ID w CONFIG.');
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', ss.getId()); // aplikacja internetowa zawsze trafi do tego arkusza
  ss.setSpreadsheetTimeZone(CONFIG.TIMEZONE);
  var loc = ss.getSpreadsheetLocale(); if (loc.indexOf('en') !== 0) ss.setSpreadsheetLocale('en_US'); // formuły zapisujemy w składni angielskiej (przecinki); polski arkusz odrzuca je jako błąd analizy
  var r = ss.getSheetByName(SH.R) || ss.insertSheet(SH.R);
  if (r.getLastRow() === 0) r.appendRow(COLS); else r.getRange(1, 1, 1, COLS.length).setValues([COLS]); // nagłówki zawsze aktualne (nowe kolumny dopisują się na końcu)
  r.setFrozenRows(1); r.getRange(1, 1, 1, COLS.length).setFontWeight('bold').setBackground('#141416').setFontColor('#FF7029');
  r.getRange('B:B').setNumberFormat('yyyy-mm-dd hh:mm'); r.setColumnWidth(7, 280); r.setColumnWidth(10, 320); r.setColumnWidth(12, 360);
  var g = ss.getSheetByName(SH.G) || ss.insertSheet(SH.G);
  if (g.getLastRow() === 0) g.appendRow(['Data', 'ID zgłoszenia', 'Typ (automatycznie, do poprawy)', 'Komentarz', 'Status rozpatrzenia', 'Priorytet', 'Notatka właściciela']);
  g.setFrozenRows(1); g.getRange(1, 1, 1, 7).setFontWeight('bold'); g.setColumnWidth(4, 420); g.setColumnWidth(7, 260); g.getRange('A:A').setNumberFormat('yyyy-mm-dd hh:mm');
  g.getRange('C2:C').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Błąd', 'Propozycja funkcji', 'Czytelność', 'Opinia'], true).setAllowInvalid(true).build());
  g.getRange('E2:E').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Nowe', 'W analizie', 'Zaplanowane', 'Zrobione', 'Odrzucone'], true).build());
  g.getRange('F2:F').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Wysoki', 'Średni', 'Niski'], true).build());
  var a = ss.getSheetByName(SH.A) || ss.insertSheet(SH.A);
  if (a.getLastRow() === 0) a.appendRow(['Dzień', 'Zdarzenie', 'Źródło (utm_source)', 'Urządzenie', 'Język']);
  a.setFrozenRows(1); a.getRange(1, 1, 1, 5).setFontWeight('bold');
  a.getRange('H1').setValue('Podsumowanie zdarzeń (liczba)'); a.getRange('H1').setFontWeight('bold');
  a.getRange('H2').setFormula('=IFERROR(QUERY(A1:E,"select B, count(B) where B is not null group by B order by count(B) desc label B \'Zdarzenie\', count(B) \'Liczba\'",1),"Brak zdarzeń")');
  a.getRange('K1').setValue('Lejek ankiety'); a.getRange('K1').setFontWeight('bold');
  [['Zaproszenia wyświetlone', 'survey_invite_shown'], ['Ankiety otwarte', 'survey_open'], ['Ankiety rozpoczęte', 'survey_start'], ['Ankiety zapisane', 'survey_submit_ok']].forEach(function (x, i) {
    a.getRange(i + 2, 11).setValue(x[0]); a.getRange(i + 2, 12).setFormula('=COUNTIF(B2:B,"' + x[1] + '")');
  });
  buildStats_(ss); buildReport_(ss);
  var def = ss.getSheetByName('Arkusz1') || ss.getSheetByName('Sheet1');
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(def);
  SpreadsheetApp.flush(); if (ss.getSpreadsheetLocale() !== loc) ss.setSpreadsheetLocale(loc); // przywraca ustawienia regionalne właściciela
  console.log('Gotowe. Zakładki: ' + ss.getSheets().map(function (s) { return s.getName(); }).join(', '));
}

function buildStats_(ss) {
  var s = ss.getSheetByName(SH.S) || ss.insertSheet(SH.S);
  s.clear(); s.getCharts().forEach(function (c) { s.removeChart(c); });
  var R = "ODPOWIEDZI!", row = 1;
  var put = function (r, c, v) { var rg = s.getRange(r, c); if (typeof v === 'string' && v.charAt(0) === '=') rg.setFormula(v); else rg.setValue(v); return rg; };
  put(1, 1, 'STATYSTYKI ANKIETY BETA – liczone automatycznie z zakładki ODPOWIEDZI (nie edytuj ręcznie)').setFontWeight('bold');
  put(2, 1, 'Pytania wielokrotnego wyboru (sekcje, funkcje): jedna osoba może wskazać do 3 odpowiedzi, więc procenty sumują się do więcej niż 100%.').setFontStyle('italic');
  put(4, 1, 'Liczba ankiet'); put(4, 2, '=COUNTA(' + R + 'A2:A)');
  put(5, 1, 'Cel testów (ankiety)'); put(5, 2, 40); put(5, 3, '=IFERROR(B4/B5,0)').setNumberFormat('0%');
  put(6, 1, 'Odsetek ocen pozytywnych (Bardzo dobrze + Dobrze)'); put(6, 2, '=IFERROR(COUNTIF(' + R + 'F2:F,">=4")/B4,0)').setNumberFormat('0%');
  put(7, 1, 'Średnia ocena (1–5)'); put(7, 2, '=IFERROR(ROUND(AVERAGE(' + R + 'F2:F),2),"brak danych")');
  put(8, 1, 'Ankiety z komentarzem'); put(8, 2, '=COUNTA(' + R + 'L2:L)');
  put(9, 1, 'Odpowiedzi na pytanie o cenę'); put(9, 2, '=COUNTA(' + R + 'K2:K)');
  put(10, 1, 'Zainteresowanie Premium (odpowiedzi „Tak…” wśród odpowiadających o cenę)'); put(10, 2, '=IFERROR(COUNTIF(' + R + 'K2:K,"Tak*")/B9,0)').setNumberFormat('0%');
  s.getRange('A4:A10').setFontWeight('bold');

  row = 12;
  var table = function (title, col, dict, multi) {
    var keys = Object.keys(dict), start = row;
    put(row, 1, title).setFontWeight('bold').setFontColor('#FF7029');
    put(row + 1, 1, 'Odpowiedź'); put(row + 1, 2, 'Liczba'); put(row + 1, 3, multi ? '% respondentów' : '% ankiet');
    s.getRange(row + 1, 1, 1, 3).setFontWeight('bold');
    keys.forEach(function (k, i) {
      var label = Array.isArray(dict[k]) ? dict[k][0] : dict[k], r = row + 2 + i, ref = R + col + '2:' + col;
      put(r, 1, label);
      put(r, 2, multi ? '=SUMPRODUCT(--ISNUMBER(FIND("|"&A' + r + '&"|","|"&SUBSTITUTE(' + ref + ',"; ","|")&"|")))' : '=COUNTIF(' + ref + ',A' + r + ')');
      put(r, 3, (title.indexOf('cenę') >= 0 ? '=IFERROR(B' + r + '/$B$9,0)' : '=IFERROR(B' + r + '/$B$4,0)')).setNumberFormat('0%');
    });
    var out = { title: title, first: row + 2, last: row + 1 + keys.length };
    if (multi) {
      put(row + 1, 5, 'Ranking (od najczęstszych)').setFontWeight('bold');
      put(row + 2, 5, '=SORT(A' + out.first + ':B' + out.last + ',2,FALSE)');
    }
    row = out.last + 2;
    return out;
  };
  var T = {};
  T.rating = table('Ogólna ocena portalu', 'E', Q.rating, false);
  T.sections = table('Najbardziej wartościowe sekcje (maks. 3)', 'G', Q.sections, true);
  T.clarity = table('Zrozumiałość informacji', 'H', Q.clarity, false);
  T.freq = table('Deklarowana częstotliwość korzystania', 'I', Q.freq, false);
  T.features = table('Oczekiwane dodatkowe funkcje (maks. 3)', 'J', Q.features, true);
  T.wtp = table('Akceptowalna cena Premium (pytanie dodatkowe, odsetek odpowiadających na nie)', 'K', Q.wtp, false);
  T.billing = table('Preferowane rozliczenie Premium (pytanie dodatkowe o cenę, odsetek odpowiadających na nie)', 'S', Q.billing, false);

  put(row, 1, 'Porównanie urządzeń').setFontWeight('bold').setFontColor('#FF7029');
  ['Urządzenie', 'Ankiety', 'Średnia ocena', '% pozytywnych', '% „codziennie / kilka razy w tyg.”'].forEach(function (h, i) { put(row + 1, i + 1, h).setFontWeight('bold'); });
  ['Telefon', 'Tablet', 'Komputer'].forEach(function (d, i) {
    var r = row + 2 + i;
    put(r, 1, d); put(r, 2, '=COUNTIF(' + R + 'M2:M,A' + r + ')');
    put(r, 3, '=IFERROR(ROUND(AVERAGEIF(' + R + 'M2:M,A' + r + ',' + R + 'F2:F),2),"—")');
    put(r, 4, '=IFERROR(COUNTIFS(' + R + 'M2:M,A' + r + ',' + R + 'F2:F,">=4")/B' + r + ',0)').setNumberFormat('0%');
    put(r, 5, '=IFERROR((COUNTIFS(' + R + 'M2:M,A' + r + ',' + R + 'I2:I,"Codziennie")+COUNTIFS(' + R + 'M2:M,A' + r + ',' + R + 'I2:I,"Kilka razy w tygodniu"))/B' + r + ',0)').setNumberFormat('0%');
  });
  T.device = { first: row + 2, last: row + 4 };
  row += 7;
  put(row, 1, 'Porównanie źródeł kampanii (utm_source)').setFontWeight('bold').setFontColor('#FF7029');
  put(row + 1, 1, '=IFERROR(QUERY(' + R + 'A1:R,"select N, count(A), avg(F) where A is not null group by N order by count(A) desc label N \'Źródło\', count(A) \'Ankiety\', avg(F) \'Średnia ocena\'",1),"Brak danych")');
  s.setColumnWidth(1, 430); s.setColumnWidth(5, 330);
  PropertiesService.getScriptProperties().setProperty('stats_layout', JSON.stringify(T));
}

function buildReport_(ss) {
  var p = ss.getSheetByName(SH.P) || ss.insertSheet(SH.P, 0);
  p.clear(); p.getCharts().forEach(function (c) { p.removeChart(c); });
  var s = ss.getSheetByName(SH.S), T = JSON.parse(PropertiesService.getScriptProperties().getProperty('stats_layout'));
  p.getRange('A1').setValue('Should I Buy Bitcoin? – RAPORT TESTÓW BETA').setFontSize(16).setFontWeight('bold').setFontColor('#FF7029');
  p.getRange('A2').setValue('Aktualizuje się samo po każdej nowej odpowiedzi. Gdy brak odpowiedzi, wykresy są puste – to nie błąd.').setFontStyle('italic');
  var kpi = [['Liczba ankiet', '=STATYSTYKI!B4'], ['Postęp do celu', '=STATYSTYKI!C5'], ['% ocen pozytywnych', '=STATYSTYKI!B6'], ['Średnia ocena (1–5)', '=STATYSTYKI!B7'], ['Komentarze', '=STATYSTYKI!B8'], ['Zainteresowanie Premium', '=STATYSTYKI!B10']];
  kpi.forEach(function (k, i) { p.getRange(4, 1 + i).setValue(k[0]).setFontWeight('bold'); p.getRange(5, 1 + i).setFormula(k[1]).setFontSize(18); });
  p.getRange('B5').setNumberFormat('0%'); p.getRange('C5').setNumberFormat('0%'); p.getRange('F5').setNumberFormat('0%');
  p.getRange(4, 1, 2, 6).setBackground('#141416').setFontColor('#FAFAFA');
  var chart = function (t, title, r, c, type) {
    var b = p.newChart().setChartType(type || Charts.ChartType.BAR).addRange(s.getRange(t.first, 1, t.last - t.first + 1, 2))
      .setPosition(r, c, 0, 0).setOption('title', title).setOption('legend', { position: 'none' }).setOption('colors', ['#FF7029']).setOption('width', 560).setOption('height', 320);
    p.insertChart(b.build());
  };
  chart(T.rating, 'Ogólna ocena', 8, 1, Charts.ChartType.COLUMN);
  chart(T.sections, 'Najcenniejsze sekcje (liczba wskazań)', 8, 5);
  chart(T.clarity, 'Zrozumiałość', 26, 1);
  chart(T.freq, 'Częstotliwość korzystania', 26, 5);
  chart(T.features, 'Oczekiwane funkcje (liczba wskazań)', 44, 1);
  chart(T.wtp, 'Akceptowalna cena Premium', 44, 5);
  p.getRange('A62').setValue('Uwaga: deklarowana gotowość do zapłaty to nie sprzedaż. Przy małej liczbie ankiet (np. < 30) traktuj wyniki jako wskazówkę, nie pewność.').setFontStyle('italic');
}

/* ================= narzędzia właściciela (Uruchom ręcznie z edytora) ================= */

/** Wstawia jedną odpowiedź testową (Wersja ankiety = TEST). Usuń ją potem funkcją deleteTestRows. */
function addTestRow() {
  var id = Utilities.getUuid().toLowerCase();
  var b = { id: id, v: CONFIG.SURVEY_VERSIONS[0], pv: 'test', ms: 30000, device: 'desktop', lang: 'pl', utm: { source: 'test' },
    a: { rating: 'g', sections: ['market', 'cycles'], clarity: 'most', freq: 'weekly', features: ['alerts'], comment: 'Odpowiedź testowa – do usunięcia' } };
  var v = validateSurvey(b, Date.now()); v.row[2] = 'TEST';
  sheet_(SH.R).appendRow(v.row);
  sheet_(SH.G).appendRow([new Date(), id, 'Opinia', 'Odpowiedź testowa – do usunięcia', 'Nowe', '', '']);
  console.log('Dodano wiersz testowy ' + id);
}
/** Usuwa wiersze z Wersją ankiety = TEST oraz odpowiadające im sugestie i odpowiedzi ze źródłem „test”. */
/** Uruchom RAZ, aby włączyć listę oczekujących: tworzy OSOBNY prywatny arkusz na Twoim Dysku i zapamiętuje jego ID. */
function setupWaitlist() {
  var id = wlId_();
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('SIB – lista oczekujących (prywatne)');
  var sh = ss.getSheetByName(SH.W) || ss.insertSheet(SH.W);
  if (sh.getLastRow() === 0) { sh.appendRow(['Data zapisu', 'E-mail', 'Język', 'Treść zgody', 'Źródło (utm_source)', 'Status']); sh.setFrozenRows(1); }
  var first = ss.getSheets()[0]; if (first.getName() !== SH.W && first.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(first);
  PropertiesService.getScriptProperties().setProperty('WAITLIST_SHEET_ID', ss.getId());
  console.log('Lista oczekujących gotowa: ' + ss.getUrl() + ' (arkusz prywatny – nie udostępniaj go).');
}

function deleteTestRows() {
  var r = sheet_(SH.R), g = sheet_(SH.G), ids = {}, n = 0;
  var vals = r.getLastRow() > 1 ? r.getRange(2, 1, r.getLastRow() - 1, COLS.length).getValues() : [];
  for (var i = vals.length - 1; i >= 0; i--) if (vals[i][2] === 'TEST' || vals[i][13] === 'test') { ids[vals[i][0]] = 1; r.deleteRow(i + 2); n++; }
  var gv = g.getLastRow() > 1 ? g.getRange(2, 2, g.getLastRow() - 1, 1).getValues() : [];
  for (var j = gv.length - 1; j >= 0; j--) if (ids[gv[j][0]]) g.deleteRow(j + 2);
  var a = sheet_(SH.A), av = a.getLastRow() > 1 ? a.getRange(2, 3, a.getLastRow() - 1, 1).getValues() : [];
  for (var k = av.length - 1; k >= 0; k--) if (av[k][0] === 'test') a.deleteRow(k + 2);
  var wl = wlId_(), m = 0;
  if (wl) { var w = SpreadsheetApp.openById(wl).getSheetByName(SH.W); var wv = w && w.getLastRow() > 1 ? w.getRange(2, 5, w.getLastRow() - 1, 1).getValues() : [];
    for (var q = wv.length - 1; q >= 0; q--) if (wv[q][0] === 'test') { w.deleteRow(q + 2); m++; } }
  console.log('Usunięto ankiet testowych: ' + n + ', testowych zapisów na listę: ' + m);
}
