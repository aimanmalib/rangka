-- Immutability of kehadiran (R7): the first row of a person in a sesi never changes, so an UPDATE always aborts.
-- Only the undo of a manual mark may delete a row, so a DELETE of a non-manual row aborts.
CREATE TRIGGER `kehadiran_tiada_kemas_kini` BEFORE UPDATE ON `kehadiran`
BEGIN
  SELECT RAISE(ABORT, 'ralat.hadir.tidakBolehUbah');
END;
--> statement-breakpoint
CREATE TRIGGER `kehadiran_padam_manual_sahaja` BEFORE DELETE ON `kehadiran`
WHEN OLD.manual = 0
BEGIN
  SELECT RAISE(ABORT, 'ralat.hadir.tidakBolehUbah');
END;
