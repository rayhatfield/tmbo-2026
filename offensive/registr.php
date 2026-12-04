<?php
	set_include_path("..");
	require_once( 'offensive/assets/header.inc' );
	require_once( 'offensive/assets/functions.inc' );

	if(login()) {
		header( "Location: ./" );
		exit;	
	}

	// Include, and check we've got a connection to the database.
	require_once( 'admin/mysqlConnectionInfo.inc' );
	if(!isset($link) || !$link) $link = openDbConnection();
	
	require_once( "offensive/assets/activationFunctions.inc" );
	require_once( "offensive/assets/validationFunctions.inc" );	
	require_once( "offensive/classes/statusMessage.inc" );
	require_once( "offensive/assets/classes.inc" );
	require_once( "offensive/classes/assets.inc" );

	$message = null;
	$username = isset($_POST['howsername']) ? trim( $_POST['howsername'] ) : "";
	$password = passwordInput( isset($_POST['password']) ? $_POST['password'] : "" );
	$password2 = passwordInput( isset($_POST['password2']) ? $_POST['password2'] : "" );
	$referralcode = isset($_POST['referralcode']) ? trim( $_POST['referralcode'] ) : "";
	
	$openRegistration = isOpenRegistration();
	$accountCreated = false;
	if( $username != "" ) {		
		$message = handleAccountRequest();
	}

	function handleAccountRequest() {
		
		global $username, $password, $password2, $referralcode, $accountCreated;
		
		$message = null;
		
		$emailValidation = isValidEmail( $_REQUEST['email'] );
		
		if( ! $emailValidation->status ) {
			return $emailValidation;
		}
		
		if( !isValidUsername( $username ) ) {
			return new statusMessage( false, "Usernames may only contain letters, numbers, underscores, periods and dashes." );
		}
		$problem = passwordProblem( $password, $username );
		if( $problem !== null ) {
			return new statusMessage( false, $problem );
		}
		if( $password !== $password2 ) {
			return new statusMessage( false, "The passwords don't match." );
		}

		$result = createAccount( $username, $password, $referralcode );
		if( $result == "OK" ) {
			$message = new statusMessage( true, "Account created." );
			$accountCreated = true;
		} else {
			$message = new statusMessage( false, $result );
		}

		return $message;
	
	}


	
	function getReferrerId( $refcode ) {

		$sql = "SELECT * FROM referrals WHERE referral_code = '".sqlEscape($refcode)."' LIMIT 1";
		$result = tmbo_query( $sql );
		if( mysqli_num_rows( $result ) == 1 ) {
			$row = mysqli_fetch_assoc( $result );
			return $row['userid'];
		}

		return -1;

	}


	function createAccount( $uName, $pw, $referral ) {


		global $link;
	
		$returnMessage = "OK";
		
		$referrerId = -1;
		if( $referral != "" ) {
			$referrerId = getReferrerId( $referral );
		} else if( isOpenRegistration() ) {
			$referrerId = 0;
		}
	
		if( $referrerId == -1 ) {
			return "Invalid referral code.";
		}

	    $query = "SELECT count(*) AS theCount FROM users WHERE username = '" . $uName . "'";

	    $result = tmbo_query($query);

		// get the results of the query as an associative array, indexed by column name
		$row = mysqli_fetch_array( $result, MYSQLI_ASSOC );
		
		if( $row['theCount'] == 0 ) {
			
            $encrypted_pw = sha1( $pw );
		
			$query = "INSERT INTO users (username,password,email,created,ip,referred_by) VALUES ( '" . $uName . "','" . $encrypted_pw . "', '" . sqlEscape($_POST['email']) . "', now(), '" . sqlEscape($_SERVER['REMOTE_ADDR']). "', $referrerId )";
			tmbo_query($query); 

			$result = tmbo_query("SELECT userid,account_status from users where username = '$uName'"); 
			$row = mysqli_fetch_assoc( $result );
			assert($row['account_status'] == 'awaiting activation');			
			$activationMessage = activationMessageFor( $row['userid'], $_POST['email'] );
			
			mail( $_POST['email'], "[ this might be offensive ] account activation", "$activationMessage", "From: offensive@thismight.be (this might be offensive)");
			
			/* this query not changed to tmbo_query
			 * because it should be non-fatal if the query fails. */
			mysqli_query($link, "DELETE FROM referrals WHERE referral_code = '$referral' AND userid=$referrerId LIMIT 1" ) or trigger_error(mysqli_error($link), E_USER_WARNING);
#			mail( "ray@mysocalled.com", "[" . $_SERVER["REMOTE_ADDR"] . "] - [ this might be offensive ] account created: $uName", $_POST['email'], "From: offensive@thismight.be (this might be offensive)");
		} else {
		 	$returnMessage = "The username you've chosen, \"" . $uName . "\", is not available.";
		}
		
    	return $returnMessage;
	}

?>
<!DOCTYPE html>
<html>
<head>
	<title><?= $_SERVER['HTTP_HOST'] ?> : create an account</title>
	<?php include 'includes/meta.inc'; ?>
	<?php
		CSS::add("/styles/theme.css");
		CSS::add("/styles/oldskool.css");
		CSS::add("/styles/account.css");
		CSS::emit();
	?>
</head>
<body>

<main>
	<div class="contentbox">
		<div class="heading">create an account</div>
		<div class="bluebox">
			<?php if( ! $accountCreated ) { ?>
				<form class="fieldform" name="newaccount" action="<?= $_SERVER['SCRIPT_NAME'] ?>" method="post">
					<?php if( $message != null ) { ?>
						<p role="status"><?= $message->message ?></p>
					<?php } ?>
					<label for="howsername">desired username:</label>
					<input type="text" name="howsername" id="howsername" value="<?= htmlEscape($username) ?>" autocomplete="username" autocapitalize="none" required/>
					<label for="password">password:</label>
					<input type="password" name="password" id="password" minlength="<?= PASSWORD_MIN_LENGTH ?>" autocomplete="new-password" aria-describedby="password_rule" required/>
					<label for="password2">repeat password:</label>
					<input type="password" name="password2" id="password2" minlength="<?= PASSWORD_MIN_LENGTH ?>" autocomplete="new-password" aria-describedby="password_rule" required/>
					<?php if( $message == null || !isPasswordRuleError( $message->message ) ) { ?>
						<small id="password_rule"><?= htmlEscape(passwordRequirement()) ?></small>
					<?php } ?>
					<label for="email">email:</label>
					<input type="email" name="email" id="email" value="<?= htmlEscape(isset($_POST['email']) ? $_POST['email'] : "") ?>" autocomplete="email" required/>
					<label for="referralcode">referral code<?= $openRegistration ? " (if you have one)" : "" ?>:</label>
					<input type="text" name="referralcode" id="referralcode" value="<?= htmlEscape($referralcode) ?>" autocapitalize="none"<?= $openRegistration ? "" : " required" ?>/>
					<input type="submit" value="register"/>
				</form>
			<?php } else { ?>
				<p>
					Thanks for registering!<br/>
					An email has been sent to you with instructions on how to activate your account.
				</p>
			<?php } ?>
		</div>
	</div>
</main>

<div class="textlinks">
	<?php include 'includes/footer.txt' ?>
</div>

<?php if( ! $accountCreated ) { ?>
	<script>
		// the server checks this too; this just says so before the round trip.
		const form = document.forms.newaccount;
		const checkPasswords = () => {
			const same = form.password.value === form.password2.value;
			form.password2.setCustomValidity(same ? "" : "The passwords don't match.");
		};
		form.password.addEventListener("input", checkPasswords);
		form.password2.addEventListener("input", checkPasswords);
	</script>
<?php } ?>

</body>
</html>
