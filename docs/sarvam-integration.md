# Sarvam integration

> **Status:** Saaras v4 and Sarvam 105B work with real requests. Prism, Clef, translation and spoken estimates have been tested only against simulated responses.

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

## Optional checks

[Prism and Clef](https://docs.sarvam.ai/api/token-factory/decisions-api) answer yes/no questions. The cutoffs below are prototype settings. They have not been calibrated against real print orders.

- Prism compares the original instruction with the current and proposed settings. Each match score below 0.8 prompts a question for the operator. Review the ticket even when no warning appears.
- Clef estimates whether grayscale printing would lose important detail in a single preview. A score at or below 0.2 suggests B&W, at or above 0.8 suggests colour, and anything between those values calls for manual review. Fine details may disappear in the preview. Only an explicit choice changes the job. Undo restores it.
- Translate receives English instructions generated from sides, alignment and binding. The browser adds the estimate, copies, sheet count and ink counts across all copies. Review the wording before sharing the text file.

## Spoken estimates

`spokenQuote()` builds the sentence from the calculated estimate, so the model only reads numbers and never works them out.

The model and voice IDs are private configuration. This repository refers only to "Sarvam's latest TTS model". Set the IDs as described in [Configuration](configuration.md), and do not add them to code, tests, documentation or issues.

## Live results

Checked on 25 December 2026 with small test orders. These are a first check, not an accuracy measurement.

| Check                                                                                               | Result                                                           |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Full Hinglish and Marathi orders, Sarvam 105B                                                       | Both plans correct, in about 5 seconds                           |
| Eight short orders, three times each: last page, reorder, unsupported work, missing page, off-topic | 24 of 24 as expected after a prompt fix                          |
| Vague and contradictory orders                                                                      | Returned a question instead of a guess                           |
| Hindi and English synthetic speech, Saaras v4                                                       | Usable transcripts                                               |
| Marathi synthetic speech, Saaras v4                                                                 | Not usable. The test voice was robotic, so real speech is needed |
| Voice note to exported PDF in the browser, Hindi                                                    | Completed with the correct ₹122 total                            |

The first run sometimes marked the wrong page for "start the last page on a new sheet". The prompt now defines the last page.

## Checks to run with a live key

- [x] English, Hindi and mixed-language orders give correct plans
- [x] Unclear or contradictory orders return a question
- [ ] Real recordings in Hindi, Marathi and English, with shop noise, give usable transcripts
- [ ] All three voices play and state the correct total
- [ ] Invalid keys and used-up credits show a clear message
- [ ] Compare Prism with a known order and an intentionally mismatched plan
- [ ] Check Clef on the sample chart and a text page, then verify the quote and Undo
- [ ] Check Hindi and Marathi instructions against the ticket and local totals
