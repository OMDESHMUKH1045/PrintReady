# Setup

## Requirements

- Node.js 22.13 or later. CI runs Node 22 and 24.
- npm, which comes with Node.js.
- A current desktop or mobile browser. Automated tests use Chromium. Other browsers have not been tested.
- Bash, only for `npm run build`. On Windows use Git Bash or WSL for that command.

No database, account or API key is needed for the core workflow.

## Install and run

```sh
git clone https://github.com/OMDESHMUKH1045/PrintReady.git
cd PrintReady
npm ci --ignore-scripts --omit=optional
npm start
```

Open <http://127.0.0.1:8787>. A sample job loads straight away.

`--omit=optional` skips a native canvas package that PDF.js only needs in Node.js. The browser app does not use it.

## Connect Sarvam (optional)

Without a key, PrintReady runs in **Quick commands** mode: typed commands, the supplied presets and every manual control. To enable transcription and free-form instructions:

1. Copy `.env.example` to `.env`.
2. Set `SARVAM_API_KEY`.
3. Restart `npm start`. The label above the instruction box changes to **Sarvam mode**.

You can also paste a key into **Quick commands** under **Customer order** for one browser session. See [Configuration](configuration.md) for spoken estimates and all other options.
