# API reference

The API serves the PrintReady interface and is not a stable public API. All responses are JSON with `Cache-Control: no-store`.

Every `POST` needs the header `X-PrintReady: 1`. On a hosted server, also send the URL-encoded access code in `X-PrintReady-Code`, or your own Sarvam key in `X-Sarvam-Key`. See [how the key is protected](deployment.md#how-the-sarvam-key-is-protected).

## `GET /api/status`

`ready` means AI features work without a code or key. `locked` means they need the access code. Neither checks that the Sarvam key is valid.

```json
{ "ready": false, "locked": true }
```

## `POST /api/slip`

Submit one approved JPEG preview (up to 800,000 bytes) with `Content-Type: image/jpeg` and `X-Slip-Consent: yes`. The server creates and polls one Document AI extraction job, returns only `{ "text": "..." }` on complete results, and fails closed on partial, empty or timed-out output. Never send a full batch or an original filename.

## `POST /api/dictate`

Same WAV format and limits as `/api/listen`. Returns the original in `text` and an optional `clean` version. If finishing degrades, only the original is offered. The operator chooses what enters the editor.

## `POST /api/listen`

Transcribes a voice note with Saaras v4. Send raw WAV bytes, up to 970,000 bytes (about 30 seconds of 16 kHz mono audio).

```sh
curl -X POST http://127.0.0.1:8787/api/listen \
  -H "X-PrintReady: 1" -H "Content-Type: audio/wav" \
  --data-binary @order.wav
```

```json
{ "text": "pehle do pages colour mein" }
```

## `POST /api/plan`

Turns an instruction into a proposed plan with Sarvam 105B.

```json
{
  "text": "First 2 pages colour, two copies",
  "language": "en-IN",
  "current": {
    "order": [1, 2, 3],
    "colour": [],
    "front": [],
    "rotate": [],
    "copies": 1,
    "duplex": true,
    "binding": "none",
    "questions": []
  },
  "pages": [{ "id": 1, "file": 1, "sourcePage": 1 }]
}
```

`text` can be up to 1,500 characters and the whole body up to 12,000. The optional `language` is the customer language preference. Mixed orders are welcome. The reply contains a complete proposed plan and may include a `needs` array. For example, `"needs": ["colour", "copies"]` asks for two decisions while preserving the other settings. Leave valid values in the unresolved fields. For an ambiguous removal keep every page until the operator picks the IDs.

| Field       | Meaning                                                                                  |
| ----------- | ---------------------------------------------------------------------------------------- |
| `order`     | Pages to keep, in order. A missing page is removed                                       |
| `colour`    | Pages printed in colour. All others are B&W                                              |
| `front`     | Pages that must start on a fresh sheet                                                   |
| `rotate`    | Pages to turn 90° clockwise                                                              |
| `copies`    | 1 to 99                                                                                  |
| `duplex`    | `true` for double-sided                                                                  |
| `binding`   | `none`, `staple` or `spiral`                                                             |
| `needs`     | A subset of `copies`, `colour`, `duplex`, `binding`, `front`, `rotate`, `remove`         |
| `questions` | Free-text problems that require editing the order. A nonempty array prevents application |

The server returns the model's JSON as received. Callers must validate it, as the app does with `apply()`.

## `POST /api/check`

Send `text`, `current` and `proposed` using the plan structure above. Page IDs are one-based. Optional `confirmed` contains the decision codes answered locally. The server derives these answers from the validated settings and appends them to the instruction for Prism. Returns `scores` keyed by `pages`, `ink`, `copies`, `duplex`, `front` and `binding`, each between 0 and 1. Higher values indicate closer agreement.

## `POST /api/ink`

Send `consent: true` and `image`, a single JPEG data URI up to 400,000 characters. The desk sends a 420-pixel-wide preview after explicit approval. Returns `scores.colour` between 0 and 1 for potential loss of detail in grayscale.

## `POST /api/translate`

Send `language` (`hi-IN`, `mr-IN`, `gu-IN`, `kn-IN`, `ta-IN`, `te-IN`, `bn-IN`, `ml-IN`, `pa-IN` or `od-IN`), `binding` (`none`, `staple` or `spiral`), and booleans `duplex` and `blank` (has blank sides). Returns `text` with translated finishing instructions and a fixed request to confirm the settings and price. Prices and counts stay in the browser.

## `POST /api/speak`

An optional `translated: true` uses the public Bulbul voice for a reviewed quote in one of the ten supported Indian languages. Otherwise the configured estimate voice is used as described below.

Reads text aloud with Sarvam's latest TTS model. `language` is `en-IN` (default), `hi-IN` or `mr-IN`. `text` can be up to 500 characters.

```json
{ "text": "2 copies on 6 sheets.", "language": "en-IN" }
```

```json
{ "audio": "<base64 WAV>", "warning": false }
```

## Errors

Errors have the form `{ "error": "What to do next." }`. The local server may return a 413 with no body.

| Status | Cause                                                                  |
| ------ | ---------------------------------------------------------------------- |
| 400    | Unknown route or missing `X-PrintReady` header                         |
| 401    | No access code or Sarvam key                                           |
| 403    | Wrong access code                                                      |
| 413    | Request body over 1.6 MB                                               |
| 422    | Invalid text, language or audio, or the TTS request was not accepted   |
| 429    | Visitor limit, daily cap or too many wrong codes                       |
| 502    | Sarvam failed, timed out or gave an unusable reply                     |
| 503    | TTS model or voice not configured, or the usage limiter is unavailable |
