/* the service worker for mention notifications by Web Push. it lives here, not
 * in js/, so its scope covers /offensive/ and a click can open any page there.
 *
 * it handles push and notification clicks only. there's deliberately no fetch
 * handler: page loads go to the network exactly as without it, so nothing gets
 * cached, prefetched or served stale (GET pic.php moves the pickup link).
 *
 * admin/mentionNotify.php sends {title, body, url} (mentionPushPayload()). */

self.addEventListener("push", function(event) {
	var data = {};
	try {
		data = event.data ? event.data.json() : {};
	} catch(e) {}

	event.waitUntil(self.registration.showNotification(data.title || "[this might be offensive]", {
		body: data.body || "someone mentioned you",
		// a newer notification replaces an older one rather than stacking
		tag: "mentions",
		data: {url: data.url || "/offensive/"}
	}));
});

self.addEventListener("notificationclick", function(event) {
	event.notification.close();
	var url = new URL(event.notification.data.url, self.location.origin).href;
	event.waitUntil(self.clients.openWindow(url));
});
