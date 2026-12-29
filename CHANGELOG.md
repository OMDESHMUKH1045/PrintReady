# Changelog

Notable changes to PrintReady. The project follows [Semantic Versioning](https://semver.org/). No release has been published yet.

## Unreleased

### Added

- A side-by-side comparison of current and proposed settings, with the change in cost and an expandable job ticket.
- Interactive clarification examples for ten Indian languages and English, plus an optional Prism check.
- Optional Dictate transcript comparison, Document AI order slip previews and Bulbul playback for translated quotes.

### Fixed

- PDF import, which failed for every PDF after the PDF.js 6 upgrade.
- Scanned PDFs that use JBIG2 or JPEG 2000 images, which could not be decoded.
- `npm start` now reads `.env`, as `.env.example` implied.
- Prism questioned most correct plans. It now checks sides, fresh sheets and binding separately and judges one setting at a time.
- Quick commands with two different copy counts silently used the last one.
- Hindi and Marathi quotes that asked the customer to take an estimate instead of confirming it.
- Orders that mention the last page no longer sometimes mark the wrong page.

### Added

- Access code, visitor limits and a daily cap for the server's Sarvam key.
- Cloudflare Workers configuration and `npm run verify:live`.
- Interactive decisions for seven print settings. Connected orders go to planning in full before the desk asks any questions. Prism stays optional.
- Local examples and decisions in English and ten Indian languages. Written customer quotes now include Gujarati, Kannada, Tamil, Telugu, Bengali, Malayalam, Punjabi and Odia.
- `npm run verify:checks`, a live check of 42 labelled orders and the translated quotes.
- Content security policy.
- Tests for PDF import and export, the server and complete browser journeys.
- CI on Node.js 22 and 24, browser tests and a documentation link check.
- Documentation, brand graphics, screenshots and community files.

### Changed

- A server key no longer works for remote visitors unless `PRINTREADY_ACCESS_CODE` is set.
- Spoken estimates need `SARVAM_TTS_VOICE_EN`, `SARVAM_TTS_VOICE_HI` and `SARVAM_TTS_VOICE_MR` as well as `SARVAM_TTS_MODEL`.

## 0.2.0: working prototype

The initial import. Mixed PDF and image jobs, page editing, duplicate checks, duplex layout, estimates, PDF and ticket export, quick commands and Sarvam integration code.
