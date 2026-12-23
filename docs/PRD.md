# Product Requirements Document: streamdeck-status

## 1. Problem and Goal

Grok Bot runs multiple autonomous agents and Sandcastle loops on a remote Linux box. Checking which bot needs input requires switching windows and scanning chat lists.

This project builds a small TypeScript daemon that drives an Elgato Stream Deck directly over USB HID without installing official Elgato Stream Deck software. The deck shows live bot and loop status with animated icons. It also opens the target bot in Grok Bot and triggers Handy push-to-talk dictation from the physical keys.

## 2. Hardware and Runtime Facts (verified 2026-12-23)

- **Target Device:** Elgato Stream Deck Original V2 (`idVendor=0x0FD9`, `idProduct=0x006D`, 15 keys, 5x3 layout, 72x72 JPEG rotated 180 degrees).
- **Lowest Target Device and Resource Budget:** Apple M1 MacBook Air (`arm64`), macOS 26.5.1, Node.js `v22.13.1` LTS.
  - Memory budget: below 150 MB RAM.
  - Idle CPU budget: below 5%.
  - Frame rate cap: 15 FPS on active animated keys only.
- **Desktop Apps:**
  - `Grok Bot.app`: registers the `grokbot://` URL scheme. `open "grokbot://app/v1/agent?id=<id>"` opens a specific bot chat.
  - `Handy.app` v0.10.0: configured in `push_to_talk` mode with `ctrl_left+space` (Transcribe), `option+shift+space` (Transcribe with Post-Processing), `hold_threshold_ms: 300`, and `auto_submit: false`.

## 3. 15-Key UX Layout

### Row 1 (Keys 0 to 4)
- **Key 0 (Next Waiting):** Pulsing amber badge with the waiting bot count. Short tap opens the newest waiting bot. Hold (350 ms or more) opens that bot and starts Handy dictation.
- **Key 1 (Active / Loops):** Spinning cyan ring with active bot and Sandcastle loop count.
- **Key 2 (Alerts):** Flashing red border on loop crash, loop stall, or low disk. Shows a static green OK icon when no alert is active.
- **Key 3 (HOLD TO TALK):** Dedicated Handy push-to-talk key (`ctrl_left+space`). Displays a bright pulsing red indicator while held. Releases the shortcut on key-up so Handy pastes text into the focused Grok Bot chat.
- **Key 4 (SEND):** Lights up green after a dictation ends. One tap sends the Enter keystroke. `autoSendAfterDictate` defaults to `false` and is configurable in `config.yaml`.

### Rows 2 to 3 (Keys 5 to 14)
- Live bot tiles sorted by urgency: waiting states (`waiting` or `waiting-*`) first, then `active` and running loops, then `paused` and `done`.
- Short tap opens `grokbot://app/v1/agent?id=<id>`.
- Hold (350 ms or more) opens the bot and holds Handy push-to-talk until key release.
- When more than 10 bots exist, Key 14 becomes **Next Page** (`1/N`) to cycle pages.

## 4. Architecture

### Status Transport
- The daemon reads status through a pluggable `StatusSource` interface.
- **Default v1 source (Private GitHub Gist):**
  - A collector CLI on the Linux box reads `/workspace/bot-status/*.md` (tolerating unknown or missing state values) and `/workspace/*-state/*-loop.status.json` (verifying PID liveness and freshness).
  - The collector strips any secret-like strings and publishes a sanitized `status.json` to a private GitHub Gist every 30 seconds.
  - The macOS daemon polls the private Gist over HTTPS.
- **Future source:** Read-only local HTTP or Tailscale endpoint implementing the same `StatusSource` interface.

### Configuration
- One YAML file (`config.yaml`) controls all settings:
  - Gist ID or URL and token environment variable name.
  - Poll interval in milliseconds.
  - Deck brightness percentage.
  - Handy shortcut (`ctrl_left+space` default), hold threshold (`350` ms default), and `autoSendAfterDictate` (`false` default).
  - Custom GIF file path overrides per bot state or per bot ID.
  - Waiting state prefix list (default `["waiting"]`, matching `waiting` and `waiting-*`).

## 5. Decisions (veto allowed)

- **PS1 (Repository):** `tomiwu/streamdeck-status`.
- **PS2 (Visibility and Merge Gate):** Public repository with MIT license. Merge gate is `GATE=github` (GitHub Actions and branch protection on `main`, squash-merge on green with `--match-head-commit`, no admin bypass).
- **PS3 (GitHub PAT):** Repo-scoped fine-grained PAT requested after repository creation with Contents, Issues, Pull requests, Workflows, Administration, and Actions (all read and write).
- **PS4 (Other Secrets):** Loop webhook URL and bearer key (stored outside `.sandcastle/.env`) plus a private Gist token for status transport.
- **PS5 (Stack):** TypeScript 5.8+ on Node.js 22 LTS, `@elgato-stream-deck/node` v7.9.0, Vitest, Biome (or ESLint + Prettier), and a `crap` gate.
- **PS6 (Required CI Jobs):** `format`, `lint`, `typecheck`, `test`, and `crap` (every code unit must have a CRAP score below 6). No "skip if missing" steps.
- **Sandcastle Loop Model Selection (v0.4):** Default agent is Claude Code (`CLAUDE_CODE_OAUTH_TOKEN`). Fallback order on usage limit: `gemini-4-hydrogen-medium` -> `gpt-6-luna-medium` / `claude-haiku-5-5-medium` -> `gemini-4-neon-medium` / `gpt-6.1-sol-medium` / `claude-sonnet-5-5-medium` / `claude-opus-5-5-medium`. Never use Composer 2.5 or Grok 4.7. Reviewer LLM must differ from author LLM.
- **UX Defaults:** Dedicated HOLD TO TALK (Key 3), dedicated SEND (Key 4), `autoSendAfterDictate: false`, and bot-key hold-to-dictate (350 ms or more).

## 6. Test Decisions

- CI uses in-memory fakes only: mock HID device, mock Gist HTTP client, and mock macOS command and key-event runner.
- CI makes no real USB hardware calls and no live GitHub API calls.
- A deterministic unit test verifies that log redaction strips fake PAT and token patterns.
- The `crap` CI job computes `CRAP = CC^2 * (1 - cov)^3 + CC` from Vitest v8 coverage and cyclomatic complexity, and fails if any code unit scores 6 or higher.

## 7. Hard Limits

- **GitHub Gist API rate limit:** 5,000 requests per hour authenticated. A 30-second poll uses 120 requests per hour (2.4% of limit).
- **Stream Deck USB HID frame rate:** Cap animated updates at 15 FPS on active keys only to prevent USB saturation and keep idle CPU below 5%.
- **Box disk space:** `/workspace` has 2.1 GB free (99% used) as of 2026-12-23, while root `/` has 80 GB free. Free disk space on `/workspace` or configure Podman storage before building the Sandcastle container image.
