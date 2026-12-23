# Glossary

- **CRAP score:** Change Risk Anti-Patterns metric defined as `CC^2 * (1 - cov)^3 + CC`, where `CC` is cyclomatic complexity and `cov` is line/branch test coverage (0 to 1). Every code unit in this repository must score below 6.
- **GATE=github:** Merge gate for public repositories. GitHub Actions runs all required CI jobs and branch protection on `main` enforces green checks before squash-merge.
- **Handy:** macOS speech-to-text dictation app (`Handy.app`) that records audio while a push-to-talk shortcut is held and pastes text on release.
- **HID:** Human Interface Device. A USB protocol that lets the daemon send JPEG frames and receive key events directly from the Stream Deck without official Elgato software.
- **Push-to-Talk:** Input mode where audio recording runs only while the user holds a key down and stops when the user releases the key.
- **Sandcastle loop:** Automated issue-to-PR coding loop running in a Podman container on the Linux box.
- **StatusSource:** TypeScript interface that supplies `StatusSnapshot` objects to the Stream Deck daemon (for example, private GitHub Gist or local HTTP).
- **Stream Deck Original V2:** 15-key (5x3) USB HID macro keypad from Elgato (`0x0FD9:0x006D`) with 72x72 pixel LCD keys.
