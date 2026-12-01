"""Guard for the e2e and capture scripts (J9a): the seed password in packages/teras/benih.json is for a developer machine.

Production reads its seed password from a server-side secret (`RANGKA_KATA_BENIH`), so typing the repository password into a
public host would fail anyway; this guard stops a script before it tries, so no script signs in to the demo TEMPLATE
organisation of a deployed app. Scripts that need the live demo press a "Try as" button on `/<lang>/masuk?demo=1`.

    python3 e2e/hos_lokal.py --uji     # self-check, exit 0
"""

from __future__ import annotations

import sys
from urllib.parse import urlparse

HOS_LOKAL = frozenset({"localhost", "127.0.0.1", "::1"})


def lokal(url: str) -> bool:
    """True when `url` points at this machine (a dev server), false for any other host or an unparsable value."""
    try:
        return (urlparse(url).hostname or "") in HOS_LOKAL
    except ValueError:
        return False


def pastikan_lokal(url: str) -> None:
    """Exit with a plain message unless `url` is a local dev server. Call it right before a password is sent."""
    if not lokal(url):
        hos = urlparse(url).hostname or url
        raise SystemExit(f"refusing to sign in to {hos} with the repository seed password: it is for local dev servers only "
                         "(production uses a server-side secret). Use the live demo's ?demo=1 buttons instead.")


def _uji() -> int:
    for u in ("http://localhost:3106/en/masuk", "http://127.0.0.1:3102", "http://[::1]:3000/x"):
        assert lokal(u), u
    for u in ("https://tempah-rangka.sasateguh.com/en/masuk", "https://localhost.contoh.test", "", "nonsense", "http://[bad"):
        assert not lokal(u), u
    try:
        pastikan_lokal("https://hadir-rangka.sasateguh.com/en/masuk")
    except SystemExit as e:
        assert "seed password" in str(e)
    else:
        raise AssertionError("pastikan_lokal accepted a public host")
    print("hos_lokal: OK")
    return 0


if __name__ == "__main__":
    sys.exit(_uji() if "--uji" in sys.argv else 2)
