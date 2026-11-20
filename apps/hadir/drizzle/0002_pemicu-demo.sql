-- Demo exemption of the kehadiran delete trigger (spec `demo`, R4).
-- Rule since 0001: only the undo of a manual mark may delete a kehadiran, so a DELETE of a non-manual row aborts.
-- The demo sweep must remove a whole demo tenant, so the delete is now also allowed when the row's sesi belongs to an
-- organisation that is present in the teras table `demo_organisasi`. Every other organisation keeps the old rule.
-- The teras migrations always run before the Hadir ones, so `demo_organisasi` exists when the trigger fires.
-- The UPDATE trigger is not touched: a kehadiran never changes, in a demo tenant either.
DROP TRIGGER `kehadiran_padam_manual_sahaja`;
--> statement-breakpoint
CREATE TRIGGER `kehadiran_padam_manual_sahaja` BEFORE DELETE ON `kehadiran`
WHEN OLD.manual = 0
 AND NOT EXISTS (
   SELECT 1 FROM `sesi_hadir` s
   JOIN `demo_organisasi` d ON d.organisasi_id = s.organisasi_id
   WHERE s.id = OLD.sesi_id
 )
BEGIN
  SELECT RAISE(ABORT, 'ralat.hadir.tidakBolehUbah');
END;
