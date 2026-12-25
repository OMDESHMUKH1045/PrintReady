# Deployment

> PrintReady is a prototype and has no public deployment. It is designed to run on the shop's own computer.

## Before you host it

**Do not put a server with `SARVAM_API_KEY` on the public internet as it is.** PrintReady has no login or rate limit, so anyone who can reach it could spend your credits. The `X-PrintReady` header is not authentication. Add access control and usage limits first, or leave the server key unset.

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

## Run on a Worker-style host

Upload `dist/server/index.js` as an ES module and set the variables from [Configuration](configuration.md) as secrets. The module uses only web-standard APIs, but it has not been tested on a hosted Worker platform. Check your plan's bundle size limit.

## Check a deployment

1. Open the page and confirm the sample loads.
2. Apply the sample order and check that the total is ₹126.
3. Import a PDF and export it again.
4. Open `/api/status` and confirm `ready` is what you expect.

To roll back, redeploy the previous build. PrintReady stores no data, so there is nothing to migrate.
