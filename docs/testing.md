# Testing

```sh
npm test                          # unit and server tests
npx playwright install chromium   # once, before the first browser run
npm run test:e2e                  # browser journeys
npm run check                     # lint, tests, build and validation
```

No test calls Sarvam or needs a key. Once Chromium is installed, the tests need no internet connection.

| File                            | Covers                                                                                                                     |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `tests/desk.test.mjs`           | Sample price, duplex layout, ranges, plan rejection, spoken estimates                                                      |
| `tests/clarify.test.mjs`        | Draft validation, local decisions, conflicting commands, language resources and retained page IDs                          |
| `tests/pdf.test.mjs`            | PDF structure, empty jobs, rounding, repeated fresh sheets                                                                 |
| `tests/server.test.mjs`         | Request limits, headers, decoders, Sarvam request format, upstream failures, separate Prism questions, fixed quote wording |
| `tests/guard.test.mjs`          | Access code, visitor limits, daily cap and local-only access                                                               |
| `tests/e2e/print-desk.test.mjs` | Sample order to export, imports, scans, errors, rates, AI review, exact quote totals and voice                             |

The browser suite re-imports an exported PDF to prove that it can be read, and fails on unexpected console errors.

`tests/fixtures/` holds two small synthetic scans, one compressed with JPEG 2000 and one with JBIG2. They were made for this project and contain only plain rectangles. It also holds `prism-orders.json`, 42 invented orders labelled with the setting Prism should question. The automated tests check that these orders form valid requests. They cannot check Prism's judgement, because its replies are simulated. `unclear-orders.json` preserves the 54 historical examples used to evaluate the retired phrase rules. Those results do not measure the new planner. The browser suite exercises offline presets in eleven languages, mobile decisions, revision, cancellation, undo, optional Prism and a Tamil quote. Mock responses test the integration. Live linguistic quality still needs review.

## Live Sarvam check

`npm run verify:live` sends six small requests, using the values in `.env`: two orders, three spoken estimates and one transcription. It spends a little credit, so it is never part of CI. It does not print keys, or model or voice IDs. To transcribe your own recording, use `npm run verify:live -- order.wav` with a 16 kHz mono WAV.

`npm run verify:checks` sends the 42 labelled orders to Prism and six quotes to Translate, about 48 requests. It lists every unexpected answer. Unexpected answers do not make the command fail, so read the output and compare it with the [recorded results](sarvam-integration.md#28-december-2026-prism).

## Not covered

- Real recordings, and spoken estimates on the hosted demo. See the [live checklist](sarvam-integration.md#checks-to-run-with-a-live-key).
- Firefox, Safari and physical phones.
- Physical printers.
- Screen readers and a full accessibility audit.
