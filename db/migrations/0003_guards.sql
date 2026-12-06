CREATE TABLE request_limits(bucket TEXT PRIMARY KEY,count INTEGER NOT NULL,expires INTEGER NOT NULL) STRICT;
CREATE TRIGGER guard_lifecycle BEFORE UPDATE OF status ON appointments
WHEN NOT ((OLD.status='pending' AND NEW.status IN('confirmed','declined','cancelled')) OR
          (OLD.status='confirmed' AND NEW.status IN('confirmed','cancelled','completed','no-show')))
BEGIN SELECT RAISE(ABORT,'invalid transition'); END;
CREATE TRIGGER guard_opening_hours BEFORE UPDATE OF opening_minute,closing_minute ON business
WHEN EXISTS(SELECT 1 FROM appointments WHERE status='confirmed' AND end_min>unixepoch()/60 AND
 ((start_min+330)%1440<NEW.opening_minute OR (end_min-1+330)%1440>=NEW.closing_minute))
BEGIN SELECT RAISE(ABORT,'appointments outside new hours'); END;
CREATE TABLE storage_cleanup(storage_key TEXT PRIMARY KEY);
CREATE TRIGGER queue_deleted_photo AFTER DELETE ON media BEGIN INSERT OR IGNORE INTO storage_cleanup VALUES(OLD.storage_key); END;
