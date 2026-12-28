# Sarvam integration

> **Status:** all six models work with real requests in small checks. Accuracy on real shop orders and recordings has not been measured. See [Live results](#live-results).

| Product                   | Job in PrintReady                                       | Endpoint              | Timeout |
| ------------------------- | ------------------------------------------------------- | --------------------- | ------- |
| Saaras v4                 | Transcribes voice notes, including mixed languages      | `speech-to-text`      | 65 s    |
| Sarvam 105B               | Turns instructions into a structured print plan         | `v2/chat/completions` | 65 s    |
| Sarvam's latest TTS model | Reads the estimate in English, Hindi or Marathi         | `text-to-speech`      | 90 s    |
| Sarvam Prism              | Checks print settings before confirmation               | `v2/systemone`        | 65 s    |
| Clef                      | Assesses colour detail in an approved preview           | `v2/systemone`        | 65 s    |
| Sarvam Translate          | Translates the quote instructions into Hindi or Marathi | `translate`           | 65 s    |

All requests go through `src/server.mjs`.

## Transcription

The browser converts recordings and uploads to 16 kHz mono WAV. The server requests `codemix` mode with automatic language detection. The transcript goes into the instruction box for the operator to check. It is never applied automatically.

## Order planning

Sarvam 105B receives the instruction, the current settings, and a file number and page number for each page. It does not see documents or filenames.

Three safeguards apply to its reply:

1. The system prompt asks for questions when an instruction is unclear and tells the model not to remove pages unless asked.
2. `apply()` validates page numbers, copies, sides and binding, and refuses plans that contain questions.
3. The operator sees the resulting ticket and any removed pages before confirming.

## Clarification checks

Before an order is planned, `clarify()` looks for two problems that need no model:

- **Contradictory copies**, such as "2 copies, 4 sets". Corrections such as "2 copies, no wait, 3 copies" and multiples such as "2 sets of 3 copies" are allowed.
- **Vague page ranges**, such as "the first few pages", "shuru ke pages", "कुछ पेज" or "सुरुवातीची पाने", when the order asks to do something to them.

The operator sees a question, the order text stays in place, and nothing is sent to Sarvam. The checks also run on quick commands. They stay quiet when unsure and never change a plan. Number words are understood up to ten.

## Optional checks

[Prism and Clef](https://docs.sarvam.ai/api/token-factory/decisions-api) answer yes/no questions. The cutoffs below are prototype settings. They have not been calibrated against real print orders.

- Prism answers six separate questions: pages, colour, copies, sides, fresh sheets and binding. Each question names the current and proposed value of one setting. Prism receives the customer's text and these questions, but no files or filenames. Each score below 0.8 prompts a question for the operator. Review the ticket even when no warning appears.
- Clef estimates whether grayscale printing would lose important detail in a single preview. A score at or below 0.2 suggests B&W, at or above 0.8 suggests colour, and anything between those values calls for manual review. Fine details may disappear in the preview. Only an explicit choice changes the job. Undo restores it.
- Translate receives English instructions generated from sides, alignment and binding. The server refuses a translation that contains any digit, then adds a fixed Hindi or Marathi sentence asking the customer to confirm the settings and price. The browser adds the estimate, copies, sheet count and ink counts across all copies. Review the wording before sharing the text file.

## Spoken estimates

`spokenQuote()` builds the sentence from the calculated estimate, so the model only reads numbers and never works them out.

The model and voice IDs are private configuration. This repository refers only to "Sarvam's latest TTS model". Set the IDs as described in [Configuration](configuration.md), and do not add them to code, tests, documentation or issues.

## Live results

These are small first checks, not accuracy measurements.

### 25 December 2026: orders and speech

| Check                                                                                               | Result                                                            |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Full Hinglish and Marathi orders, Sarvam 105B                                                       | Both plans correct, in about 5 seconds                            |
| Eight short orders, three times each: last page, reorder, unsupported work, missing page, off-topic | 24 of 24 as expected after a prompt fix                           |
| Vague and contradictory orders                                                                      | Returned a question instead of a guess                            |
| Hindi and English synthetic speech, Saaras v4                                                       | Usable transcripts                                                |
| Marathi synthetic speech, Saaras v4                                                                 | Not usable. The test voice was robotic. See the 28 December check |
| Voice note to exported PDF in the browser, Hindi                                                    | Completed with the correct ₹122 total                             |

The first run sometimes marked the wrong page for "start the last page on a new sheet". The prompt now defines the last page.

### 28 December 2026: Prism

Prism first asked one question about sides, fresh sheets and binding together, and saw every setting at once. It questioned most correct plans. It now asks about each setting separately.

Both versions were run on the same [42 labelled orders](../tests/fixtures/prism-orders.json) in English, Hindi, Marathi and Hinglish.

**Unseen orders.** These 16 were written after the wording was fixed, and nothing was changed after seeing their results. They are the fairer guide.

| 16 unseen orders              | Before | After  |
| ----------------------------- | ------ | ------ |
| Correct plans questioned      | 7 of 7 | 1 of 7 |
| Wrong or unclear plans caught | 8 of 9 | 7 of 9 |
| Unneeded questions            | 28     | 2      |

**Tuning orders.** These 26 were used to choose the wording, so their results are optimistic.

| 26 tuning orders              | Before   | After    |
| ----------------------------- | -------- | -------- |
| Correct plans questioned      | 6 of 7   | 1 of 7   |
| Wrong or unclear plans caught | 14 of 19 | 19 of 19 |
| Unneeded questions            | 40       | 3        |

The tuning orders include the original 12, where correct plans questioned fell from 3 of 4 to 1 of 4 and all 8 wrong plans were caught both times.

"Caught" means that Prism questioned the setting that was wrong. "Unneeded" counts every question about another setting. The tables show the first run of the new version. Four more full runs matched it with two exceptions: one unneeded question disappeared once, and one wrong copy count was missed once.

Known mistakes:

- Prism can answer the same request differently. An order for two copies ("do copies") with a plan for one copy scored 0.27 in nine of ten repeats and 0.87 in the other, which passes without a question. The ticket must always be read.
- "Print two copies, 4 sets total" is accepted as two copies. The earlier version questioned it, along with nearly everything else. The clarification check below now stops this order first.
- "Shuru ke pages colour mein" (the first pages in colour) is accepted as pages 1 and 2. Prism asks about fresh sheets instead. The clarification check now stops this order too.
- Correct "all colour" and "all black and white" plans get an unneeded colour question. Prism scores a complete and an incomplete "all colour" plan almost the same.

All orders were written for this project and use five pages. No order came from a real customer.

### 28 December 2026: clarification checks

These checks run on the device and never call Sarvam, so the results are repeatable. The [54 orders](../tests/fixtures/unclear-orders.json) cover English, Hindi, Marathi and Hinglish.

| Orders                     | Unclear orders stopped | Clear orders wrongly stopped |
| -------------------------- | ---------------------- | ---------------------------- |
| 20 used while writing      | 11 of 11               | 0 of 9                       |
| 34 fresh orders, first run | 16 of 17               | 0 of 17                      |

The fresh orders were labelled before the checks were run on them, and the rules were not changed to improve the result. The rules and the orders have the same author, so real customers will find gaps that these do not. The missed order was "Skip the last couple pages".

The two unclear orders that Prism missed led to these checks, so they do not count as unseen here.

### 28 December 2026: other models

| Check                                           | Result                                                                             |
| ----------------------------------------------- | ---------------------------------------------------------------------------------- |
| Clef, three generated pages, twice each         | Plain text 0.01, colour-coded chart 0.99, decorative header 0.06. All as expected  |
| Translate, six Hindi and Marathi quotes, before | Four of six told the customer to take or make an estimate instead of confirming it |
| Translate, the same six quotes, after           | All six end with the approved confirmation sentence                                |
| Spoken estimates in English, Hindi and Marathi  | All three played. Saaras transcribed every quantity and the ₹122 total correctly   |
| Marathi speech from the TTS model, Saaras v4    | Correct transcript. A recording of a person has not been tested                    |

The spoken estimates used voices picked for this check, not the hosted demo's settings. The other translated sentences come from the model and can vary between runs.

## Checks to run with a live key

- [x] English, Hindi and mixed-language orders give correct plans
- [x] Unclear or contradictory orders return a question
- [ ] Real recordings in Hindi, Marathi and English, with shop noise, give usable transcripts
- [x] English, Hindi and Marathi estimates play and state the correct total
- [ ] The hosted demo's own voices do the same
- [ ] Invalid keys and used-up credits show a clear message
- [x] Compare Prism with known orders and intentionally mismatched plans
- [ ] Repeat the Prism check with real customer orders
- [x] Check Clef on a generated chart and a text page
- [ ] Check Clef in the live desk, then verify the quote and Undo
- [x] Approve the closing Hindi and Marathi sentence
- [ ] Have fluent speakers review the machine-translated sentences
