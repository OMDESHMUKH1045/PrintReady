<p align="center">
  <img src="assets/brand/banner.png" alt="PrintReady. Mixed files and spoken instructions in. A checked print PDF, price and job ticket out." />
</p>

<p align="center">
  <a href="https://github.com/OMDESHMUKH1045/PrintReady/actions/workflows/ci.yml"><img src="https://github.com/OMDESHMUKH1045/PrintReady/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-08675d" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/node-%E2%89%A5%2022.13-08675d" alt="Node.js 22.13 or later" />
  <img src="https://img.shields.io/badge/status-prototype-ff8951" alt="Status: prototype" />
</p>

<p align="center">
  <a href="https://printready.omjayantdeshmukh1009.workers.dev/"><strong>Live demo</strong></a> ·
  <a href="https://printready.omjayantdeshmukh1009.workers.dev/desk"><strong>Open print desk</strong></a> ·
  <a href="https://printready.omjayantdeshmukh1009.workers.dev/demo"><strong>Watch the demo</strong></a> ·
  <a href="#try-it-locally">Local setup</a> ·
  <a href="#walkthrough">Walkthrough</a> ·
  <a href="#sarvam-ai">Sarvam AI</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#limitations">Limitations</a> ·
  <a href="docs/README.md">Documentation</a>
</p>

# PrintReady

**Messy files. One clean print job.** PrintReady turns PDFs, phone photos and a typed or spoken order into one A4 PDF, an itemised quote and a job ticket for the print shop.

Built for [Sarvam Year-End Hackathon 2026](https://www.sarvam.ai/year-end-hackathon) · Track 05 · **Stop Procrastinating**

An assignment is due tomorrow and the pages are still scattered across your phone. PrintReady helps you finish the part you keep putting off. Arrange the files, catch duplicate scans and confirm which pages need colour before you reach the counter.

## Try the public demo

[Watch the two-minute walkthrough with English captions](https://printready.omjayantdeshmukh1009.workers.dev/demo). The original phone recording shows Saaras and Sarvam 105B handling a real Hinglish order. The last screens show the current desk using a separate sample.

[Try the Pune sample](https://printready.omjayantdeshmukh1009.workers.dev/#sample) in your browser. **No sign-in, access code or API key required.**

1. Compare pages 3 and 6. Choose **Remove page 6** to see the quote for two spiral-bound copies drop from **₹126 to ₹122**.
2. Download the sample A4 PDF and job ticket, or choose **Open print desk** to continue with your five-page job.
3. To start again with all six pages or use your own files, [open a fresh print desk](https://printready.omjayantdeshmukh1009.workers.dev/desk).

The landing page shows sample orders in Hinglish, Hindi, Marathi and English. **Read example aloud** uses your device’s voice. For live Sarvam transcription and free-form orders, open **Quick commands** under **Customer order** and enter a private access code or your own Sarvam API key.

![The PrintReady print desk with a sample job: customer order, page lineup and a ₹126 receipt](assets/screenshots/desk-current.jpg)

## The problem

A customer sends two PDFs, a photo of a certificate and a voice note like this.

> "Bhaiya, pehle do pages colour mein, baaki black and white, double side, do copies aur spiral binding kar dena."

The operator has to interpret the message, put the pages in order, spot the page that was sent twice, work out the blank sides, set up the printer and calculate a price, usually with a queue waiting. A mistake costs paper, money and another conversation.

## What PrintReady does

| At the counter                  | With PrintReady                                                               |
| ------------------------------- | ----------------------------------------------------------------------------- |
| Files arrive in every format    | PDF, JPG, PNG and WebP become one lineup you can reorder, rotate and trim     |
| Instructions are informal       | Typed or spoken orders become a structured plan that you confirm              |
| Pages are sent twice            | Matching pages are flagged side by side                                       |
| Duplex jobs come out misaligned | Blank sides are added so chosen pages start on a fresh sheet                  |
| Prices are worked out by hand   | The estimate updates with every change, using your own rates                  |
| Settings are forgotten          | A job ticket records copies, sides, ink, binding and the source of every page |

The page tools, estimate and export work without an API key. Voice, free-form instructions and spoken estimates need Sarvam access.

**Project status:** working prototype. All six models have answered real requests in small checks on 25 and 28 December 2026. These are not accuracy measurements, and no real customer recording or order has been tested. See the [live results](docs/sarvam-integration.md#live-results).

## Try it locally

You need [Node.js](https://nodejs.org/) 22.13 or later and a modern browser.

```sh
git clone https://github.com/OMDESHMUKH1045/PrintReady.git
cd PrintReady
npm ci --ignore-scripts --omit=optional
npm start
```

Open <http://127.0.0.1:8787> to try the sample, compare duplicate pages and download a PDF or ticket. The example phrases use browser speech playback where available. For the walkthrough below, start directly at <http://127.0.0.1:8787/desk>. See the [setup guide](docs/setup.md) for details.

## Walkthrough

Start with the [six-page sample](https://printready.omjayantdeshmukh1009.workers.dev/desk) in **Quick commands** mode. This walkthrough uses the sample rates and needs no API key.

**1. Apply the order.** The desk opens with the six-page sample order applied. To try a change, edit the instruction. Select **Apply order**, check the proposed ticket and confirm.

<img src="assets/screenshots/confirm-order.png" width="440" alt="Confirm changes dialog listing copies, sheets, ink for each page and a ₹126 total" />

**2. Remove the repeated page.** Open **1 possible duplicate**, compare the pages and remove page 6. The estimate drops from ₹126 to ₹122.

<img src="assets/screenshots/duplicate-check.png" width="440" alt="Two identical pages shown side by side with a button to remove page 6" />

**3. Check the sheets.** **Sheet view** shows each front and back, including the blank side added at the end.

<img src="assets/screenshots/sheet-preview.png" width="440" alt="Sheet preview showing the front and back of each sheet in one copy" />

**4. Export.** Open **Review & export** to download the PDF and job ticket. The PDF holds one set, so choose two copies at the printer. **Print quote** opens a separate printable estimate with your shop details.

<img src="assets/screenshots/review-export.png" width="440" alt="Final review with the job ticket and buttons to download the PDF and save the ticket" />

You can also type short commands such as `All B&W, single-sided, 1 copy, staple`. See the [command list](docs/workflow.md#2-give-instructions).

<details>
<summary>On a phone</summary>
<br />
<img src="assets/screenshots/mobile.png" width="300" alt="PrintReady at phone width with the total and export button fixed at the bottom" />
</details>

## Sarvam AI

| Product                       | What it does here                                                             |
| ----------------------------- | ----------------------------------------------------------------------------- |
| **Saaras v4**                 | Transcribes recorded or uploaded voice notes, including mixed languages       |
| **Dictate**                   | Preserves the original transcript next to a cleaned voice note for comparison |
| **Document AI**               | Reads instructions from a separate order slip after explicit preview approval |
| **Bulbul**                    | Reads a translated customer quote back in the selected language               |
| **Sarvam 105B**               | Turns the instruction into page order, colour, sides, copies and binding      |
| **Sarvam's latest TTS model** | Reads the estimate aloud in English, Hindi or Marathi                         |
| **Sarvam Prism**              | Checks six settings, one at a time, against the customer's instructions       |
| **Clef (Token Factory)**      | Reviews one approved preview for colour-sensitive details                     |
| **Sarvam Translate**          | Translates finishing instructions for quotes in ten Indian languages          |

With Sarvam connected, try these optional actions on the sample job. Each action uses credits. The new Dictate, Document AI and translated Bulbul paths have been exercised with mocked responses. They still need live verification on the hosted account.

- Select **Dictate · Clean up**, then record or upload a short voice note. Compare the wording and numbers before choosing a draft.
- Choose **Scan slip** for a photo of written instructions. Crop out personal details first. Approve the preview to submit one extraction job and check the result against the photo. The slip never enters the print queue.
- Choose **Hear translated quote** after translation to play the customer's version through Bulbul. Confirm amounts against the written receipt.

- Choose **Apply order → Double-check with Prism** to see which settings to confirm.
- Open a page and select **Ink Saver · Clef**. Inspect the preview before sending it. Review the new total and choose whether to change that page's ink.
- In **Review & export**, choose an Indian language and select **Translate quote**. Save the customer copy as text. PrintReady inserts the quantities, price and closing confirmation itself.

**Try a clarification without a key.** Choose a customer language on the desk. On a fresh sample, select **Try a clarification**. Pick the colour pages and review the estimate. The two copies, double-sided printing and spiral binding stay in place. Only **Apply these changes** modifies the job.

English, Hindi, Marathi, Gujarati, Kannada, Tamil, Telugu, Bengali, Malayalam, Punjabi and Odia have local examples, prompts and answer choices. Free-form orders go to Sarvam 105B in context. It can flag copies, colour, sides, binding, fresh sheets, rotation or removal. The operator answers on the device. Review the ticket even if no questions appear.

Prism is an optional second look, not a guarantee. On 16 unseen orders in a live check, it caught 7 of 9 wrong or unclear plans and questioned 1 of 7 correct ones. Always read the ticket before applying it.

In a six-page order, “baaki do colour” can leave the page numbers unclear. In our phone demo, PrintReady asked which two pages the customer meant before applying any changes. The customer then specified pages 1–2 in black and white, 3–5 in colour and 6 in black and white.

The model proposes and the operator decides. PrintReady checks every page number and setting in the reply, turns unclear orders into questions, and always calculates the price itself. Read more in [Sarvam integration](docs/sarvam-integration.md).

## How it works

```mermaid
flowchart LR
  F[Files] --> L[Page lineup]
  V[Voice note] --> S[Saaras v4]
  S --> T[Instruction]
  K[Typed order] --> T
  T --> P[Sarvam 105B<br/>or quick commands]
  P --> C[Validate]
  L --> C
  C --> D{Open decisions?}
  D -- Yes --> A[Answer one setting] --> C
  D -- No --> O{Operator<br/>confirms}
  O --> E[Estimate and<br/>sheet preview]
  E --> X[A4 PDF and<br/>job ticket]
  E --> Q[Spoken estimate]
```

Documents are read, arranged and exported in the browser. A small server delivers the app and passes AI requests to Sarvam. See [Architecture](docs/architecture.md) and [Workflow](docs/workflow.md).

**Built with** HTML, CSS and JavaScript modules, [PDF.js](https://github.com/mozilla/pdf.js), Canvas, Web Audio and Node.js. PDF.js is the only runtime dependency. Tests use Node's test runner and Playwright.

```text
src/          Interface, core print logic and server
scripts/      Bundling, local server and checks
tests/        Unit, server and browser tests
docs/         Guides and reference
assets/       Brand graphics and screenshots
.github/      CI, Dependabot and templates
```

## Configuration

Everything is optional. To connect Sarvam, copy `.env.example` to `.env`, fill in the values and restart.

| Variable                                           | Purpose                                    |
| -------------------------------------------------- | ------------------------------------------ |
| `SARVAM_API_KEY`                                   | Enables voice notes and free-form orders   |
| `SARVAM_TTS_MODEL`                                 | TTS model ID for spoken estimates          |
| `SARVAM_TTS_VOICE_EN`, `_HI` and `_MR`             | A voice ID for each language               |
| `PRINTREADY_ACCESS_CODE`, `PRINTREADY_DAILY_LIMIT` | Protect the key on a hosted server         |
| `HOST`, `PORT`                                     | Local address, `127.0.0.1:8787` by default |

More in [Configuration](docs/configuration.md).

## Tests

```sh
npm run check                     # lint, unit and server tests, build
npx playwright install chromium   # first time only
npm run test:e2e                  # complete orders in a real browser
```

No test calls Sarvam or uses credits. See [Testing](docs/testing.md) for coverage and gaps.

## Deployment

`npm run build` creates a single server module in `dist/`. The [public demo](https://printready.omjayantdeshmukh1009.workers.dev/) runs on Cloudflare Workers. On a hosted server, the Sarvam key works only with an access code, and requests have visitor and daily limits. See [Deployment](docs/deployment.md) for Cloudflare Workers steps.

## Privacy

Original files and filenames stay in the browser. Ink Saver and Scan slip each send a single preview to Sarvam only after approval. Other AI features send voice notes, instructions, page numbers, settings or quote wording when used. Reloading clears the job. See [Privacy and security](docs/privacy-and-security.md).

## Limitations

- A4 portrait only, up to 30 pages and 25 MB per import.
- Exported pages are images at about 150 dpi. Searchable text, forms and signatures are lost, so check fine print.
- Duplicate detection finds matching pages, not re-scans or new photos of a page.
- PrintReady does not control printers. Copies, duplex, colour and binding are set by hand.
- The starting rates are examples. **Shop settings** saves rates, shop details and a receipt footer in this browser when local storage is available.
- Tested in Chromium only. Real customer recordings, other browsers and physical printers are untested.
- Free-form clarification depends on the model identifying ambiguity. Offline mode understands the exact examples and documented English commands. Prism can also miss unclear orders, and can question a correct “all colour” or “all black and white” order.
- Hindi and Marathi have approved closing sentences. The other eight languages still need native-speaker review and live API checks. Always check translated instructions with the customer.

Next steps are on the [roadmap](docs/roadmap.md).

## Contributing and support

See [Contributing](CONTRIBUTING.md), [Support](SUPPORT.md), the [Code of Conduct](CODE_OF_CONDUCT.md) and the [Changelog](CHANGELOG.md). Report vulnerabilities through the [security policy](SECURITY.md).

## Licence and credits

PrintReady is released under the [MIT License](LICENSE). PDF.js and its decoders keep their own licences, listed in [third-party notices](THIRD_PARTY_NOTICES).

Thanks to Sarvam AI for the hackathon, and to Mozilla and the PDF.js contributors. PrintReady is an independent project and is not affiliated with Sarvam AI.

Made by **Om Deshmukh** · [GitHub](https://github.com/OMDESHMUKH1045)
