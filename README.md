# streamdeck-status

Live Grok Bot status and Handy push-to-talk daemon for Elgato Stream Deck. No official Elgato software is required.

## Project Summary

- **Visibility:** Public
- **License:** MIT
- **Merge Gate:** `GATE=github` (GitHub Actions and branch protection on `main`)
- **Hardware Target:** Elgato Stream Deck Original V2 (`0x0FD9:0x006D`, 15 keys, 5x3, 72x72 JPEG)
- **Host Runtime:** macOS Apple Silicon (M1 or newer), Node.js 22 LTS

## Key Layout (15 Keys, 5x3)

- **Row 1 (Controls and summary):**
  - **Key 0 — Next Waiting:** Pulsing amber badge with waiting count. Tap opens the newest waiting bot. Hold opens the bot and starts Handy dictation.
  - **Key 1 — Active / Loops:** Spinning cyan ring with active bot and Sandcastle loop count.
  - **Key 2 — Alerts:** Flashing red border on loop crash, stall, or low disk. Shows green OK when clear.
  - **Key 3 — HOLD TO TALK:** Dedicated Handy push-to-talk key (`ctrl_left+space`). Turns pulsing red while held. Releases to paste text into Grok Bot.
  - **Key 4 — SEND:** Lights up green after dictation. One tap sends Enter. Set `autoSendAfterDictate: true` in `config.yaml` for instant send on release.
- **Rows 2 to 3 (Bot grid, Keys 5 to 14):**
  - Shows live bot tiles sorted by urgency (waiting states first, then active bots and running loops, then paused or done).
  - Tap opens that bot in Grok Bot via `grokbot://app/v1/agent?id=<id>`.
  - Hold (350 ms or more) opens that bot and holds Handy push-to-talk.
  - Key 14 becomes **Next Page** when more than 10 bots exist.

## Run the Daemon

1. Copy `config.example.yaml` to `config.yaml` and change the values.
2. Set the token variable that `source.tokenEnvVar` names (default `STREAMDECK_GIST_TOKEN`).
3. Run `npm start -- --config config.yaml`. Stop it with `Ctrl+C` or `SIGTERM`. It releases a held dictation key and clears the deck.

The daemon opens a bot with `open "grokbot://app/v1/agent?id=<id>"`. A bot ID must match `[A-Za-z0-9][A-Za-z0-9._-]{0,63}`. It sends the Handy shortcut and Enter as key events with `osascript`. In macOS System Settings, give the Accessibility permission to the app that runs the daemon (for example Terminal).

## Documentation

- [Product Requirements Document](docs/PRD.md)
- [Architecture Overview](docs/overview.md)
- [Glossary](GLOSSARY.md)
