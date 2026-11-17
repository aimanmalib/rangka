-- Backstop for the atomic insert in the booking service: SQLite has no exclusion constraint, so these
-- triggers stop any writer (seed, script, a future bug) from putting two blocking tempahan on one sumber
-- at overlapping times. Blocking statuses: menunggu, diluluskan. Intervals are half-open [mula, tamat).
CREATE TRIGGER `tempahan_bertindih_sisip` BEFORE INSERT ON `tempahan`
WHEN NEW.status IN ('menunggu', 'diluluskan')
 AND EXISTS (
   SELECT 1 FROM `tempahan` t
   WHERE t.organisasi_id = NEW.organisasi_id
     AND t.sumber_id = NEW.sumber_id
     AND t.status IN ('menunggu', 'diluluskan')
     AND t.mula < NEW.tamat
     AND NEW.mula < t.tamat
 )
BEGIN
  SELECT RAISE(ABORT, 'ralat.tempah.bertindih');
END;
--> statement-breakpoint
CREATE TRIGGER `tempahan_bertindih_status` BEFORE UPDATE OF status ON `tempahan`
WHEN NEW.status IN ('menunggu', 'diluluskan')
 AND EXISTS (
   SELECT 1 FROM `tempahan` t
   WHERE t.id <> NEW.id
     AND t.organisasi_id = NEW.organisasi_id
     AND t.sumber_id = NEW.sumber_id
     AND t.status IN ('menunggu', 'diluluskan')
     AND t.mula < NEW.tamat
     AND NEW.mula < t.tamat
 )
BEGIN
  SELECT RAISE(ABORT, 'ralat.tempah.bertindih');
END;
