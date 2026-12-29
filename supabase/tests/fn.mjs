// Uruchamia supabase/functions/alerts/index.ts w Node (22.18+), bez Deno: udaje ceny, fazę rynku, serwery push i skrzynkę nadawcy. Tylko do testów lokalnych.
// http://127.0.0.1:8094 funkcja, http://127.0.0.1:8095 sterowanie: POST {usd, gone, down, phase, smtp} ustawia, GET oddaje wysłane.
import http from "node:http";
import fs from "node:fs";
import { fakeSmtp } from "./fake_smtp.mjs";
import { createECDH, createDecipheriv, hkdfSync } from "node:crypto";
const S = { usd: 60000, gone: false, down: false, phase: "accum", smtp: true, sent: [], mails: [] }, real = globalThis.fetch;
// stałe klucze testowej „przeglądarki”: te same dostaje udawany PushManager w nowa/tests/powiadomienia.cjs
const ec = createECDH("prime256v1"); ec.setPrivateKey(Buffer.alloc(32, 7)); const AUTH = Buffer.alloc(16, 9);
function open(b) {
  const salt = b.subarray(0, 16), as = b.subarray(21, 86), ct = b.subarray(86), h = (ikm, s, info, n) => Buffer.from(hkdfSync("sha256", ikm, s, info, n));
  const ikm = h(ec.computeSecret(as), AUTH, Buffer.concat([Buffer.from("WebPush: info\0"), ec.getPublicKey(), as]), 32);
  const d = createDecipheriv("aes-128-gcm", h(ikm, salt, "Content-Encoding: aes128gcm\0", 16), h(ikm, salt, "Content-Encoding: nonce\0", 12)); d.setAuthTag(ct.subarray(-16));
  return JSON.parse(Buffer.concat([d.update(ct.subarray(0, -16)), d.final()]).subarray(0, -1).toString());
}
const J = (x, s = 200) => new Response(JSON.stringify(x), { status: s });
globalThis.fetch = async (u, o) => {
  const { hostname: h } = new URL(u);
  if (h === "localhost") return real(u, o);
  if (h === "fcm.googleapis.com") { if (S.gone) return J({}, 410); S.sent.push({ to: u, ...open(Buffer.from(o.body)) }); return J({}, 201); }
  if (S.down) return J({}, 503);
  if (h === "aceontheriver43.github.io") return J({ phase: { runs: [{ ph: "bear" }, { ph: S.phase }] } });
  if (h === "api.kraken.com") return J({ result: { XXBTZUSD: { c: [S.usd] }, XXBTZEUR: { c: [S.usd * 0.9] } } });
  if (h === "api.nbp.pl") return J({ rates: [{ mid: /eur/.test(u) ? 4.4 : 4 }] });
  throw new Error("nieznany host " + h);
};
let handler; const ENV = { SUPABASE_URL: "http://localhost:8091", SUPABASE_SECRET_KEYS: '{"default":"test-secret"}', SUPABASE_PUBLISHABLE_KEYS: '{"default":"test"}', SMTP_HOST: "localhost", SMTP_PORT: "8096", SMTP_USER: "alerty@example.test", SMTP_PASS: "abcd efgh ijkl mnop" };
fakeSmtp({ key: fs.readFileSync(process.env.CERT + "/smtp.key"), cert: fs.readFileSync(process.env.CERT + "/smtp.pem") }, (m) => S.mails.push(m), () => S.smtp).listen(8096, "localhost");
globalThis.Deno = { env: { get: (k) => ENV[k] }, serve: (f) => { handler = f; } };
await import("../functions/alerts/index.ts");
const body = async (q) => { const c = []; for await (const x of q) c.push(x); return Buffer.concat(c); };
http.createServer(async (q, s) => {
  const b = await body(q), r = await handler(new Request("http://localhost:8091" + q.url, { method: q.method, headers: q.headers, body: b.length ? b : undefined }));
  s.writeHead(r.status, { "Content-Type": "application/json", ...(r.headers.get("location") ? { Location: r.headers.get("location") } : {}) }); s.end(await r.text());
}).listen(8094, "127.0.0.1");
http.createServer(async (q, s) => { const b = await body(q); if (b.length) Object.assign(S, JSON.parse(b)); s.end(JSON.stringify(S)); }).listen(8095, "127.0.0.1");
