# Privacy and security

## What leaves the browser

| Data                                    | Where it goes                                            |
| --------------------------------------- | -------------------------------------------------------- |
| Documents, page images and filenames    | Nowhere. They stay in the tab's memory                   |
| Voice notes                             | Through the server to Sarvam, when recorded or uploaded  |
| Instruction text                        | To Sarvam when applied in Sarvam mode. Otherwise nowhere |
| Page numbers, file numbers and settings | To Sarvam with the instruction                           |
| Spoken estimate text                    | To Sarvam when **Read estimate aloud** is selected       |

PrintReady has no analytics, cookies or customer database, and the application does not log requests. Reloading the page clears the job. Exported files remain in the downloads folder, and the ticket contains original filenames, so delete them from shared computers when the job is done.

A voice note or instruction can itself contain personal details. Sarvam handles it under its own terms.

## Protections in place

- Keys come from the environment or a session field. They are never written to disk by the app or included in the bundle.
- A content security policy limits scripts and connections to PrintReady's own origin.
- Filenames and AI replies are shown as text, never as HTML.
- AI plans are validated and need the operator's confirmation.
- A hosted key needs an access code and has visitor and daily limits. See [Deployment](deployment.md#how-the-sarvam-key-is-protected).
- Request sizes, audio format, languages and text lengths are checked before Sarvam is called.
- Upstream error details are not passed to the browser.
- CI uses a read-only token, needs no secrets and audits dependencies.

## Known gaps

- One shared access code protects the hosted key. There are no user accounts.
- Visitor limits use IP addresses, held briefly in memory. People on one network share a limit.
- A session key is visible to whoever runs the PrintReady server. Use one only on a server you trust.
- PDF parsing depends on PDF.js. Keep it updated.

To report a vulnerability, follow the [security policy](../SECURITY.md).
