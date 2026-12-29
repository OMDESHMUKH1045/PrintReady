# Architecture

PrintReady is a browser application with a small server. Documents are processed in the browser. The server delivers the app and passes optional AI requests to Sarvam.

```mermaid
flowchart TB
  subgraph Browser
    UI[app.mjs<br/>interface and state]
    PDF[PDF.js and Canvas<br/>rendering]
    CORE[core.mjs<br/>layout, price, validation, PDF writer]
    UI <--> PDF
    UI <--> CORE
  end
  subgraph Server
    API[server.mjs<br/>assets and API proxy]
  end
  subgraph Sarvam AI
    STT[Saaras v4]
    LLM[Sarvam 105B]
    TTS[Latest TTS model]
    D[Prism and Clef]
    TR[Sarvam Translate]
  end
  UI -- "audio, orders, settings or approved preview" --> API
  API --> STT & LLM & TTS & D & TR
```

## Modules

| File                | Responsibility                                                                        |
| ------------------- | ------------------------------------------------------------------------------------- |
| `src/clarify.mjs`   | Validate drafts and resolve typed decisions in the browser                            |
| `src/core.mjs`      | Pure functions: sheet layout, price, ranges, plan validation, PDF writer, spoken text |
| `src/languages.mjs` | Examples, decisions, quote labels and fixed confirmation text                         |
| `src/app.mjs`       | Interface, import, rendering, quick commands, audio, export                           |
| `src/server.mjs`    | Static assets, request checks, Sarvam requests                                        |
| `src/guard.mjs`     | Access code check, rate limits and daily cap                                          |
| `scripts/pack.mjs`  | Combines the server, app and PDF.js into `worker/index.js`                            |
| `scripts/local.mjs` | Runs the bundle on Node's HTTP server                                                 |

## An AI order, step by step

```mermaid
sequenceDiagram
  actor O as Operator
  participant B as Browser
  participant S as Server
  participant AI as Sarvam
  O->>B: Voice note
  B->>B: Convert to 16 kHz mono WAV
  B->>S: POST /api/listen
  S->>AI: Saaras v4
  AI-->>B: Transcript
  O->>B: Check text, apply order
  B->>S: POST /api/plan (text, settings, page numbers)
  S->>AI: Sarvam 105B
  AI-->>B: Proposed plan as JSON
  B->>B: Validate every field
  B-->>O: Show changes
  O->>B: Confirm
```

## Design decisions

- **The model proposes, code decides.** `apply()` in `core.mjs` rejects unknown pages, repeats, invalid settings and unanswered questions. Prices always come from `quote()`, never from the model.
- **Null means a blank side.** `layout()` inserts `null` for blank duplex sides. Preview, export and price all use this one list, so they cannot disagree about sheets.
- **Export is an image per side.** Each side becomes a 1240-pixel-wide JPEG on an A4 page, about 150 dpi. This makes mixed files predictable, at the cost of searchable text and vector sharpness.
- **One self-contained bundle.** Assets are embedded in a single module with a standard `fetch` handler. The same code runs in Node and suits Worker-style hosts.
- **No framework.** One screen with explicit state did not need one. PDF.js is the only runtime dependency.
