<?php
	/* the "bandwidth isn't free" box: the sidebar on desktop, ?c=donate on phones */
	function donationBox() {
?>
	<div class="contentbox">
		<div class="heading">bandwidth isn't free:</div>
		<div class="bluebox">
			<?php /* a plain link, no widget script: buymeacoffee.com's own checkout
			   takes cards, apple pay and google pay, so nothing loads from them here. */ ?>
			<p><a href="https://buymeacoffee.com/rayhatfield"><img src="graphics/buymeacoffee.svg" alt="" width="22" height="32"> buy ray a coffee</a><br/>
				card, apple pay or google pay</p>
			<p>or donate via paypal: <a href="https://www.paypal.com/cgi-bin/webscr?cmd=_xclick&amp;business=bandwidth%40thismight.be&amp;item_name=%5B+this+might+be+offensive+%5D+bandwidth&amp;no_shipping=1&amp;no_note=1&amp;currency_code=USD">once</a>&nbsp;•&nbsp;<a href="<?= Link::content("ppsub") ?>">monthly</a></p>
		</div>
	</div>
<?php
	}
?>