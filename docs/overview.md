# Architecture Overview

## Component Diagram

```mermaid
flowchart LR
  subgraph Box["Linux Box"]
    Files["/workspace/bot-status/*.md<br/>/workspace/*-state/*-loop.status.json"]
    Collector["Status Collector CLI"]
    Files --> Collector
  end

  Gist["Private GitHub Gist<br/>(sanitized status.json)"]
  Collector -->|"HTTPS PATCH (30 s)"| Gist

  subgraph Mac["macOS Desktop (Apple Silicon)"]
    Source["StatusSource<br/>(GistStatusSource)"]
    Renderer["72x72 Icon Renderer<br/>(15 FPS procedural + GIF)"]
    Pager["15-Key Layout & Pager<br/>(tap vs hold >= 350 ms)"]
    Driver["USB HID Driver<br/>(@elgato-stream-deck/node)"]
    Actions["macOS ActionRunner"]
    Deck["Elgato Stream Deck<br/>Original V2 (0x0FD9:0x006D)"]
    GrokBot["Grok Bot.app<br/>(grokbot://)"]
    Handy["Handy.app<br/>(ctrl_left+space)"]

    Gist -->|"HTTPS GET (30 s)"| Source
    Source --> Pager
    Pager --> Renderer
    Renderer --> Driver
    Driver <-->|"USB HID"| Deck
    Driver -->|"Key Events"| Pager
    Pager --> Actions
    Actions -->|"open URL"| GrokBot
    Actions -->|"Key down/up & Enter"| Handy
  end
```

## Data Flow

1. The collector on the Linux box scans bot status files and Sandcastle loop state files every 30 seconds.
2. The collector checks loop PIDs and timestamps, removes any secret-like patterns, and writes `status.json` to a private GitHub Gist.
3. The macOS daemon polls the Gist through the `StatusSource` interface.
4. The 15-key pager maps summary controls to Row 1 and sorted bot tiles to Rows 2 and 3.
5. The icon renderer draws 72x72 animated frames (up to 15 FPS on active keys) or custom GIF frames and sends them over USB HID to the Stream Deck.
6. Key presses trigger the `ActionRunner`: short tap opens the target bot in `Grok Bot.app`; hold (350 ms or more) opens the bot and holds Handy push-to-talk; Key 3 holds Handy directly; Key 4 sends Enter.
