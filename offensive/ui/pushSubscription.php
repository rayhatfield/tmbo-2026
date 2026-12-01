<?php
	/* saves or forgets this browser's Web Push subscription for mention
	 * notifications. offensive/js/pushNotifications.js POSTs here from the
	 * settings page with csrf, action (subscribe or unsubscribe), endpoint, and
	 * for subscribe the browser's p256dh and auth keys. */
	set_include_path("../..");
	require_once("offensive/assets/header.inc");
	require_once("admin/mysqlConnectionInfo.inc");
	if(!isset($link) || !$link) $link = openDbConnection();
	require_once("offensive/assets/mentionNotify.inc");
	require_once("offensive/assets/webPush.inc");

	mustLogIn();
	header("Cache-Control: no-store");

	function fail($code, $message)
	{
		http_response_code($code);
		header("Content-Type: text/plain; charset=utf-8");
		echo $message;
		exit;
	}

	if($_SERVER['REQUEST_METHOD'] != "POST") fail(405, "POST only");
	if(!csrfValid()) fail(403, "missing or wrong csrf token");
	if(!webPushEnabled()) fail(503, "push notifications aren't set up on this server");
	if(TMBO::readonly()) fail(403, "this session is read-only");

	$action = isset($_POST['action']) ? $_POST['action'] : "";
	$endpoint = isset($_POST['endpoint']) ? (string)$_POST['endpoint'] : "";
	if(strlen($endpoint) > 1000 || !preg_match('#^https://[^/\s]+/\S*$#', $endpoint)) {
		fail(400, "bad endpoint");
	}
	$userid = me()->id();

	if($action == "subscribe") {
		$p256dh = isset($_POST['p256dh']) ? (string)$_POST['p256dh'] : "";
		$auth = isset($_POST['auth']) ? (string)$_POST['auth'] : "";
		$key = base64url_decode($p256dh);
		$secret = base64url_decode($auth);
		if($key === false || !webPushPeerKey($key) || $secret === false || strlen($secret) != 16) {
			fail(400, "bad subscription keys");
		}
		mentionNotifyStart($userid);
		// a browser keeps its endpoint across logins, so it moves to whoever
		// subscribed it last
		tmbo_query("INSERT INTO offensive_push_subscriptions (userid, endpoint, p256dh, auth, created)
		            VALUES ($userid, '".sqlEscape($endpoint)."', '".sqlEscape($p256dh)."', '".sqlEscape($auth)."', NOW())
		            ON DUPLICATE KEY UPDATE userid = VALUES(userid), p256dh = VALUES(p256dh), auth = VALUES(auth)");
	} else if($action == "unsubscribe") {
		tmbo_query("DELETE FROM offensive_push_subscriptions
		            WHERE userid = $userid AND endpoint = '".sqlEscape($endpoint)."'");
	} else {
		fail(400, "unknown action");
	}

	http_response_code(204);
?>