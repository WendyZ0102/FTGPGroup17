# Runtime Keys

This directory is for local runtime key material only.

- `evidenceSigner` auto-generates Ed25519 key pairs here when missing.
- PEM files must never be committed.
- If a private key was ever committed in history, rotate it before any non-demo deployment.
