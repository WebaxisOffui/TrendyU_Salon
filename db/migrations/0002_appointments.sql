-- Times are integer UTC epoch minutes. Appointments occupy [start_min, end_min).
CREATE TABLE appointments (
  ref TEXT PRIMARY KEY, request_key TEXT NOT NULL UNIQUE, service_id INTEGER NOT NULL REFERENCES services(id),
  service_name TEXT NOT NULL, price INTEGER NOT NULL CHECK(price>=0), from_price INTEGER NOT NULL CHECK(from_price IN(0,1)),
  preferred_min INTEGER NOT NULL, customer TEXT NOT NULL, phone TEXT NOT NULL, notes TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','confirmed','declined','cancelled','completed','no-show')),
  start_min INTEGER, end_min INTEGER, created_at INTEGER NOT NULL DEFAULT(unixepoch()),
  revision INTEGER NOT NULL DEFAULT 0,
  CHECK((start_min IS NULL AND end_min IS NULL) OR (start_min IS NOT NULL AND end_min IS NOT NULL AND end_min>start_min)),
  CHECK(status!='confirmed' OR start_min IS NOT NULL)
) STRICT;
CREATE INDEX appointment_search ON appointments(status,start_min,end_min);
CREATE INDEX appointment_phone_day ON appointments(phone,preferred_min);
CREATE UNIQUE INDEX active_same_request ON appointments(phone,service_id,preferred_min) WHERE status IN('pending','confirmed');
CREATE TABLE blocked_periods(id INTEGER PRIMARY KEY,start_min INTEGER NOT NULL,end_min INTEGER NOT NULL CHECK(end_min>start_min)) STRICT;
CREATE INDEX block_range ON blocked_periods(start_min,end_min);
CREATE TABLE appointment_history(id INTEGER PRIMARY KEY,ref TEXT NOT NULL REFERENCES appointments(ref) ON DELETE CASCADE,status TEXT NOT NULL,start_min INTEGER,end_min INTEGER,at INTEGER NOT NULL DEFAULT(unixepoch())) STRICT;
CREATE TRIGGER created_pending BEFORE INSERT ON appointments WHEN NEW.status!='pending' BEGIN SELECT RAISE(ABORT,'pending request required'); END;
CREATE TRIGGER request_window BEFORE INSERT ON appointments BEGIN
  SELECT CASE WHEN NEW.preferred_min<=unixepoch()/60 THEN RAISE(ABORT,'past time') END;
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM services WHERE id=NEW.service_id AND published=1) THEN RAISE(ABORT,'service unavailable') END;
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM business WHERE (NEW.preferred_min+330)%1440>=opening_minute AND (NEW.preferred_min+330)%1440<closing_minute) THEN RAISE(ABORT,'outside hours') END;
  SELECT CASE WHEN EXISTS(SELECT 1 FROM blocked_periods WHERE start_min<=NEW.preferred_min AND end_min>NEW.preferred_min) THEN RAISE(ABORT,'blocked') END;
  SELECT CASE WHEN (SELECT count(*) FROM appointments WHERE status='confirmed' AND start_min<=NEW.preferred_min AND end_min>NEW.preferred_min)>=(SELECT capacity FROM business WHERE id=1) THEN RAISE(ABORT,'capacity') END;
END;
CREATE TRIGGER approve_window BEFORE UPDATE ON appointments WHEN NEW.status='confirmed' BEGIN
  SELECT CASE WHEN NEW.start_min<=unixepoch()/60 THEN RAISE(ABORT,'past time') END;
  SELECT CASE WHEN (NEW.start_min+330)/1440!=(NEW.end_min-1+330)/1440 OR NOT EXISTS(SELECT 1 FROM business WHERE (NEW.start_min+330)%1440>=opening_minute AND (NEW.end_min-1+330)%1440<closing_minute) THEN RAISE(ABORT,'outside hours') END;
  SELECT CASE WHEN EXISTS(SELECT 1 FROM blocked_periods WHERE start_min<NEW.end_min AND end_min>NEW.start_min) THEN RAISE(ABORT,'blocked') END;
  SELECT CASE WHEN EXISTS(
    SELECT 1 FROM (SELECT NEW.start_min AS instant UNION SELECT start_min FROM appointments WHERE status='confirmed' AND ref!=NEW.ref AND start_min>NEW.start_min AND start_min<NEW.end_min) points
    WHERE (SELECT count(*) FROM appointments a WHERE a.ref!=NEW.ref AND a.status='confirmed' AND a.start_min<=points.instant AND a.end_min>points.instant)>=(SELECT capacity FROM business WHERE id=1)
  ) THEN RAISE(ABORT,'capacity') END;
END;
CREATE TRIGGER check_capacity BEFORE UPDATE OF capacity ON business WHEN NEW.capacity<OLD.capacity BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM appointments p WHERE p.status='confirmed' AND p.end_min>unixepoch()/60 AND
    (SELECT count(*) FROM appointments a WHERE a.status='confirmed' AND a.start_min<=max(p.start_min,unixepoch()/60) AND a.end_min>max(p.start_min,unixepoch()/60))>NEW.capacity)
    THEN RAISE(ABORT,'capacity below existing occupancy') END;
END;
CREATE TRIGGER block_window BEFORE INSERT ON blocked_periods BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM appointments WHERE status='confirmed' AND start_min<NEW.end_min AND end_min>NEW.start_min) THEN RAISE(ABORT,'appointments in period') END;
END;
CREATE TRIGGER record_request AFTER INSERT ON appointments BEGIN INSERT INTO appointment_history(ref,status) VALUES(NEW.ref,NEW.status); END;
CREATE TRIGGER record_change AFTER UPDATE OF status,start_min,end_min ON appointments BEGIN INSERT INTO appointment_history(ref,status,start_min,end_min) VALUES(NEW.ref,NEW.status,NEW.start_min,NEW.end_min); END;
