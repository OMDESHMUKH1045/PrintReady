# PrintReady · Working prototype

[![License MIT](https://img.shields.io/badge/license-MIT-155653)](LICENSE) · [Om Deshmukh](https://github.com/OMDESHMUKH1045) · [Third-party notices](THIRD_PARTY_NOTICES)

Sarvam Year-End Hackathon · Track 05 · Stop Procrastinating

Turn mixed files and a customer's print instructions into a checked A4 PDF, price and job ticket at a local print shop.

## Run locally

Use Node.js 24, npm and a modern browser. Run these commands inside the project directory.

```sh
npm ci --ignore-scripts --omit=optional
npm start
```

Open http://127.0.0.1:8787. Run `npm test` for offline tests or `npm run check` for formatting, syntax checks, tests and the Worker build. The build needs Bash.

## Try the sample

Apply order, confirm the changes, open the duplicate alert and remove page 6. With the example rates the two spiral-bound sets cost ₹122. Review the sheet preview and export. The PDF contains ONE set. Select two copies, A4, duplex long-edge and keep blank pages at the printer. Check the printer's colour settings. The ticket records the settings and original page references. No printer is controlled automatically.

## Connect Sarvam

Keep SARVAM_API_KEY in the server environment before starting Node, or enter an Indus key in Settings for the current session. Keep the app private. A shared server key needs authentication and usage limits before public hosting. No key is bundled. The no-key parser supports simple comma-separated commands such as “2 copies, first 2 pages colour, duplex, spiral binding” and the supplied Hindi and Marathi presets.

Saaras transcribes audio, Sarvam 105B interprets instructions and Sarvam’s latest TTS model reads quotes. For spoken estimates set SARVAM_TTS_MODEL and the SARVAM_TTS_VOICE_EN, _HI and _MR values privately in the server environment. Choose English, Hindi or Marathi in Review & export. Live API calls require a valid key, connectivity and model access. Check the proposed changes before applying. The server forwards relevant audio, text, job settings and numeric page references to Sarvam. Documents stay in the browser. Refreshing loses the job. Use test data for demos.

## Limits

30 pages, 25 MB per import. PDF, PNG, JPEG or WebP. The output is flattened A4 portrait at roughly 150 dpi. It loses searchable text, forms and signatures. Visually check fine print, margins, duplicate suggestions and colours before printing. Rates are examples and can be changed. No WhatsApp integration or print queue yet.

PDF.js is installed from the lockfile. Generated bundles stay outside Git.
