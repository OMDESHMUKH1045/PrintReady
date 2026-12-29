# Application workflow

```mermaid
flowchart LR
  A[Add files] --> B[Give instructions]
  B --> C{Key set?}
  C -- No --> D[Quick commands]
  C -- Yes --> E[Sarvam 105B plan]
  D --> F[Validate plan]
  E --> F
  F --> J{Open decisions?}
  J -- Yes --> K[Choose a setting] --> F
  J -- No --> G[Operator confirms]
  G --> H[Check duplicates and sheets]
  H --> I[Export PDF and job ticket]
```

## 1. Add files

PDF, JPG, PNG and WebP files become a single page lineup. New pages start in B&W. An import is refused as a whole if it exceeds 25 MB or takes the job past 30 pages, and the existing job stays as it was.

## 2. Give instructions

Type an order, choose an example, record up to 29 seconds or upload a voice note of up to 30 seconds. Recording and uploading need a Sarvam key.

Quick commands are separated by commas, semicolons or new lines:

| Command                                                | Effect                               |
| ------------------------------------------------------ | ------------------------------------ |
| `2 copies`                                             | Sets 1–99 copies                     |
| `first 2 pages colour`, `rest B&W`                     | Sets colour for the first pages only |
| `all colour`, `all B&W`                                | Sets every page                      |
| `duplex`, `double-sided`, `both sides`, `back to back` | Prints on both sides                 |
| `single-sided`                                         | Prints on one side                   |
| `spiral binding`, `spiral`, `staple`, `no binding`     | Sets binding per copy                |
| `remove page 3`, `remove pages 3-5`                    | Removes pages                        |

**Customer language** selects the example text, clarification prompts and default quote language. In each language the first preset is complete and the second leaves the colour pages open. Both run offline. Other free-form wording needs Sarvam mode.

Try `2 copies, 4 sets, staple` offline. Select a count or type a number from 1 to 99. When more than one setting is unclear, answer one question at a time. Page numbers refer to the original desk lineup. **None** on a colour question means all pages in B&W. On a removal question it keeps every page. **Back** or **Change answer** lets you revise choices. **Edit** returns to the original order. Closing the dialog discards the draft.

## 3. Confirm the plan

Every resolved order opens a **Confirm changes** dialog with the new ticket and any pages it would remove. Nothing changes until the operator selects **Apply these changes**. The last 20 changes can be undone.

## 4. Check the job

- **Possible duplicates** compares small thumbnails of each page and shows matches side by side. It only flags exact thumbnail matches, so a re-scan or photo of the same page may not be detected, and similar pages may be flagged. The operator decides.
- **Sheet view** shows the front and back of each sheet.
- **Start on a fresh sheet** puts a page on a front side. In duplex jobs PrintReady adds a blank side before it when needed, and at the end if the last sheet has no back.

## 5. Export

**Review & export** asks you to resolve any remaining duplicate pairs. Compare the two prices and select **Keep both** or remove the repeated page. Review then offers **Print quote** for the itemised estimate, one flattened A4 set as `PrintReady-A4.pdf`, and a text job ticket. Set the number of copies, duplex mode, colour and binding at the printer. PrintReady does not send jobs to printers.

## How the price is calculated

```text
colour sides × colour rate + B&W sides × B&W rate + copies × binding rate
```

Sides are counted across all copies. Blank sides are free but do use paper. For the sample order after removing its duplicate:

| Line                            | Amount   |
| ------------------------------- | -------- |
| 2 colour pages × 2 copies × ₹10 | ₹40      |
| 3 B&W pages × 2 copies × ₹2     | ₹12      |
| 2 spiral bindings × ₹35         | ₹70      |
| **Total**                       | **₹122** |

Five pages need six sides with the blank, so each copy uses three sheets and the job uses six.
