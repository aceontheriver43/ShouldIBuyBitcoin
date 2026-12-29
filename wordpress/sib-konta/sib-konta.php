<?php
/**
 * Plugin Name: Should I Buy Bitcoin? – konta
 * Description: Rejestracja, logowanie i kopia ustawień dla strony Should I Buy Bitcoin?. Strona łączy się z tą wtyczką przez REST API.
 * Version: 0.1.0
 * Requires at least: 6.4
 * Requires PHP: 8.0
 * License: GPL-2.0-or-later
 */
if (!defined('ABSPATH')) { exit; }

const SIB_KONTA_DB = '1';
require __DIR__ . '/includes/store.php';
require __DIR__ . '/includes/mail.php';
require __DIR__ . '/includes/api.php';

register_activation_hook(__FILE__, 'sib_konta_install');
register_deactivation_hook(__FILE__, function () { wp_clear_scheduled_hook('sib_konta_cleanup'); });
add_action('plugins_loaded', function () { if (get_option('sib_konta_db') !== SIB_KONTA_DB) { sib_konta_install(); } });
add_action('init', function () { if (!wp_next_scheduled('sib_konta_cleanup')) { wp_schedule_event(time() + 3600, 'daily', 'sib_konta_cleanup'); } });
add_action('sib_konta_cleanup', 'sib_konta_cleanup');
add_action('deleted_user', 'sib_konta_drop_sessions');
add_action('rest_api_init', 'sib_konta_routes');

/** Adres strony, np. https://twojadomena.pl/nowa/. Pusty = konta wyłączone. */
function sib_konta_site(): string {
	$u = (string) get_option('sib_konta_site', '');
	return $u === '' ? '' : trailingslashit($u);
}
function sib_konta_origin(string $url): string {
	$p = wp_parse_url($url);
	if (empty($p['scheme']) || empty($p['host'])) { return ''; }
	return strtolower($p['scheme'] . '://' . $p['host']) . (isset($p['port']) ? ':' . $p['port'] : '');
}
function sib_konta_clean_site($v): string {
	$v = esc_url_raw(trim((string) $v), ['https', 'http']);
	if ($v === '') { return ''; }
	$host = wp_parse_url($v, PHP_URL_HOST);
	if (wp_parse_url($v, PHP_URL_SCHEME) !== 'https' && !in_array($host, ['localhost', '127.0.0.1'], true)) {
		add_settings_error('sib_konta_site', 'https', 'Adres strony musi zaczynać się od https://.');
		return (string) get_option('sib_konta_site', '');
	}
	return trailingslashit(strtok($v, '?#'));
}

/* ---------- Ustawienia → Konta na stronie ---------- */
add_action('admin_init', function () { register_setting('sib_konta', 'sib_konta_site', ['type' => 'string', 'sanitize_callback' => 'sib_konta_clean_site', 'default' => '']); });
add_action('admin_menu', function () {
	add_options_page('Konta na stronie', 'Konta na stronie', 'manage_options', 'sib-konta', function () {
		if (!current_user_can('manage_options')) { return; }
		echo '<div class="wrap"><h1>Konta na stronie Should I Buy Bitcoin?</h1><form method="post" action="options.php">';
		settings_fields('sib_konta');
		echo '<table class="form-table"><tr><th scope="row"><label for="sib_konta_site">Adres strony</label></th><td><input class="regular-text" type="url" id="sib_konta_site" name="sib_konta_site" value="' . esc_attr(get_option('sib_konta_site', '')) . '" placeholder="https://twojadomena.pl/nowa/"><p class="description">Tylko z tego adresu można zakładać konta i się logować. Puste pole wyłącza konta. Strona i WordPress muszą działać w tej samej domenie, np. twojadomena.pl i konto.twojadomena.pl.</p></td></tr>';
		echo '<tr><th scope="row">Adres dla strony</th><td><code>' . esc_html(rest_url('sib-konta/v1/')) . '</code><p class="description">Wpisz go w <code>nowa/src/site.json</code> w polu <code>accounts</code>.</p></td></tr>';
		echo '<tr><th scope="row">Użytkownicy</th><td><a href="' . esc_url(admin_url('users.php')) . '">Lista kont</a></td></tr></table>';
		submit_button();
		echo '</form></div>';
	});
});
