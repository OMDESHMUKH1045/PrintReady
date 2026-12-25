# Sarvam integration

> **Status:** the code for all three integrations is written and tested against simulated responses. It has not yet been run against the live Sarvam API.

| Product                   | Job in PrintReady                                  | Endpoint              | Timeout |
| ------------------------- | -------------------------------------------------- | --------------------- | ------- |
| Saaras v4                 | Transcribes voice notes, including mixed languages | `speech-to-text`      | 65 s    |
| Sarvam 105B               | Turns instructions into a structured print plan    | `v2/chat/completions` | 65 s    |
| Sarvam's latest TTS model | Reads the estimate in English, Hindi or Marathi    | `text-to-speech`      | 90 s    |

All requests go through `src/server.mjs`.

## Transcription

The browser converts recordings and uploads to 16 kHz mono WAV. The server requests `codemix` mode with automatic language detection. The transcript goes into the instruction box for the operator to check. It is never applied automatically.

## Order planning

Sarvam 105B receives the instruction, the current settings, and a file number and page number for each page. It does not see documents or filenames.

Three safeguards apply to its reply:

1. The system prompt asks for questions when an instruction is unclear and tells the model not to remove pages unless asked.
2. `apply()` validates page numbers, copies, sides and binding, and refuses plans that contain questions.
3. The operator sees the resulting ticket and any removed pages before confirming.

## Spoken estimates

`spokenQuote()` builds the sentence from the calculated estimate, so the model only reads numbers and never works them out.

The model and voice IDs are private configuration. This repository refers only to "Sarvam's latest TTS model". Set the IDs as described in [Configuration](configuration.md), and do not add them to code, tests, documentation or issues.

## Checks to run with a live key

- [ ] English, Hindi, Marathi and mixed-language voice notes give usable transcripts
- [ ] Plans follow the instruction and leave other settings unchanged
- [ ] Unclear or contradictory orders return a question
- [ ] All three voices play and state the correct total
- [ ] Invalid keys and used-up credits show a clear message
