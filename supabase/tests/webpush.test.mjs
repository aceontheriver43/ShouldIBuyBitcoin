// Test: szyfrowanie Web Push (RFC 8291) – odszyfrowujemy tak, jak zrobiłaby to przeglądarka. Uruchom: node --test supabase/tests/
import test from "node:test";
import assert from "node:assert/strict";
import { encryptPayload, b64u, unb64u, newVapidJwk, vapidPublic, _test } from "../functions/alerts/webpush.js";
const { hmac, concat, vapidHeader } = _test;
const enc = new TextEncoder();

async function browserKeys() {
  const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  return { kp, sub: { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh: b64u(pub), auth: b64u(auth) } }, pub, auth };
}
async function decrypt(body, kp, pub, auth) {
  const salt = body.slice(0, 16), idlen = body[20], asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
  const asKey = await crypto.subtle.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: asKey }, kp.privateKey, 256));
  const prkKey = await hmac(auth, ecdh);
  const ikm = await hmac(prkKey, concat(enc.encode("WebPush: info\0"), pub, asPub, new Uint8Array([1])));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, key, ct));
  assert.equal(plain[plain.length - 1], 2, "ogranicznik ostatniego rekordu");
  return new TextDecoder().decode(plain.slice(0, -1));
}

test("zaszyfrowaną wiadomość da się odszyfrować kluczem przeglądarki", async () => {
  const b = await browserKeys();
  const msg = JSON.stringify({ t: "BTC osiągnął Twój poziom 180 000 zł", b: "Cena teraz: 179 500 zł." });
  const body = await encryptPayload(b.sub, msg);
  assert.equal(new DataView(body.buffer).getUint32(16), 4096);
  assert.equal(await decrypt(body, b.kp, b.pub, b.auth), msg);
});

test("podpis VAPID jest poprawnym ES256 i zawiera klucz publiczny", async () => {
  const jwk = await newVapidJwk();
  const h = await vapidHeader("https://fcm.googleapis.com/fcm/send/abc", jwk, "mailto:test@example.com");
  const m = h.match(/^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/); assert.ok(m);
  assert.equal(m[4], vapidPublic(jwk));
  const claims = JSON.parse(new TextDecoder().decode(unb64u(m[2])));
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  const pub = await crypto.subtle.importKey("raw", unb64u(m[4]), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  assert.ok(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, unb64u(m[3]), enc.encode(m[1] + "." + m[2])));
});

test("zgodność z wektorem testowym RFC 8291 (Appendix A)", async () => {
  const asPubRaw = unb64u("BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8");
  const jwk = { kty: "EC", crv: "P-256", d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw", x: b64u(asPubRaw.slice(1, 33)), y: b64u(asPubRaw.slice(33)), ext: true };
  const privateKey = await crypto.subtle.importKey("jwk", jwk, { name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const publicKey = await crypto.subtle.importKey("raw", asPubRaw, { name: "ECDH", namedCurve: "P-256" }, true, []);
  const sub = { endpoint: "https://push.example.net/x", keys: { p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" } };
  const body = await encryptPayload(sub, "When I grow up, I want to be a watermelon", { salt: unb64u("DGv6ra1nlYgDCS1FRnbzlw"), asKeys: { privateKey, publicKey } });
  assert.equal(b64u(body), "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
});
