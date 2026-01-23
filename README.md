# Voxer Scraping (Google Apps Script)

Google Apps Script that pulls Voxer message data (pictures and metadata) from a cloud endpoint and writes results into a Google Sheet. Adapted to work with Voxer’s updated system.

## What it does

- Calls a PHP cloud function to get latest Voxer messages.
- Filters by subject **Pictures** and by **last business day** (e.g. Monday → previous Friday).
- Writes up to 6 columns (A–F) into the sheet **Scraping Tool 1**.
- Inserts `=IMAGE(url)` for picture URLs that meet size/dimension limits; skips oversize images.
- Optional incremental run (no clear) via `getVoxerImagesData(1)`.

## Setup

1. In Google Drive, create or open a Google Sheet.
2. Add a sheet named **Scraping Tool 1** (if it doesn’t exist).
3. Extensions → Apps Script. Remove any default code.
4. Create two files in the script project:
   - `Code.gs` — paste the contents of `Code.gs` from this repo.
   - (Optional) Adjust `appsscript.json` if you use the manifest (e.g. time zone, OAuth scopes).
5. Save and authorize the script when prompted (spreadsheet + external request scopes).
6. Run `runVoxerImagesData` from the editor or add a custom menu/trigger to run it.

## Config

- **Cloud function URL:** `http://34.135.107.149/latest_voxer_messages.php` (token in query string in code).
- **Sheet name:** `Scraping Tool 1`.
- **Image limits:** 5MB, 2000×2000 px (change `maxSize`, `maxWidth`, `maxHeight` in `Code.gs` if needed).

## Project structure

```
voxer-scraping/
├── Code.gs              # Apps Script (date, fetch, filter, sheet write, images)
├── appsscript.json      # Manifest (time zone, OAuth scopes)
├── package.json         # Node test script
├── README.md
└── test/
    ├── api-test.js      # Fetches API and validates response shape
    ├── config.js        # API URL and token for tests
    └── normalize.js     # Same normalize logic as Code.gs for tests
```

## Testing

**1. Node API test (local)**  
Checks that the cloud endpoint returns valid JSON and an array-like response:

```bash
npm test
# or
node test/api-test.js
```

Requires Node 18+ (for `fetch`). If the API is down or unreachable, the test will fail with a clear error.

**2. Logic test in Apps Script**  
In the Apps Script editor, run **`runVoxerLogicTest`**. It uses mock data (no fetch, no sheet) to verify:

- `getLastBusinessDayString()`
- `normalizeVoxerResponse()` (raw array and wrapped `data` / `messages`)
- Filter by Subject and Date and image-formula count

**3. Full run**  
Open the Google Sheet, ensure a sheet named **Scraping Tool 1** exists, then run **`runVoxerImagesData`** from the script editor or a trigger.

## Repository

This repository is **private**.

---

## License

Proprietary. All rights reserved.
