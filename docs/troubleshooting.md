# Troubleshooting

| Symptom                                      | What to do                                                                            |
| -------------------------------------------- | ------------------------------------------------------------------------------------- |
| `bad option: --env-file-if-exists`           | Update Node.js to 22.13 or later                                                      |
| `EADDRINUSE`                                 | Another program uses the port. Run `npm start -- --port 9000`                         |
| `npm run build` fails on Windows             | Run it in Git Bash or WSL. `npm start` does not need Bash                             |
| Code changes do not appear                   | Restart the server and reload the page                                                |
| "Unknown quick command"                      | Use the [supported commands](workflow.md#2-give-instructions) or connect Sarvam       |
| **Record** opens Settings                    | Recording needs a Sarvam key                                                          |
| "Microphone unavailable"                     | Allow microphone access. Use `localhost` or HTTPS                                     |
| "Could not read … Try an unlocked PDF"       | Remove the PDF's password or re-save it, then import again                            |
| Text is missing from an imported PDF         | The PDF may use East Asian fonts that are not embedded. Export it with embedded fonts |
| "Set SARVAM_TTS_MODEL" or "SARVAM_TTS_VOICE" | Add the missing value from [Configuration](configuration.md) and restart              |
| "Sarvam returned 401", "403" or "429"        | Check the key, model access and remaining credits                                     |
| A B&W page prints as colour                  | B&W pages are grey images. Choose monochrome for those sides at the printer           |
| `Executable doesn't exist` in browser tests  | Run `npx playwright install chromium`                                                 |

Still stuck? See [Support](../SUPPORT.md).
