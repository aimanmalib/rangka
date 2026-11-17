// In-process queue for write transactions on one SQLite file.
//
// Why: the libsql driver runs statements synchronously. When two connections of ONE Node process want the write lock,
// the second either fails at once with SQLITE_BUSY or (with a busy timeout) blocks the event loop, so the first one
// can never finish and it fails after the timeout. Worse, a libsql connection that got SQLITE_BUSY keeps a lock after its
// next statement and then locks every other writer out (seen with @libsql/client 0.18 / libsql 0.5.29).
// So write transactions on the same file in one process wait here, in JS, and never meet inside SQLite. Writers in other
// processes are handled by the busy timeout, which can wait there because it does not block this process.

import { resolve } from "node:path";

const antrian = new Map<string, Promise<unknown>>();

/** The key of a libsql URL: the absolute file path, or `null` for an in-memory database (one connection, no race). */
export function kunciFail(url: string): string | null {
  if (!url.startsWith("file:")) return null;
  const laluan = url.slice("file:".length).split("?")[0] ?? "";
  if (laluan === "" || laluan === ":memory:") return null;
  return resolve(laluan.startsWith("//") ? laluan.slice(2) : laluan);
}

/** Run `kerja` after every earlier job queued under `kunci` has settled. Errors are passed to the caller only. */
export function dalamGiliran<T>(kunci: string, kerja: () => Promise<T>): Promise<T> {
  const sebelum = antrian.get(kunci) ?? Promise.resolve();
  const hasil = sebelum.then(kerja, kerja);
  const ekor = hasil.then(
    () => undefined,
    () => undefined,
  );
  antrian.set(kunci, ekor);
  void ekor.then(() => {
    if (antrian.get(kunci) === ekor) antrian.delete(kunci);
  });
  return hasil;
}
