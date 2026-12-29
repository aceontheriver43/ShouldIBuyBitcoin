<?php
/* Wiadomości e-mail: zwykły tekst, bez obrazków i śledzenia. */
if (!defined('ABSPATH')) { exit; }

function sib_konta_mail(string $kind, string $to, string $lang, string $link): bool {
	$site = sib_konta_site(); $en = $lang === 'en';
	$sign = "\n\nShould I Buy Bitcoin?\n$site";
	$m = [
		'register' => $en
			? ['Finish creating your account', "Hi,\n\nopen this link to set a password and create your free account:\n$link\n\nThe link works for 24 hours. If you did not ask for an account, ignore this message. No account will be created."]
			: ['Dokończ zakładanie konta', "Cześć,\n\notwórz ten link, żeby ustawić hasło i założyć darmowe konto:\n$link\n\nLink działa 24 godziny. Jeśli to nie Ty, zignoruj tę wiadomość. Konto nie powstanie."],
		'exists' => $en
			? ['You already have an account', "Hi,\n\nsomeone tried to create an account with this address, but you already have one. Log in here:\n{$site}konto/\n\nForgot your password? You can set a new one here:\n{$site}konto/#haslo\n\nIf it was not you, you do not need to do anything."]
			: ['Masz już konto', "Cześć,\n\nktoś próbował założyć konto na ten adres, ale już je masz. Zaloguj się tutaj:\n{$site}konto/\n\nNie pamiętasz hasła? Nowe ustawisz tutaj:\n{$site}konto/#haslo\n\nJeśli to nie Ty, nie musisz nic robić."],
		'reset' => $en
			? ['Set a new password', "Hi,\n\nopen this link to set a new password:\n$link\n\nThe link works for 24 hours. If you did not ask for it, ignore this message. Your password stays the same."]
			: ['Ustaw nowe hasło', "Cześć,\n\notwórz ten link, żeby ustawić nowe hasło:\n$link\n\nLink działa 24 godziny. Jeśli to nie Ty, zignoruj tę wiadomość. Hasło się nie zmieni."],
		'changed' => $en
			? ['Your password was changed', "Hi,\n\nyour account password has just been changed and other devices have been logged out.\n\nIf it was not you, set a new password right away:\n{$site}konto/#haslo"]
			: ['Twoje hasło zostało zmienione', "Cześć,\n\nhasło do Twojego konta zostało właśnie zmienione, a inne urządzenia wylogowane.\n\nJeśli to nie Ty, od razu ustaw nowe hasło:\n{$site}konto/#haslo"],
	][$kind];
	return wp_mail($to, $m[0] . ' – Should I Buy Bitcoin?', $m[1] . $sign);
}
