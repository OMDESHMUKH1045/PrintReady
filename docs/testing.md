# Testing

```sh
npm test                          # unit and server tests
npx playwright install chromium   # once, before the first browser run
npm run test:e2e                  # browser journeys
npm run check                     # lint, tests, build and validation
```

No test calls Sarvam or needs a key. Once Chromium is installed, the tests need no internet connection.

| File                            | Covers                                                                      |
| ------------------------------- | --------------------------------------------------------------------------- |
| `tests/desk.test.mjs`           | Sample price, duplex layout, ranges, plan rejection, spoken estimates       |
| `tests/pdf.test.mjs`            | PDF structure, empty jobs, rounding, repeated fresh sheets                  |
| `tests/server.test.mjs`         | Request limits, headers, decoders, Sarvam request format, upstream failures |
| `tests/guard.test.mjs`          | Access code, visitor limits, daily cap and local-only access                |
| `tests/e2e/print-desk.test.mjs` | Sample order to export, imports, scans, errors, rates, AI review and voice  |

The browser suite re-imports an exported PDF to prove that it can be read, and fails on unexpected console errors.

`tests/fixtures/` holds two small synthetic scans, one compressed with JPEG 2000 and one with JBIG2. They were made for this project and contain only plain rectangles.

## Live Sarvam check

`npm run verify:live` sends six small requests, using the values in `.env`: two orders, three spoken estimates and one transcription. It spends a little credit, so it is never part of CI. It does not print keys, or model or voice IDs. To transcribe your own recording, use `npm run verify:live -- order.wav` with a 16 kHz mono WAV.

## Not covered

- Live spoken estimates and real recordings. See the [live checklist](sarvam-integration.md#checks-to-run-with-a-live-key).
- Firefox, Safari and physical phones.
- Physical printers.
- Screen readers and a full accessibility audit.
