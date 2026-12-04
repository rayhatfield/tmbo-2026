<?php
	set_include_path("..");
	require_once('offensive/assets/header.inc');
	require_once("offensive/assets/classes.inc");
	require_once("offensive/classes/assets.inc");

	/* the user can specify the redirect in the $_REQUEST['redirect'] variable.
	 * the location the redirect defaults to is /offensive/?c=main
	 */
	if(array_key_exists("redirect", $_REQUEST) && strlen($_REQUEST["redirect"]) > 0) {
		if(strpos($_REQUEST['redirect'], "//") === false) {
			$redirect = "https://".$_SERVER["HTTP_HOST"].$_REQUEST['redirect'];
		} else {
			$redirect = $_REQUEST['redirect'];
		}
	} else {
		$redirect = "";
	}

	// if the user is logged in already, redirect.
	if(login()) {
		/*
		 * if no redirect was requested, use the correct one from the
		 * user's preferences.
		 */
		if($redirect == "") {
			$redirect = Link::mainpage();
		}
		header( "Location: " . $redirect );
		exit;
	}

	$success = false;
	
	$name = isset($_REQUEST['howsername']) ? $_REQUEST['howsername'] : null;
	$pw = isset($_REQUEST['password']) ? $_REQUEST['password'] : null;
	if(login(array("u/p" => array($name, $pw)))) {
		/*
		 * if no redirect was requested, use the correct one from the
		 * user's preferences.
		 */
		if(!$redirect) {
			$redirect = Link::mainpage();
		}
		header( "Location: " . $redirect );
		exit;
	}
	
	$openRegistration = isOpenRegistration();

	// login attempt was ignored on purpose, and included a password
	if($success === null && array_key_exists('password', $_REQUEST)) {
		$prompt = false;
	}

?>
<!DOCTYPE html>
<html>
<head>
	<title><?= $_SERVER['HTTP_HOST'] ?> : do we know you?</title>
	<?php include 'includes/meta.inc'; ?>
	<?php
		include_once("analytics.inc");
		CSS::add("/styles/theme.css");
		CSS::add("/styles/oldskool.css");
		CSS::add("/styles/account.css");
		CSS::emit();
	?>
</head>
<body>

<main>
	<div class="contentbox">
		<div class="heading">do we know you?</div>
		<div class="bluebox">
			<form class="fieldform" action="./logn.php" method="post">
				<?php if($login_message) { ?>
					<p role="status"><?= $login_message ?></p>
				<?php } ?>
				<?php if($prompt) { ?>
					<label for="howsername">user name:</label>
					<input type="text" name="howsername" id="howsername" value="<?= htmlEscape($name ?? "") ?>" autocomplete="username" autocapitalize="none" autofocus required/>
					<label for="password">password:</label>
					<input type="password" name="password" id="password" autocomplete="current-password" required/>
					<label><input type="checkbox" name="rememberme" value="1"/> remember me</label>
					<input type="submit" value="log in"/>
				<?php } ?>
				<?php if($openRegistration) { ?>
					<p id="signup_link">
						new here? it's your lucky day.<br/>
						<a href="/offensive/registr.php">create an account</a>
					</p>
				<?php } ?>
				<?php if($redirect) { ?>
					<input type="hidden" name="redirect" value="<?= htmlEscape($redirect) ?>"/>
				<?php } ?>
			</form>
		</div>
	</div>
</main>

<div class="textlinks">
	<?php include 'includes/footer.txt' ?>
</div>

<?php
	// If the non-referred registration of the day hasn't been taken yet, the
	// registration link fades in after 3 seconds (account.css). Typing starts
	// the wait over.
	if($openRegistration) { ?>
	<script>
		document.addEventListener("keydown", () => {
			for(const animation of document.getElementById("signup_link").getAnimations()) {
				animation.currentTime = 0;
			}
		});
	</script>
<?php } ?>

</body>
</html>
