-- Fill a local database with maxxers on the world map, for working on ?c=map.
-- Never run it against production: it creates users.
--
--   docker compose exec -T db mariadb -utmbo -pshortbus tmbo < scripts/seed-map-locations.sql
--
-- Adds 200 users named mapseed1..mapseed200, each seen in the last 300 days and
-- placed near one of 30 cities (most around the US, some in Europe, Asia and
-- Australia, a few near the date line). The password is empty, so nobody can
-- log in as them. Safe to rerun: existing mapseed users are left alone and
-- their locations are replaced. To remove them:
--
--   DELETE l, u FROM users u JOIN maxxer_locations l USING (userid)
--   WHERE u.username LIKE 'mapseed%';

INSERT IGNORE INTO users (password, email, username, created, account_status, timestamp)
WITH RECURSIVE n AS (SELECT 1 AS i UNION ALL SELECT i + 1 FROM n WHERE i < 200)
SELECT '', CONCAT('mapseed', i, '@example.com'), CONCAT('mapseed', i), '2008-01-01',
       'normal', NOW() - INTERVAL FLOOR(RAND(i) * 300) DAY
FROM n;

-- x is latitude and y longitude (offensive/map/user_add.php), rounded to 0.1
-- degree like real saves. RAND(seed) keeps the layout the same on every run.
REPLACE INTO maxxer_locations (userid, x, y, mapversion)
WITH c (k, lat, lon) AS (
	SELECT 0, 37.77, -122.42 UNION ALL SELECT 1, 47.61, -122.33 UNION ALL
	SELECT 2, 45.52, -122.68 UNION ALL SELECT 3, 34.05, -118.24 UNION ALL
	SELECT 4, 40.71, -74.00 UNION ALL SELECT 5, 42.36, -71.06 UNION ALL
	SELECT 6, 41.88, -87.63 UNION ALL SELECT 7, 30.27, -97.74 UNION ALL
	SELECT 8, 39.74, -104.99 UNION ALL SELECT 9, 33.75, -84.39 UNION ALL
	SELECT 10, 38.91, -77.04 UNION ALL SELECT 11, 44.98, -93.27 UNION ALL
	SELECT 12, 29.76, -95.37 UNION ALL SELECT 13, 36.17, -115.14 UNION ALL
	SELECT 14, 39.95, -75.17 UNION ALL SELECT 15, 43.65, -79.38 UNION ALL
	SELECT 16, 49.28, -123.12 UNION ALL SELECT 17, 19.43, -99.13 UNION ALL
	SELECT 18, 51.51, -0.13 UNION ALL SELECT 19, 52.37, 4.89 UNION ALL
	SELECT 20, 48.86, 2.35 UNION ALL SELECT 21, 52.52, 13.40 UNION ALL
	SELECT 22, 59.33, 18.07 UNION ALL SELECT 23, 35.68, 139.69 UNION ALL
	SELECT 24, -33.87, 151.21 UNION ALL SELECT 25, -37.81, 144.96 UNION ALL
	SELECT 26, -36.85, 174.76 UNION ALL SELECT 27, 21.31, -157.86 UNION ALL
	SELECT 28, 64.84, -147.72 UNION ALL SELECT 29, -23.55, -46.63
)
SELECT u.userid,
       ROUND(c.lat + (RAND(u.userid * 7) - 0.5) * 1.5, 1),
       ROUND(c.lon + (RAND(u.userid * 13) - 0.5) * 2, 1),
       'google'
FROM users u
JOIN c ON c.k = FLOOR(RAND(u.userid) * 30)
WHERE u.username LIKE 'mapseed%';
