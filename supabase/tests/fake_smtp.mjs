// Udawana skrzynka nadawcy: SMTP z szyfrowaniem i logowaniem. onMail dostaje { user, from, to, subject, text, html, raw }.
import tls from "node:tls";
const word = (s) => s.replace(/\r\n /g, "").replace(/=\?UTF-8\?B\?([^?]*)\?=/g, (_, b) => Buffer.from(b, "base64").toString("latin1"));
const dec = (s) => Buffer.from(word(s), "latin1").toString("utf8");
export function parse(raw) {
  const [head, ...rest] = raw.split("\r\n\r\n"), body = rest.join("\r\n\r\n"), h = (k) => dec((head.replace(/\r\n (?==\?)/g, "").match(new RegExp("^" + k + ": (.*)$", "mi")) || [, ""])[1]);
  const part = (t) => { const m = body.match(new RegExp("Content-Type: " + t + "[^\\r]*\\r\\n[^\\r]*\\r\\n\\r\\n([A-Za-z0-9+/=\\r\\n]*)")); return m ? Buffer.from(m[1], "base64").toString("utf8") : ""; };
  return { from: h("From"), to: h("To"), subject: h("Subject"), unsub: h("List-Unsubscribe"), text: part("text/plain"), html: part("text/html"), raw };
}
export function fakeSmtp(cert, onMail, accept = () => true) {
  return tls.createServer(cert, (s) => {
    let buf = "", data = false, user = null; const w = (t) => s.write(t + "\r\n"); s.on("error", () => {}); w("220 test ESMTP");
    s.on("data", (d) => { buf += d; for (;;) {
      if (data) { const i = buf.indexOf("\r\n.\r\n"); if (i < 0) return; onMail({ user, ...parse(buf.slice(0, i + 2).replace(/^\.\./gm, ".")) }); buf = buf.slice(i + 5); data = false; w("250 ok"); continue; }
      const i = buf.indexOf("\r\n"); if (i < 0) return; const l = buf.slice(0, i); buf = buf.slice(i + 2);
      if (/^EHLO/.test(l)) { w("250-test"); w("250-SIZE 35882577"); w("250 AUTH PLAIN"); }
      else if (/^AUTH PLAIN /.test(l)) { const a = Buffer.from(l.slice(11), "base64").toString().split("\0"); if (accept() && a[2] === "abcdefghijklmnop") { user = a[1]; w("235 ok"); } else w("535 5.7.8 Username and Password not accepted"); }
      else if (/^DATA/.test(l)) { if (!user) { w("530 login"); continue; } data = true; w("354 go"); }
      else if (/^QUIT/.test(l)) { w("221 bye"); s.end(); } else w(user ? "250 ok" : "530 login"); } });
  });
}
