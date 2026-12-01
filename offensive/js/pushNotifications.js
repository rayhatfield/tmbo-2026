/* the "push notifications on this device" checkbox on the settings page.
 *
 * checking it asks for notification permission, subscribes this browser with
 * the server's VAPID key (data-key) and saves the subscription through
 * offensive/ui/pushSubscription.php. unchecking deletes it on both sides.
 * offensive/serviceworker.js shows what arrives. */
document.addEventListener("DOMContentLoaded", function() {
	"use strict";

	var box = document.getElementById("push_device");
	if(!box) return;
	var row = document.getElementById("push_row");
	var status = document.getElementById("push_status");

	function say(text) {
		status.textContent = text;
		status.hidden = !text;
	}

	if(!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
		// iOS only offers push to web apps opened from the home screen, which
		// needs a web app manifest this site doesn't have. Safari has
		// navigator.standalone === false; other browsers don't have it at all.
		if(navigator.standalone === false) {
			row.hidden = false;
			box.disabled = true;
			say("not available on iPhone and iPad yet. use email instead.");
		}
		return;
	}
	row.hidden = false;

	function keyBytes(base64url) {
		var raw = atob(base64url.replace(/-/g, "+").replace(/_/g, "/"));
		var bytes = new Uint8Array(raw.length);
		for(var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
		return bytes;
	}

	function save(action, subscription) {
		var json = subscription.toJSON();
		var form = new URLSearchParams({
			csrf: box.dataset.csrf,
			action: action,
			endpoint: json.endpoint
		});
		if(action == "subscribe") {
			form.set("p256dh", json.keys.p256dh);
			form.set("auth", json.keys.auth);
		}
		return fetch("/offensive/ui/pushSubscription.php", {method: "POST", body: form, credentials: "same-origin"})
			.then(function(response) {
				if(!response.ok) {
					return response.text().then(function(text) { throw new Error(text || response.statusText); });
				}
			});
	}

	var ready = navigator.serviceWorker.register("/offensive/serviceworker.js", {scope: "/offensive/"})
		.then(function() { return navigator.serviceWorker.ready; });

	ready.then(function(registration) {
		return registration.pushManager.getSubscription();
	}).then(function(subscription) {
		box.checked = !!subscription && Notification.permission == "granted";
		box.disabled = false;
		// make sure the server has it under whoever is logged in now
		if(box.checked) return save("subscribe", subscription);
	}).catch(function(e) {
		say("push notifications aren't working in this browser: " + e.message);
	});

	box.addEventListener("change", function() {
		var on = box.checked;
		box.disabled = true;
		say("");
		ready.then(function(registration) {
			if(on) {
				return Notification.requestPermission().then(function(permission) {
					if(permission != "granted") {
						throw new Error("notifications are blocked for this site. allow them in your browser's site settings, then try again.");
					}
					return registration.pushManager.subscribe({
						userVisibleOnly: true,
						applicationServerKey: keyBytes(box.dataset.key)
					});
				}).then(function(subscription) {
					return save("subscribe", subscription);
				});
			}
			return registration.pushManager.getSubscription().then(function(subscription) {
				if(!subscription) return;
				return save("unsubscribe", subscription).then(function() {
					return subscription.unsubscribe();
				});
			});
		}).catch(function(e) {
			box.checked = !on;
			say(e.message);
		}).then(function() {
			box.disabled = false;
		});
	});
});
