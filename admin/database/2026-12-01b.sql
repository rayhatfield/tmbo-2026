-- Web Push subscriptions for mention notifications: one row per browser that
-- turned them on (offensive/ui/pushSubscription.php). admin/mentionNotify.php
-- sends to every row of a user's, and deletes rows the push service says are
-- gone (404 or 410).
--
-- endpoint is the push service URL the browser gave us; p256dh and auth are the
-- browser's keys for encrypting to it (RFC 8291), base64url.
--
-- Additive: run it BEFORE deploying the code, after 2026-12-01.sql. A new
-- empty table, so it's instant.

CREATE TABLE offensive_push_subscriptions (
  id int(11) NOT NULL AUTO_INCREMENT,
  userid int(11) NOT NULL,
  endpoint varchar(1000) NOT NULL,
  p256dh varchar(100) NOT NULL,
  auth varchar(50) NOT NULL,
  created datetime NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY endpoint (endpoint),
  KEY userid (userid)
) ENGINE=InnoDB DEFAULT CHARSET=latin1;
