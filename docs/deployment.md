# Deployment

> The [public demo](https://printready.omjayantdeshmukh1009.workers.dev/) runs on Cloudflare Workers. [Open the print desk](https://printready.omjayantdeshmukh1009.workers.dev/desk) to try the sample without credentials. The steps below are for hosting your own copy.

## How the Sarvam key is protected

Everyone can use the page tools, quick commands, estimate and export. Spending the server's Sarvam credits needs all of these:

| Check          | Behaviour                                                                              |
| -------------- | -------------------------------------------------------------------------------------- |
| Access code    | `PRINTREADY_ACCESS_CODE`, at least 12 characters. Without it the key stays unused      |
| Visitor limit  | 10 AI requests a minute                                                                |
| Daily cap      | `PRINTREADY_DAILY_LIMIT` for everyone together, 150 by default. Resets at midnight IST |
| Guessing limit | 10 wrong codes block that visitor for 10 minutes                                       |

Refused requests never reach Sarvam. If the counter is unavailable, AI requests are refused. Failed Sarvam requests count towards the cap. Visitors who enter their own Sarvam key use their own credits and do not need the code.

A server opened as `localhost` on the same computer needs no code. Requests through a tunnel or proxy do.

Share the code privately with judges and testers. To revoke it, change the secret.

Use HTTPS on any address other than `localhost`. Browsers block microphone access without it, and session keys would otherwise travel unencrypted.

## Build

```sh
npm ci --ignore-scripts --omit=optional
npm run build
npm run validate
```

The result is `dist/server/index.js`, one ES module of about 2.4 MB that exports a standard `fetch(request, env)` handler. It includes the interface, PDF.js and its decoders.

The build also writes `dist/.openai/hosting.json`, metadata for one hosting option. It copies a local `.openai/hosting.json` if present and writes `{}` otherwise. Other hosts can ignore it.

## Run on Node.js

`npm start` runs the bundle with Node's HTTP server. Set `HOST=0.0.0.0` to accept connections from a trusted local network, preferably behind a reverse proxy that provides HTTPS and access control.

The daily cap is kept in memory, so it restarts with the server. Behind a proxy, all visitors share one limit.

## Deploy to Cloudflare Workers

`wrangler.jsonc` contains the settings. A Durable Object keeps one shared count across all instances. The compressed bundle is about 740 KB.

1. In the Cloudflare dashboard, open **Workers & Pages**, create an application and import this repository.
2. Name it `printready`. Set the build command to `npm run build` and the deploy command to `npx wrangler deploy`.
3. Deploy. The public tools work now and AI features are off.
4. Under **Settings → Variables and Secrets**, add these with type **Secret**: `PRINTREADY_ACCESS_CODE`, `SARVAM_API_KEY`, `SARVAM_TTS_MODEL` and the three `SARVAM_TTS_VOICE_*` values.
5. Follow [Check a deployment](#check-a-deployment).

Later pushes to `main` deploy automatically. Secrets stay in Cloudflare and are not part of the repository or build. Never put them in `wrangler.jsonc`.

To try the same runtime locally, put test values in `.dev.vars`, which Git ignores, then run `npm run build` and `npx wrangler dev`.

## Check a deployment

1. Open the page and confirm the sample loads.
2. Apply the sample order and check that the total is ₹126.
3. Import a PDF and export it again.
4. Open `/api/status`. A protected deployment shows `{"ready":false,"locked":true}`.
5. In a private window, confirm that a wrong access code is refused.
6. Enter the correct code in **Quick commands** under **Customer order** and try one voice note, one order and one spoken estimate.

To roll back, redeploy the previous build. PrintReady stores only the daily request count, so there is no data to migrate.

## Walkthrough video

Wrangler publishes the demo MP4, poster and English captions from `public-demo/` as static assets alongside the Worker. Keep this directory limited to public media. The Worker renders `/demo`. Local development serves the same files through `scripts/local.mjs`. Check playback and seeking on the public URL after deployment.
