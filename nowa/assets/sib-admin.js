/* Dane właściciela strony – JEDYNE miejsce do uzupełnienia przed publicznym startem.
   Pojawią się automatycznie w nocie prawnej, regulaminie i polityce prywatności. */
window.SIB_ADMIN = {
  name: "",            // imię i nazwisko albo nazwa firmy, np. "Jan Kowalski" lub "Kowalski Media Jan Kowalski"
  address: "",         // adres do korespondencji (przy działalności: adres firmy)
  email: "sibbitcoin@gmail.com",           // e-mail kontaktowy, np. "kontakt@twojadomena.pl"
  nip: "",             // NIP – tylko jeśli prowadzisz działalność gospodarczą
  holdsBtc: null,      // true = posiadam bitcoina, false = nie posiadam (ujawnienie konfliktu interesów)
  updated: "29.12.2026"
};
(function () {
  var A = window.SIB_ADMIN || {};
  function fill() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-admin]"), function (el) {
      var k = el.getAttribute("data-admin"), v = A[k];
      if (k === "holdsBtc") { if (v === true || v === false) { el.textContent = v ? "posiada bitcoina (BTC) i może go kupować lub sprzedawać" : "nie posiada bitcoina (BTC)"; el.className = ""; } return; }
      if (k === "email" && v) { el.innerHTML = '<a href="mailto:' + v + '">' + v + "</a>"; el.className = ""; return; }
      if (v) { el.textContent = v; el.className = ""; }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fill); else fill();
})();
