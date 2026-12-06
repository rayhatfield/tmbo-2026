<?php
	require_once( 'offensive/assets/tabs.inc' );

	function start() {
		mustLogIn();
	}

	function title() {
		return "[ tmbo ] : donate";
	}

	function body() {
		tabs();
		donationBox();
	}
?>
