ALTER TABLE appointments ADD COLUMN exclusive_slot INTEGER NOT NULL DEFAULT 0 CHECK(exclusive_slot IN (0,1));
CREATE TRIGGER exclusive_request BEFORE INSERT ON appointments WHEN EXISTS (
  SELECT 1 FROM appointments WHERE status='confirmed' AND exclusive_slot=1 AND start_min<=NEW.preferred_min AND end_min>NEW.preferred_min
) BEGIN SELECT RAISE(ABORT,'blocked by exclusive appointment'); END;
CREATE TRIGGER exclusive_approval BEFORE UPDATE ON appointments WHEN NEW.status='confirmed' AND EXISTS (
  SELECT 1 FROM appointments WHERE status='confirmed' AND ref!=NEW.ref AND (exclusive_slot=1 OR NEW.exclusive_slot=1) AND start_min<NEW.end_min AND end_min>NEW.start_min
) BEGIN SELECT RAISE(ABORT,'blocked by overlapping appointment'); END;
