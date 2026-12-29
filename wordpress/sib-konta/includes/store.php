<?php
/* Sesje, limity prób i kopia danych użytkownika. */
if (!defined('ABSPATH')) { exit; }

function sib_konta_install(): void {
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	$c = $wpdb->get_charset_collate();
	dbDelta("CREATE TABLE {$wpdb->prefix}sib_sessions (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  user_id bigint(20) unsigned NOT NULL,
  token char(64) NOT NULL,
  pass char(64) NOT NULL,
  created int(10) unsigned NOT NULL,
  seen int(10) unsigned NOT NULL,
  expires int(10) unsigned NOT NULL,
  ua varchar(200) NOT NULL DEFAULT '',
  PRIMARY KEY  (id),
  UNIQUE KEY token (token),
  KEY user_id (user_id)
) $c;");
	dbDelta("CREATE TABLE {$wpdb->prefix}sib_limits (
  k char(64) NOT NULL,
  n int(10) unsigned NOT NULL,
  expires int(10) unsigned NOT NULL,
  PRIMARY KEY  (k)
) $c;");
	update_option('sib_konta_db', SIB_KONTA_DB);
}
function sib_konta_cleanup(): void {
	global $wpdb;
	$wpdb->query($wpdb->prepare("DELETE FROM {$wpdb->prefix}sib_sessions WHERE expires < %d", time()));
	$wpdb->query($wpdb->prepare("DELETE FROM {$wpdb->prefix}sib_limits WHERE expires < %d", time()));
}

/* ---------- limity ---------- */
function sib_konta_limit_key(string $k): string { return hash_hmac('sha256', $k, wp_salt('nonce')); }
/** Dolicza próbę i zwraca ich liczbę w oknie. Jedno zapytanie, więc równoległe próby też się liczą. */
function sib_konta_hit(string $k, int $window): int {
	global $wpdb;
	$t = time(); $key = sib_konta_limit_key($k); $table = $wpdb->prefix . 'sib_limits';
	$wpdb->query($wpdb->prepare("INSERT INTO $table (k, n, expires) VALUES (%s, 1, %d) ON DUPLICATE KEY UPDATE n = IF(expires < %d, 1, n + 1), expires = IF(expires < %d, %d, expires)", $key, $t + $window, $t, $t, $t + $window));
	$n = $wpdb->get_var($wpdb->prepare("SELECT n FROM $table WHERE k = %s", $key));
	return $n === null ? PHP_INT_MAX : (int) $n; // baza nie odpowiada: nie przepuszczamy prób
}
function sib_konta_forget_hits(string $k): void {
	global $wpdb;
	$wpdb->delete($wpdb->prefix . 'sib_limits', ['k' => sib_konta_limit_key($k)]);
}
function sib_konta_ip(): string {
	$ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
	$bin = @inet_pton($ip);
	return $bin !== false && strlen($bin) === 16 ? bin2hex(substr($bin, 0, 8)) : $ip; // IPv6: jedna sieć /64 to jeden użytkownik
}

/* ---------- sesje ---------- */
function sib_konta_cookie_name(): string { return is_ssl() ? '__Host-sib_konto' : 'sib_konto'; }
function sib_konta_cookie(string $value, int $expires): void {
	setcookie(sib_konta_cookie_name(), $value, ['expires' => $expires, 'path' => '/', 'secure' => is_ssl(), 'httponly' => true, 'samesite' => 'Strict']);
}
/** Skrót hasła w sesji: każda zmiana hasła, także w panelu WordPressa, unieważnia stare sesje. */
function sib_konta_pass_mark(WP_User $u): string { return hash_hmac('sha256', $u->user_pass, wp_salt('auth')); }

function sib_konta_start_session(WP_User $u, bool $remember): void {
	global $wpdb;
	$t = time(); $token = bin2hex(random_bytes(32)); $table = $wpdb->prefix . 'sib_sessions';
	$ttl = $remember ? 30 * DAY_IN_SECONDS : DAY_IN_SECONDS;
	$wpdb->insert($table, ['user_id' => $u->ID, 'token' => hash('sha256', $token), 'pass' => sib_konta_pass_mark($u), 'created' => $t, 'seen' => $t, 'expires' => $t + $ttl,
		'ua' => substr(sanitize_text_field(wp_unslash($_SERVER['HTTP_USER_AGENT'] ?? '')), 0, 200)]);
	$old = $wpdb->get_col($wpdb->prepare("SELECT id FROM $table WHERE user_id = %d ORDER BY id DESC LIMIT 100 OFFSET 20", $u->ID));
	foreach ($old as $id) { $wpdb->delete($table, ['id' => $id]); }
	sib_konta_cookie($token, $remember ? $t + $ttl : 0);
}
/** @return array{0:WP_User,1:int}|null użytkownik i numer sesji */
function sib_konta_session(): ?array {
	global $wpdb;
	$token = $_COOKIE[sib_konta_cookie_name()] ?? '';
	if (!is_string($token) || !preg_match('/^[0-9a-f]{64}$/', $token)) { return null; }
	$table = $wpdb->prefix . 'sib_sessions';
	$s = $wpdb->get_row($wpdb->prepare("SELECT * FROM $table WHERE token = %s AND expires > %d", hash('sha256', $token), time()));
	$u = $s ? get_userdata((int) $s->user_id) : false;
	if (!$u || !sib_konta_is_client($u)) { return null; }
	if (!hash_equals($s->pass, sib_konta_pass_mark($u))) { $wpdb->delete($table, ['id' => $s->id]); return null; }
	if ($s->seen < time() - HOUR_IN_SECONDS) { $wpdb->update($table, ['seen' => time()], ['id' => $s->id]); }
	return [$u, (int) $s->id];
}
function sib_konta_drop_sessions(int $user, int $except = 0): void {
	global $wpdb;
	$wpdb->query($wpdb->prepare("DELETE FROM {$wpdb->prefix}sib_sessions WHERE user_id = %d AND id <> %d", $user, $except));
}
/** Redakcja i administratorzy logują się tylko przez wp-admin, nigdy przez stronę. */
function sib_konta_is_client(WP_User $u): bool { return !user_can($u, 'edit_posts') && !is_super_admin($u->ID); }

/* ---------- kopia danych z przeglądarki ---------- */
const SIB_KONTA_KEYS = ['sib:wp:v1', 'sib:app:dca', 'sib:app:exit', 'sib:mode', 'sib:phase-watch'];
const SIB_KONTA_MAX = 262144;

function sib_konta_copy(int $user): ?array {
	$c = get_user_meta($user, 'sib_copy', true);
	return is_array($c) && isset($c['rev'], $c['at'], $c['json']) ? $c : null;
}
