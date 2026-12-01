<?php
/* Web Push (RFC 8030) with VAPID (RFC 8292) and encrypted payloads
 * (RFC 8291, aes128gcm from RFC 8188), using only PHP's openssl and hash
 * extensions: no library to install.
 *
 * the browser's push service (Google, Mozilla, Apple) relays each message for
 * free. one message is one HTTPS POST to the subscription's endpoint.
 *
 * the server's key pair is the vapid_private_key setting in admin/.config:
 * a P-256 private key as base64 DER. DEPLOYING has the command that makes one.
 * without it push is off: the settings page doesn't offer it and nothing sends. */

/* the server's private key, or null when push isn't set up on this host */
function webPushKey()
{
	global $config;
	static $key = false;

	if($key === false) {
		$key = null;
		if(is_array($config) && !empty($config['vapid_private_key'])) {
			$pem = "-----BEGIN PRIVATE KEY-----\n".
			       chunk_split(preg_replace('/\s+/', "", $config['vapid_private_key']), 64, "\n").
			       "-----END PRIVATE KEY-----\n";
			$key = openssl_pkey_get_private($pem);
			if(!$key) {
				trigger_error("vapid_private_key in admin/.config isn't a P-256 private key", E_USER_WARNING);
				$key = null;
			}
		}
	}
	return $key;
}

function webPushEnabled()
{
	return webPushKey() !== null;
}

function base64url_encode($bytes)
{
	return rtrim(strtr(base64_encode($bytes), "+/", "-_"), "=");
}

function base64url_decode($text)
{
	return base64_decode(strtr($text, "-_", "+/"), true);
}

/* a P-256 key's public point, uncompressed: 0x04 || x || y (65 bytes) */
function webPushPublicPoint($key)
{
	$ec = openssl_pkey_get_details($key)['ec'];
	return "\x04".str_pad($ec['x'], 32, "\0", STR_PAD_LEFT).str_pad($ec['y'], 32, "\0", STR_PAD_LEFT);
}

/* the server's public key, base64url, for PushManager.subscribe()'s
 * applicationServerKey */
function webPushPublicKey()
{
	return base64url_encode(webPushPublicPoint(webPushKey()));
}

/* an openssl key for a browser's p256dh: a 65-byte uncompressed point. false if
 * it isn't one. */
function webPushPeerKey($point)
{
	if(strlen($point) != 65 || $point[0] != "\x04") return false;
	// SubjectPublicKeyInfo for an id-ecPublicKey on prime256v1, then the point
	$der = hex2bin("3059301306072a8648ce3d020106082a8648ce3d030107034200").$point;
	return openssl_pkey_get_public("-----BEGIN PUBLIC KEY-----\n".
	                               chunk_split(base64_encode($der), 64, "\n").
	                               "-----END PUBLIC KEY-----\n");
}

/* a VAPID JWT for $audience (the endpoint's origin), signed ES256 */
function webPushJWT($audience)
{
	$header = base64url_encode(json_encode(array("typ" => "JWT", "alg" => "ES256")));
	$claims = base64url_encode(json_encode(array(
		"aud" => $audience,
		"exp" => time() + 12 * 3600,
		"sub" => "mailto:offensive@thismight.be")));
	if(!openssl_sign("$header.$claims", $der, webPushKey(), OPENSSL_ALGO_SHA256)) return false;

	// openssl gives a DER SEQUENCE of two INTEGERs; JWS wants r || s, 32 bytes each
	$offset = 2 + (ord($der[1]) & 0x80 ? ord($der[1]) & 0x7f : 0);
	$raw = "";
	for($i = 0; $i < 2; $i++) {
		$length = ord($der[$offset + 1]);
		$int = ltrim(substr($der, $offset + 2, $length), "\0");
		$raw .= str_pad($int, 32, "\0", STR_PAD_LEFT);
		$offset += 2 + $length;
	}
	return "$header.$claims.".base64url_encode($raw);
}

/* encrypts $plaintext for a subscription's keys (RFC 8291). returns the
 * aes128gcm body, or false if the keys are bad. */
function webPushEncrypt($plaintext, $p256dh, $auth)
{
	$uaPublic = base64url_decode($p256dh);
	$authSecret = base64url_decode($auth);
	if($uaPublic === false || $authSecret === false || strlen($authSecret) < 16) return false;
	$peer = webPushPeerKey($uaPublic);
	if(!$peer) return false;

	$local = openssl_pkey_new(array("private_key_type" => OPENSSL_KEYTYPE_EC, "curve_name" => "prime256v1"));
	$asPublic = webPushPublicPoint($local);
	$shared = openssl_pkey_derive($peer, $local, 32);
	if($shared === false) return false;

	$ikm = hash_hkdf("sha256", $shared, 32, "WebPush: info\0".$uaPublic.$asPublic, $authSecret);
	$salt = random_bytes(16);
	$cek = hash_hkdf("sha256", $ikm, 16, "Content-Encoding: aes128gcm\0", $salt);
	$nonce = hash_hkdf("sha256", $ikm, 12, "Content-Encoding: nonce\0", $salt);

	// one record, so it's the last: a 0x02 delimiter and no padding
	$ciphertext = openssl_encrypt($plaintext."\x02", "aes-128-gcm", $cek, OPENSSL_RAW_DATA, $nonce, $tag);
	if($ciphertext === false) return false;

	// header: salt, record size, key id length, key id (our public key)
	return $salt.pack("N", 4096).chr(65).$asPublic.$ciphertext.$tag;
}

/* sends $payload (a string, under 3KB) to one subscription. returns the push
 * service's HTTP status, or 0 if it couldn't be reached. 201 is success; 404
 * and 410 mean the subscription is gone and should be deleted. */
function webPushSend($endpoint, $p256dh, $auth, $payload)
{
	$parts = parse_url($endpoint);
	if(!$parts || $parts['scheme'] != "https" || empty($parts['host'])) return 0;
	$audience = "https://".$parts['host'].(isset($parts['port']) ? ":".$parts['port'] : "");

	$body = webPushEncrypt($payload, $p256dh, $auth);
	$jwt = webPushJWT($audience);
	if($body === false || $jwt === false) return 0;

	$context = stream_context_create(array("http" => array(
		"method" => "POST",
		"header" => implode("\r\n", array(
			"Authorization: vapid t=$jwt, k=".webPushPublicKey(),
			"Content-Type: application/octet-stream",
			"Content-Encoding: aes128gcm",
			// a day: the next notification would replace it anyway
			"TTL: 86400",
			"Urgency: normal")),
		"content" => $body,
		"timeout" => 10,
		"ignore_errors" => true)));
	$response = @file_get_contents($endpoint, false, $context);
	if($response === false || empty($http_response_header)) return 0;
	return preg_match('#^HTTP/\S+ (\d{3})#', $http_response_header[0], $m) ? (int)$m[1] : 0;
}

?>