# Security policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x | Yes |

## Reporting a vulnerability

Please report privately. Do not open a public issue.

- GitHub: **Security → Report a vulnerability** on this repository (private advisory), or
- e-mail: hello@sasateguh.com

Say which app (Rangka site, Tempah or Hadir), the URL or file, and the steps. The maintainer aims to reply within 7 days. A fix for a
confirmed problem is released as a patch version and credited in `CHANGELOG.md` unless you ask not to be named.

## Scope and notes

- The live demo at `rangka.sasateguh.com`, `tempah-rangka.sasateguh.com` and `hadir-rangka.sasateguh.com` holds fictional data only.
  It is reset every night. Each "Try as" visitor gets a private copy that expires.
- Public sign-up is closed on the demo (403). The demo start route accepts POST only, checks the `Origin` header and is rate limited
  per client address.
- Please do not run load tests or automated scanners against the live demo. Run the apps locally instead (see `CONTRIBUTING.md`).
