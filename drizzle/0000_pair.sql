CREATE TABLE rooms (code TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL, guest TEXT, offer TEXT, answer TEXT, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX rooms_expiry ON rooms(expires);
--> statement-breakpoint
CREATE TABLE attempts (bucket TEXT PRIMARY KEY NOT NULL, count INTEGER NOT NULL, until_time INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX attempt_expiry ON attempts(until_time);
