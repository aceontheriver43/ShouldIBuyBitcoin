<?php
if (!defined('WP_UNINSTALL_PLUGIN')) { exit; }
// Konta użytkowników WordPressa i ich kopie danych zostają. Znikają tylko sesje, liczniki i ustawienia.
global $wpdb;
$wpdb->query("DROP TABLE IF EXISTS {$wpdb->prefix}sib_sessions, {$wpdb->prefix}sib_limits");
delete_option('sib_konta_db');
delete_option('sib_konta_site');
delete_option('sib_konta_dummy');
