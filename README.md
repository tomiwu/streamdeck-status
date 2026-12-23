# streamdeck-status

Live Grok Bot status and Handy push-to-talk daemon for Elgato Stream Deck. No official Elgato software is required.

## Project Summary

- **Visibility:** Public
- **License:** MIT
- **Merge Gate:** `GATE=github` (GitHub Actions and branch protection on `main`)
- **Hardware Target:** Elgato Stream Deck Original V2 (`0x0FD9:0x006D`, 15 keys, 5x3, 72x72 JPEG)
- **Host Runtime:** macOS Apple Silicon (M1 or newer), Node.js 22.18 or later (22.18+, 24 and Homebrew Node 26 work)

## Node.js Version

You must use Node.js `>=22.18` (`engines.node` in `package.json`). On Apple Silicon macOS, `@julusian/jpeg-turbo@3.2.0` (the JPEG encoder of the Elgato library) crashes with a segmentation fault on Node.js 22.13. Node.js 22.18 and later, including Homebrew Node 26, do not have this problem. Run `node -v` to see your version.

## Key Layout (15 Keys, 5x3)

- **Row 1 (Controls and summary):**
  - **Key 0 — Next Waiting:** Pulsing amber badge with waiting count. Tap opens the newest waiting bot. Hold opens the bot and starts Handy dictation.
  - **Key 1 — Active / Loops:** Spinning cyan ring with active bot and Sandcastle loop count. The key is dark when nothing runs.
  - **Key 2 — Alerts:** Flashing red border on loop crash, stall, or low disk. Shows green OK when clear.
  - **Key 3 — HOLD TO TALK:** Dedicated Handy push-to-talk key (`ctrl_left+space`). Turns pulsing red while held. Releases to paste text into Grok Bot.
  - **Key 4 — SEND:** Lights up green after dictation. One tap sends Enter. Set `autoSendAfterDictate: true` in `config.yaml` for instant send on release.
- **Rows 2 to 3 (Bot grid, Keys 5 to 14):**
  - Shows only the bots that need your response (waiting states), sorted by name. Paused, idle, done, active and unknown bots get no tile. The keys are dark when no bot waits, and Key 0 shows a calm all-clear ring.
  - Each tile shows the human bot name (the `bot:` frontmatter field or the first heading) on up to 2 lines, in white on a pulsing amber frame. Letters with marks, such as `ą ł ż`, show as plain letters.
  - Tap opens that bot in Grok Bot via `grokbot://app/v1/agent?id=<id>`.
  - Hold (350 ms or more) opens that bot and holds Handy push-to-talk.
  - Key 14 becomes **Next Page** when more than 10 bots wait.

## Deck Layout: Actionable Bots Only

The bot grid shows only the bots that wait for your response. A bot that is active, paused, idle, done or unknown gets no tile, and its key is dark. Key 0 opens the first bot that waits. When all bots are clear, the grid is dark and Key 0 shows the all-clear ring.

## Sleep, Wake and Reconnect

The daemon opens the deck again by itself:

- **Unplug:** When the deck goes away, the daemon tries to open it again. The wait between attempts doubles from 0.5 s up to 30 s.
- **macOS sleep:** After a macOS sleep, `node-hid` can keep a USB handle that does not work and gives no error. The animation timer is also a watchdog. When the gap between two ticks is more than 15 seconds, the daemon closes the handle and opens the deck again.
- **Write errors:** When a key image or the brightness cannot go to the deck, the daemon closes the handle and opens the deck again.

One event, or a burst of errors, starts only one reconnect loop. After the deck opens again, the keys work at once and the daemon draws all keys again.

## Log

The daemon writes one short line to the console for each key event, action and device event. Examples: `key 6 tap`, `key 5 holdStart`, `open Alpha Bot (alpha)`, `talkStart`, `talkEnd`, `send`, `nextPage 2/2`, `deck connected`, `deck disconnected`, `deck sleep/wake: reconnect` and `deck write failed: reconnect`. The daemon removes tokens and other secrets from each line.

## Run the Daemon

1. Copy `config.example.yaml` to `config.yaml` and change the values.
2. Set the token variable that `source.tokenEnvVar` names (default `STREAMDECK_GIST_TOKEN`).
3. Run `npm start -- --config config.yaml`. Stop it with `Ctrl+C` or `SIGTERM`. It releases a held dictation key and clears the deck.

The daemon opens a bot with `open "grokbot://app/v1/agent?id=<id>"`. A bot ID must match `[A-Za-z0-9][A-Za-z0-9._-]{0,63}`. It sends the Handy shortcut and Enter as key events with `osascript`. In macOS System Settings, give the Accessibility permission to the app that runs the daemon (for example Terminal).

## Documentation

- [Product Requirements Document](docs/PRD.md)
- [Architecture Overview](docs/overview.md)
- [Glossary](GLOSSARY.md)
