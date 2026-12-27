# Configuration

`npm start` and `npm run dev` read `.env` from the project root if it exists. Variables already set in the shell take precedence. Git ignores every `.env*` file except `.env.example`.

| Variable                 | Default     | Purpose                                                        |
| ------------------------ | ----------- | -------------------------------------------------------------- |
| `SARVAM_API_KEY`         | none        | Server-side key for all Sarvam requests                        |
| `SARVAM_TTS_MODEL`       | none        | ID of Sarvam's latest TTS model, for spoken estimates          |
| `SARVAM_TTS_VOICE_EN`    | none        | English voice ID                                               |
| `SARVAM_TTS_VOICE_HI`    | none        | Hindi voice ID                                                 |
| `SARVAM_TTS_VOICE_MR`    | none        | Marathi voice ID                                               |
| `PRINTREADY_ACCESS_CODE` | none        | Code of 12 or more characters that unlocks AI on a hosted demo |
| `PRINTREADY_DAILY_LIMIT` | `150`       | Hosted AI requests allowed per day with the server key         |
| `HOST`                   | `127.0.0.1` | Address the local server listens on                            |
| `PORT`                   | `8787`      | Local server port. `npm start -- --port 9000` overrides it     |

Take the TTS model and voice IDs from your own Sarvam access. Keep them out of issues, screenshots and commits. If one is missing, only spoken estimates are affected, and the app says which setting is needed.

## Which key is used

On the same computer, `SARVAM_API_KEY` is used directly. On a hosted demo it is used only for visitors who enter the access code. Otherwise the app offers a session key in **Quick commands** under **Customer order**. That key stays in the tab's memory, is sent to the PrintReady server with each AI request and disappears on reload.

## Shop rates

Open **Shop settings** to change the example rates, shop name, contact line and receipt footer. **Save changes** updates the current quotation and saves these preferences locally in this browser. If storage is unavailable, changes last until reload. Documents, access codes and API keys are excluded from these saved preferences.

| Item                     | Example rate |
| ------------------------ | ------------ |
| B&W, per printed side    | ₹2           |
| Colour, per printed side | ₹10          |
| Staple, per copy         | ₹5           |
| Spiral, per copy         | ₹35          |

To change the starting values, edit `defaultRates()` in `src/print.mjs`.
