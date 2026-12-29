/* Wysyłka jednego listu przez SMTP z szyfrowaniem od początku (port 465), bez bibliotek. Działa w Deno i w Node.
   Supabase blokuje porty 25 i 587, port 465 jest otwarty. Test: supabase/tests/smtp.test.mjs */
import tls from "node:tls";
import { Buffer } from "node:buffer";

const b64 = (s) => Buffer.from(s, "utf8").toString("base64");
const wrap = (s) => s.replace(/.{1,76}/g, "$&\r\n").trimEnd();
const word = (s) => "=?UTF-8?B?" + b64(s) + "?=";
/** Nagłówek dłuższy niż limit dzielimy na słowa po 40 bajtów, bez rozcinania znaków. */
export function header(s) {
  const out = []; let cur = "";
  for (const ch of String(s).replace(/[\r\n]+/g, " ")) { if (Buffer.byteLength(cur + ch) > 40) { out.push(word(cur)); cur = ""; } cur += ch; }
  out.push(word(cur)); return out.join("\r\n ");
}
export function message({ from, name, to, subject, text, html, headers = {}, id, date = new Date() }) {
  const b = "sib-" + id, part = (type, s) => `--${b}\r\nContent-Type: ${type}; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap(b64(s))}\r\n`;
  return [`From: ${header(name)} <${from}>`, `To: <${to}>`, `Subject: ${header(subject)}`, `Date: ${date.toUTCString().replace("GMT", "+0000")}`, `Message-ID: <${id}@${from.split("@")[1]}>`,
    ...Object.entries(headers).map(([k, v]) => `${k}: ${v}`), "MIME-Version: 1.0", `Content-Type: multipart/alternative; boundary="${b}"`, "", part("text/plain", text) + part("text/html", html) + `--${b}--`, ""].join("\r\n");
}

/** Łączy się i loguje, a potem wysyła list. Bez `mail` tylko sprawdza połączenie i hasło. Błąd SMTP rzuca wyjątek. */
export function smtp({ host, port, user, pass }, mail, ms = 20000) {
  const addr = /^[^\s<>"(),:;]+@[^\s<>"(),:;]+$/;
  if (mail && !(addr.test(mail.from) && addr.test(mail.to))) return Promise.reject(new Error("smtp adres"));
  return new Promise((ok, no) => {
    const s = tls.connect({ host, port, servername: host }); let buf = "", want = null, done = false;
    const end = (e) => { if (done) return; done = true; clearTimeout(t); s.destroy(); if (e) no(e); else ok(true); };
    const t = setTimeout(() => end(new Error("smtp czas")), ms);
    s.on("error", end); s.on("close", () => end(new Error("smtp rozłączony")));
    s.on("data", (d) => {
      buf += d.toString("utf8");
      const m = buf.match(/(?:^|\r\n)(\d{3})(?: [^\r\n]*)?\r\n$/); if (!m || !want) return;
      const r = want, full = buf; buf = ""; want = null; r([+m[1], full]);
    });
    const reply = () => new Promise((r) => { want = r; });
    const cmd = async (line, code, label) => { const p = reply(); if (line != null) s.write(line + "\r\n"); const [c, txt] = await p; if (c !== code) throw new Error("smtp " + label + " " + c + " " + txt.slice(0, 120).replace(/\s+/g, " ")); };
    (async () => {
      await cmd(null, 220, "powitanie"); await cmd("EHLO shouldibuybitcoin", 250, "ehlo");
      if (user && pass) await cmd("AUTH PLAIN " + b64("\0" + user + "\0" + pass), 235, "logowanie");
      if (mail) { await cmd(`MAIL FROM:<${mail.from}>`, 250, "nadawca"); await cmd(`RCPT TO:<${mail.to}>`, 250, "odbiorca"); await cmd("DATA", 354, "data"); await cmd(message(mail).replace(/^\./gm, "..") + ".", 250, "treść"); }
      s.write("QUIT\r\n"); end();
    })().catch(end);
  });
}
