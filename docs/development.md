# Development

Follow [Setup](setup.md) first. Edit files in `src/`, then restart `npm run dev`. The server runs a generated bundle, so changes need a restart. Do not edit `worker/` or `dist/`.

| Command            | What it does                                      |
| ------------------ | ------------------------------------------------- |
| `npm run dev`      | Bundles and starts the local server               |
| `npm test`         | Runs unit and server tests                        |
| `npm run test:e2e` | Runs browser journeys in Chromium                 |
| `npm run lint`     | Checks syntax, documentation links and formatting |
| `npm run format`   | Formats the repository with Prettier              |
| `npm run build`    | Writes the deployable bundle to `dist/`           |
| `npm run validate` | Checks that the built bundle loads                |
| `npm run check`    | Runs lint, tests, build and validate              |

## Conventions

- Put calculations and validation in `src/core.mjs`, without browser APIs, so they can be tested directly.
- Treat model replies and imported files as untrusted. Set text with `textContent`.
- Avoid new runtime dependencies unless they clearly earn their place.
- Changing what is loaded or contacted may need an update to the content security policy in `src/server.mjs`.

## Updating PDF.js

Run `npm run test:e2e` after every PDF.js update. Version 6 removed a method the app relied on and moved scan decoding into separate WebAssembly files. Both broke PDF import without failing the unit tests. If decoder files change, update `scripts/pack.mjs` and `THIRD_PARTY_NOTICES`.

## Brand graphics

`assets/brand/graphics.html` is the source for the banner and social preview. Screenshots in `assets/screenshots/` come from the running app with its sample job.
