<?php
/* REST API: /wp-json/sib-konta/v1/… Wszystko metodą POST (bez pamięci podręcznej), JSON, tylko z adresu strony. */
if (!defined('ABSPATH')) { exit; }

const SIB_KONTA_NS = 'sib-konta/v1';

function sib_konta_err(string $code, int $status = 400): WP_Error { return new WP_Error($code, $code, ['status' => $status]); }

function sib_konta_routes(): void {
	$open = ['register', 'complete', 'login', 'forgot', 'reset', 'logout'];
	$private = ['me', 'logout_others', 'revoke', 'password', 'copy_get', 'copy_put', 'copy_delete', 'export', 'delete'];
	foreach (array_merge($open, $private) as $r) {
		register_rest_route(SIB_KONTA_NS, '/' . str_replace('_', '-', $r), [
			'methods' => 'POST',
			'permission_callback' => 'sib_konta_guard',
			'callback' => function (WP_REST_Request $q) use ($r, $private) {
				if (!in_array($r, $private, true)) { return ('sib_konta_do_' . $r)($q); }
				$s = sib_konta_session();
				return $s ? ('sib_konta_do_' . $r)($q, $s[0], $s[1]) : sib_konta_err('login_required', 401);
			},
		]);
	}
}
/** Żądanie musi przyjść ze strony (Origin) i jako JSON: obcy serwis nie wyśle go w imieniu użytkownika. */
function sib_konta_guard(WP_REST_Request $q) {
	$site = sib_konta_site();
	if ($site === '') { return sib_konta_err('off', 503); }
	if ((string) $q->get_header('origin') !== sib_konta_origin($site)) { return sib_konta_err('origin', 403); }
	if (!$q->is_json_content_type()) { return sib_konta_err('json', 415); }
	return true;
}
/* WordPress domyślnie odsyła dowolny Origin z prawem do ciasteczek. Dla tego API zostaje tylko adres strony. */
add_filter('rest_pre_serve_request', function ($served, $result, $request) {
	if (strpos($request->get_route(), '/' . SIB_KONTA_NS) !== 0) { return $served; }
	foreach (['Access-Control-Allow-Origin', 'Access-Control-Allow-Credentials', 'Access-Control-Allow-Methods', 'Access-Control-Allow-Headers'] as $h) { header_remove($h); }
	$o = sib_konta_origin(sib_konta_site());
	if ($o !== '' && $request->get_header('origin') === $o) {
		header("Access-Control-Allow-Origin: $o");
		header('Access-Control-Allow-Credentials: true');
		header('Access-Control-Allow-Methods: POST');
		header('Access-Control-Allow-Headers: Content-Type');
		header('Access-Control-Max-Age: 600');
	}
	header('Vary: Origin', false);
	header('Cache-Control: no-store, private');
	return $served;
}, 20, 3);

/* ---------- pomocnicze ---------- */
function sib_konta_str(WP_REST_Request $q, string $k): string { $v = $q->get_json_params()[$k] ?? ''; return is_string($v) ? $v : ''; }
function sib_konta_email(WP_REST_Request $q): string {
	$e = strtolower(trim(sib_konta_str($q, 'email')));
	return strlen($e) <= 100 && is_email($e) ? $e : '';
}
function sib_konta_lang(WP_REST_Request $q): string { return sib_konta_str($q, 'lang') === 'en' ? 'en' : 'pl'; }
function sib_konta_user_lang(WP_User $u): string { return get_user_meta($u->ID, 'sib_lang', true) === 'en' ? 'en' : 'pl'; }
function sib_konta_bad_password(string $p, string $email): string {
	if (mb_strlen($p) < 10) { return 'password_short'; }
	if (strlen($p) > 200) { return 'password_long'; }
	$low = mb_strtolower(trim($p));
	if (mb_strlen(trim($p)) < 10 || count(array_unique(mb_str_split($low))) < 5 || $low === $email || in_array($low, ['1234567890', '0123456789', 'qwertyuiop', 'password123', 'password1234', 'haslo12345', 'bitcoin123', 'bitcoin1234'], true)) { return 'password_weak'; }
	return '';
}
/** Limit wysyłania wiadomości: chroni czyjąś skrzynkę i opinię domeny. */
function sib_konta_mail_limit(string $email): bool {
	return sib_konta_hit('mail-ip:' . sib_konta_ip(), HOUR_IN_SECONDS) > 10 || sib_konta_hit('mail:' . $email, HOUR_IN_SECONDS) > 3;
}
function sib_konta_sign(string $body): string { return hash_hmac('sha256', 'sib-konta:' . $body, wp_salt('auth')); }

/* ---------- zakładanie konta ----------
   Konto powstaje dopiero po otwarciu linku z wiadomości i ustawieniu hasła. Do tego czasu nic nie zapisujemy,
   a osoba, która wpisze cudzy adres, nie pozna, czy konto istnieje, i nie ustawi do niego hasła. */
function sib_konta_do_register(WP_REST_Request $q) {
	$email = sib_konta_email($q); $lang = sib_konta_lang($q); $doc = sib_konta_str($q, 'terms');
	if (!$email) { return sib_konta_err('email'); }
	if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $doc)) { return sib_konta_err('terms'); }
	if (sib_konta_str($q, 'website') !== '') { return ['ok' => true]; } // pole-pułapka na boty
	if (sib_konta_mail_limit($email)) { return sib_konta_err('rate', 429); }
	if (email_exists($email)) {
		$sent = sib_konta_mail('exists', $email, $lang, '');
	} else {
		$body = rtrim(strtr(base64_encode(wp_json_encode(['e' => $email, 'l' => $lang, 'd' => $doc, 't' => time(), 'r' => bin2hex(random_bytes(8))])), '+/', '-_'), '=');
		$sent = sib_konta_mail('register', $email, $lang, sib_konta_site() . 'konto/#dokoncz=' . $body . '.' . sib_konta_sign($body));
	}
	return $sent ? ['ok' => true] : sib_konta_err('mail', 502);
}
function sib_konta_do_complete(WP_REST_Request $q) {
	$token = sib_konta_str($q, 'token'); $pass = sib_konta_str($q, 'password');
	$part = explode('.', $token);
	if (count($part) !== 2 || !hash_equals(sib_konta_sign($part[0]), $part[1])) { return sib_konta_err('link'); }
	$d = json_decode((string) base64_decode(strtr($part[0], '-_', '+/')), true);
	if (!is_array($d) || $d['t'] < time() - DAY_IN_SECONDS) { return sib_konta_err('link'); }
	if ($bad = sib_konta_bad_password($pass, $d['e'])) { return sib_konta_err($bad); }
	if (email_exists($d['e']) || sib_konta_hit('used:' . $token, 2 * DAY_IN_SECONDS) > 1) { return sib_konta_err('link_used'); }
	$id = wp_insert_user(['user_login' => 'sib_' . bin2hex(random_bytes(8)), 'user_email' => $d['e'], 'user_pass' => $pass, 'display_name' => 'Użytkownik', 'role' => 'subscriber', 'show_admin_bar_front' => 'false']);
	if (is_wp_error($id)) { sib_konta_forget_hits('used:' . $token); return sib_konta_err('server', 500); }
	update_user_meta($id, 'sib_lang', $d['l']);
	update_user_meta($id, 'sib_consents', [['doc' => 'terms', 'version' => $d['d'], 'accepted_at' => gmdate('c', $d['t']), 'confirmed_at' => gmdate('c')]]);
	sib_konta_start_session(get_userdata($id), true);
	return ['ok' => true];
}

/* ---------- logowanie ---------- */
function sib_konta_do_login(WP_REST_Request $q) {
	$email = sib_konta_email($q); $pass = sib_konta_str($q, 'password'); $ip = sib_konta_ip();
	if (!$email || $pass === '' || strlen($pass) > 200) { return sib_konta_err('credentials', 401); }
	$pair = "login:$ip:$email";
	if (sib_konta_hit("login-ip:$ip", 15 * MINUTE_IN_SECONDS) > 40 || sib_konta_hit($pair, 15 * MINUTE_IN_SECONDS) > 8 || sib_konta_hit("login-all:$email", HOUR_IN_SECONDS) > 60) { return sib_konta_err('rate', 429); }
	$u = get_user_by('email', $email);
	if ($u && !sib_konta_is_client($u)) { $u = false; }
	static $dummy = null;
	$hash = $u ? $u->user_pass : ($dummy ??= sib_konta_dummy_hash());
	$ok = wp_check_password($pass, $hash, $u ? $u->ID : ''); // liczymy też bez konta, żeby czas odpowiedzi go nie zdradzał
	if (!$u || !$ok) { return sib_konta_err('credentials', 401); }
	sib_konta_forget_hits($pair); sib_konta_forget_hits("login-all:$email");
	sib_konta_start_session(get_userdata($u->ID), !empty($q->get_json_params()['remember']));
	return ['ok' => true];
}
function sib_konta_dummy_hash(): string {
	$h = get_option('sib_konta_dummy');
	if (!is_string($h) || $h === '') { $h = wp_hash_password(bin2hex(random_bytes(16))); update_option('sib_konta_dummy', $h, false); }
	return $h;
}
function sib_konta_do_logout(WP_REST_Request $q) {
	global $wpdb;
	if ($s = sib_konta_session()) { $wpdb->delete($wpdb->prefix . 'sib_sessions', ['id' => $s[1]]); }
	sib_konta_cookie('', 1);
	return ['ok' => true];
}

/* ---------- hasło ---------- */
function sib_konta_do_forgot(WP_REST_Request $q) {
	$email = sib_konta_email($q); $lang = sib_konta_lang($q);
	if (!$email) { return sib_konta_err('email'); }
	if (sib_konta_mail_limit($email)) { return sib_konta_err('rate', 429); }
	$u = get_user_by('email', $email);
	if ($u && sib_konta_is_client($u)) {
		add_action('shutdown', function () use ($u, $email, $lang) { // po wysłaniu odpowiedzi, żeby jej czas nie zdradzał konta
			if (function_exists('fastcgi_finish_request')) { fastcgi_finish_request(); }
			$key = get_password_reset_key($u);
			if (is_wp_error($key) || !sib_konta_mail('reset', $email, $lang, sib_konta_site() . 'konto/#reset=' . $u->ID . '.' . $key)) { error_log('[sib-konta] nie wysłano linku do zmiany hasła'); }
		});
	}
	return ['ok' => true];
}
function sib_konta_do_reset(WP_REST_Request $q) {
	$part = explode('.', sib_konta_str($q, 'token'), 2); $pass = sib_konta_str($q, 'password');
	if (sib_konta_hit('reset-ip:' . sib_konta_ip(), HOUR_IN_SECONDS) > 30) { return sib_konta_err('rate', 429); }
	$u = count($part) === 2 ? get_userdata((int) $part[0]) : false;
	if (!$u || !sib_konta_is_client($u) || is_wp_error(check_password_reset_key($part[1], $u->user_login))) { return sib_konta_err('link'); }
	if ($bad = sib_konta_bad_password($pass, strtolower($u->user_email))) { return sib_konta_err($bad); }
	return sib_konta_set_password($u, $pass);
}
function sib_konta_do_password(WP_REST_Request $q, WP_User $u) {
	if ($e = sib_konta_confirm($q, $u)) { return $e; }
	$pass = sib_konta_str($q, 'new');
	if ($bad = sib_konta_bad_password($pass, strtolower($u->user_email))) { return sib_konta_err($bad); }
	return sib_konta_set_password($u, $pass);
}
function sib_konta_set_password(WP_User $u, string $pass): array {
	wp_set_password($pass, $u->ID); // kasuje też link do zmiany hasła
	WP_Session_Tokens::get_instance($u->ID)->destroy_all();
	sib_konta_drop_sessions($u->ID);
	sib_konta_start_session(get_userdata($u->ID), true);
	sib_konta_mail('changed', $u->user_email, sib_konta_user_lang($u), '');
	return ['ok' => true];
}
/** Zmiana hasła i usunięcie konta wymagają podania obecnego hasła. */
function sib_konta_confirm(WP_REST_Request $q, WP_User $u): ?WP_Error {
	$k = 'confirm:' . $u->ID;
	if (sib_konta_hit($k, 15 * MINUTE_IN_SECONDS) > 8) { return sib_konta_err('rate', 429); }
	if (!wp_check_password(sib_konta_str($q, 'password'), $u->user_pass, $u->ID)) { return sib_konta_err('password_wrong', 403); }
	sib_konta_forget_hits($k);
	return null;
}

/* ---------- konto ---------- */
function sib_konta_sessions(int $user, int $current): array {
	global $wpdb;
	$rows = $wpdb->get_results($wpdb->prepare("SELECT id, created, seen, ua FROM {$wpdb->prefix}sib_sessions WHERE user_id = %d AND expires > %d ORDER BY seen DESC", $user, time()));
	return array_map(fn($r) => ['id' => (int) $r->id, 'current' => (int) $r->id === $current, 'created' => gmdate('c', (int) $r->created), 'seen' => gmdate('c', (int) $r->seen), 'ua' => $r->ua], $rows);
}
function sib_konta_do_me(WP_REST_Request $q, WP_User $u, int $sid) {
	$c = sib_konta_copy($u->ID);
	return ['email' => $u->user_email, 'created' => mysql2date('c', $u->user_registered . ' UTC', false), 'consents' => get_user_meta($u->ID, 'sib_consents', true) ?: [],
		'sessions' => sib_konta_sessions($u->ID, $sid), 'copy' => $c ? ['rev' => $c['rev'], 'at' => $c['at']] : null];
}
function sib_konta_do_logout_others(WP_REST_Request $q, WP_User $u, int $sid) { sib_konta_drop_sessions($u->ID, $sid); return ['ok' => true]; }
function sib_konta_do_revoke(WP_REST_Request $q, WP_User $u) {
	global $wpdb;
	$wpdb->delete($wpdb->prefix . 'sib_sessions', ['id' => (int) ($q->get_json_params()['id'] ?? 0), 'user_id' => $u->ID]);
	return ['ok' => true];
}
function sib_konta_do_delete(WP_REST_Request $q, WP_User $u) {
	if ($e = sib_konta_confirm($q, $u)) { return $e; }
	require_once ABSPATH . 'wp-admin/includes/user.php';
	if (!wp_delete_user($u->ID)) { return sib_konta_err('server', 500); }
	sib_konta_cookie('', 1);
	return ['ok' => true];
}
function sib_konta_do_export(WP_REST_Request $q, WP_User $u, int $sid) {
	$c = sib_konta_copy($u->ID);
	return ['exported_at' => gmdate('c'), 'account' => sib_konta_do_me($q, $u, $sid), 'data' => $c ? json_decode($c['json']) : null];
}

/* ---------- kopia ustawień i portfela: tylko na wyraźne polecenie użytkownika ---------- */
function sib_konta_do_copy_get(WP_REST_Request $q, WP_User $u) {
	$c = sib_konta_copy($u->ID);
	return $c ? ['rev' => $c['rev'], 'at' => $c['at'], 'data' => json_decode($c['json'])] : sib_konta_err('no_copy', 404);
}
function sib_konta_do_copy_put(WP_REST_Request $q, WP_User $u) {
	global $wpdb;
	if (sib_konta_hit('copy:' . $u->ID, HOUR_IN_SECONDS) > 60) { return sib_konta_err('rate', 429); }
	$p = $q->get_json_params(); $data = $p['data'] ?? null;
	if (!is_array($data) || !$data) { return sib_konta_err('data'); }
	foreach ($data as $k => $v) { if (!in_array($k, SIB_KONTA_KEYS, true) || !is_string($v)) { return sib_konta_err('data'); } }
	$json = wp_json_encode($data);
	if ($json === false || strlen($json) > SIB_KONTA_MAX) { return sib_konta_err('too_big', 413); }
	$lock = 'sib_copy_' . $wpdb->prefix . $u->ID;
	if ((int) $wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s, 5)', $lock)) !== 1) { return sib_konta_err('server', 503); }
	wp_cache_delete($u->ID, 'user_meta');
	$old = sib_konta_copy($u->ID); $rev = $old['rev'] ?? 0;
	if ((int) ($p['rev'] ?? 0) !== $rev) { // na koncie jest nowsza kopia z innego urządzenia
		$out = sib_konta_err('conflict', 409);
	} else {
		$new = ['rev' => $rev + 1, 'at' => gmdate('c'), 'json' => $json];
		$out = update_user_meta($u->ID, 'sib_copy', wp_slash($new)) ? ['rev' => $new['rev'], 'at' => $new['at']] : sib_konta_err('server', 500);
	}
	$wpdb->query($wpdb->prepare('SELECT RELEASE_LOCK(%s)', $lock));
	return $out;
}
function sib_konta_do_copy_delete(WP_REST_Request $q, WP_User $u) { delete_user_meta($u->ID, 'sib_copy'); return ['ok' => true]; }
