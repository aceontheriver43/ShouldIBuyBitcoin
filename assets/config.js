/* Ustawienia strony. Jedyne miejsce, które trzeba edytować przy wdrożeniu. */
window.SITE_CONFIG = {
  // Adres formularza zapisów, np. "https://formspree.io/f/abcdwxyz" (darmowe konto Formspree).
  // Puste = formularz pokazuje "Zapisy ruszą wkrótce" i niczego nie wysyła.
  formEndpoint: "",
  // true tylko przy hostingu na Netlify (wbudowane Netlify Forms zamiast Formspree).
  netlifyForms: false,
  priceRefreshMs: 60000
};
